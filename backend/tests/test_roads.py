from rushless import engine, geo


def test_road_path_follows_roads_and_matches_matrix():
    a, b = (12.9105, 77.646), (12.9345, 77.619)  # HSR Sector 2 -> Koramangala 5th Block
    path = geo.road_path(a, b)
    assert path[0] == a and path[-1] == b and len(path) > 10
    drawn = sum(geo.km(p, q) for p, q in zip(path, path[1:]))
    timed = geo.km(a, b) * geo.road_factor(a, b)[0]
    assert abs(drawn - timed) / timed < 0.2  # what is drawn is the road the timing assumed
    assert geo.along(path, 0) == a and geo.along(path, 1) == b


def test_live_frame_sends_each_route_once():
    sim = engine.Sim("normal_weekday", seed=7, fleet="rushless")
    sent = {}
    for _ in range(60):
        sim.step()
        for r in sim.frame()["riders"]:
            if "route" in r:
                assert r["leg"] not in sent
                sent[r["leg"]] = True
    assert sent
