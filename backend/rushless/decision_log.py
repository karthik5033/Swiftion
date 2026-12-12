"""Decision log: every RushLess dispatch decision of a run, stored as Parquet and queried with DuckDB.

One row per order: where it went, which rider, batch size, the promised window, what actually happened,
and the plain-language reasons. Karnataka's gig-worker law (Act 72 of 2025) asks for transparent
automated decisions; this table is the audit trail behind the "Why?" drawer.
"""
import json
import os
import pathlib
import tempfile
import threading

from . import engine

DIR = pathlib.Path(os.environ.get("RUSHLESS_CACHE", pathlib.Path(__file__).resolve().parent.parent / "cache")) / "logs"
try:
    DIR.mkdir(parents=True, exist_ok=True)
except OSError:  # read-only filesystem (serverless): keep logs in the temp dir
    DIR = pathlib.Path(tempfile.gettempdir()) / "rushless-logs"
_LOCK = threading.Lock()


def _path(scenario, seed):
    return DIR / f"{scenario}-{seed}.parquet"


def rows(sim):
    out = []
    for o in sim.orders:
        out.append({
            "order_id": o.id, "placed_min": round(o.t, 2), "store": o.store, "rider": o.rider or "",
            "status": o.status, "items": len(o.items), "gated": o.gated, "gate_meet": o.gate_meet,
            "substituted": o.substituted,
            "eta_lo": float(o.eta_lo or 0), "eta_hi": float(o.eta_hi or 0), "eta_point": round(float(o.est or 0), 2),
            "actual_min": round(o.t_done - o.t, 2) if o.t_done else None,
            "batch_size": sum(1 for x in sim.orders if x.rider == o.rider and x.t_out and o.t_out and abs(x.t_out - o.t_out) < 1e-9) if o.t_out else 0,
            "reasons": " | ".join(o.reasons),
        })
    return out


def write(sim, scenario, seed):
    # duckdb writes the Parquet itself (no polars: it pushed the Vercel function past 500 MB)
    import duckdb
    DIR.mkdir(parents=True, exist_ok=True)
    p = _path(scenario, seed)
    tmp = p.with_suffix(".json")
    with _LOCK:
        tmp.write_text(json.dumps(rows(sim)), encoding="utf-8")
        con = duckdb.connect()
        try:
            con.execute(f"COPY (SELECT * FROM read_json_auto('{tmp.as_posix()}', format='array')) "
                        f"TO '{p.as_posix()}' (FORMAT PARQUET)")
        finally:
            con.close()
            tmp.unlink(missing_ok=True)
    return p


def ensure(scenario, seed):
    p = _path(scenario, seed)
    if not p.exists():
        write(engine.Sim(scenario, seed, "rushless").run(), scenario, seed)
    return p


def query(scenario, seed, sql):
    """Run SQL over the run's log; the table is called `log`."""
    import duckdb
    p = ensure(scenario, seed)
    con = duckdb.connect()
    try:
        con.execute(f"CREATE VIEW log AS SELECT * FROM read_parquet('{p.as_posix()}')")
        cur = con.execute(sql)
        cols = [d[0] for d in cur.description]
        return [dict(zip(cols, r)) for r in cur.fetchall()]
    finally:
        con.close()


def summary(scenario, seed):
    by_store = query(scenario, seed, """
        SELECT store, count(*) AS orders, round(avg(actual_min), 2) AS avg_min,
               round(avg(abs(actual_min - eta_point)), 2) AS eta_mae,
               round(100 * avg(CASE WHEN actual_min BETWEEN eta_lo - 0.5 AND eta_hi + 0.5 THEN 1 ELSE 0 END), 1) AS in_window_pct,
               round(100 * avg(CASE WHEN batch_size > 1 THEN 1 ELSE 0 END), 1) AS batched_pct
        FROM log WHERE status = 'delivered' GROUP BY store ORDER BY store""")
    levers = query(scenario, seed, """
        SELECT
          sum(CASE WHEN store LIKE 'CART%' THEN 1 ELSE 0 END) AS micro_depot_orders,
          sum(CASE WHEN reasons LIKE '%instead of the nearest store%' THEN 1 ELSE 0 END) AS rerouted_orders,
          sum(CASE WHEN substituted THEN 1 ELSE 0 END) AS substitutes_accepted,
          sum(CASE WHEN gate_meet THEN 1 ELSE 0 END) AS gate_meet_orders,
          sum(CASE WHEN reasons LIKE '%same society%' THEN 1 ELSE 0 END) AS society_batched,
          sum(CASE WHEN batch_size > 1 THEN 1 ELSE 0 END) AS batched_orders,
          count(*) AS orders
        FROM log""")
    return {"by_store": by_store, "levers": levers[0] if levers else {}}


def explain(scenario, seed, order_id):
    r = query(scenario, seed, f"SELECT * FROM log WHERE order_id = '{order_id.replace(chr(39), '')}'")
    if not r:
        raise KeyError(f"Order '{order_id}' not found")
    row = r[0]
    row["reasons"] = [x for x in row["reasons"].split(" | ") if x]
    return row
