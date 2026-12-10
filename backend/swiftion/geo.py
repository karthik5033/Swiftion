"""Bengaluru South zone: stores, flood spots, travel-time model."""
import math

BBOX = {"south": 12.895, "north": 12.945, "west": 77.600, "east": 77.660}

STORES = [
    {"id": "S1", "name": "HSR Sector 2", "lat": 12.9105, "lon": 77.6460, "pickers": 4},
    {"id": "S2", "name": "Koramangala 5th Block", "lat": 12.9345, "lon": 77.6190, "pickers": 4},
    {"id": "S3", "name": "BTM 2nd Stage", "lat": 12.9165, "lon": 77.6100, "pickers": 3},
    {"id": "S4", "name": "Bommanahalli", "lat": 12.9020, "lon": 77.6280, "pickers": 3},
]

# shortcut: placeholder waterlogging spots near known low points; replace with BBMP list data for a pilot.
FLOOD_SPOTS = [
    {"name": "Silk Board junction", "lat": 12.9177, "lon": 77.6238, "radius_m": 450},
    {"name": "Agara lake edge", "lat": 12.9240, "lon": 77.6460, "radius_m": 400},
    {"name": "Koramangala 8th Block dip", "lat": 12.9410, "lon": 77.6290, "radius_m": 350},
    {"name": "BTM Udupi Garden underpass", "lat": 12.9125, "lon": 77.6080, "radius_m": 300},
    {"name": "HSR 27th Main", "lat": 12.9060, "lon": 77.6520, "radius_m": 300},
]

# Residential demand centres (weight, lat, lon, spread in degrees)
HOTSPOTS = [
    (1.4, 12.9120, 77.6420, 0.006),  # HSR sectors
    (1.2, 12.9330, 77.6230, 0.006),  # Koramangala
    (1.0, 12.9170, 77.6080, 0.005),  # BTM
    (0.7, 12.9030, 77.6300, 0.005),  # Bommanahalli
    (0.8, 12.9260, 77.6380, 0.005),  # Agara / Jakkasandra
    (0.5, 12.9400, 77.6100, 0.004),  # Ejipura edge
]

DETOUR = 1.35       # road distance / straight-line distance
MAX_KMH = 25.0      # hard rider speed cap (both fleets)
BASE_KMH = 20.0


_RAD = math.pi / 180.0  # same constant math.radians multiplies by, so results are bit-identical


def km(a, b):
    """Haversine distance in km between (lat, lon) tuples."""
    la1, lo1, la2, lo2 = a[0] * _RAD, a[1] * _RAD, b[0] * _RAD, b[1] * _RAD
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 6371 * 2 * math.asin(math.sqrt(h))


def near_flood(p, scale=1.0):
    for f in FLOOD_SPOTS:
        # cheap box test first: 1 deg lat >= 110.5 km, 1 deg lon >= 105 km below 18 deg N (Bengaluru ~12.9)
        r_km = f["radius_m"] * scale / 1000
        if abs(p[0] - f["lat"]) * 110.5 > r_km or abs(p[1] - f["lon"]) * 105.0 > r_km:
            continue
        if km(p, (f["lat"], f["lon"])) * 1000 <= f["radius_m"] * scale:
            return True
    return False


def travel_min(a, b, speed_mult=1.0, raining=False, flood_aware=False):
    """Minutes for a rider to ride a->b. Speed is capped; flood spots add delay while raining."""
    speed = min(BASE_KMH * speed_mult, MAX_KMH)
    t = km(a, b) * DETOUR / speed * 60
    if raining:
        mid = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        if near_flood(a) or near_flood(b) or near_flood(mid):
            t += 0.8 if flood_aware else 3.0  # flood-aware routing detours instead of wading through
    return t


def society_of(p):
    """Apartment-society cluster id (~200 m cells): orders in one cell share a gate."""
    return (round(p[0] / 0.0018), round(p[1] / 0.0018))
