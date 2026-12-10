"""Vercel Python entry point: serves the FastAPI app from backend/ under /api/*.

Vercel functions cannot hold WebSockets, so the Live page falls back to POST /api/live/chunk there.
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "backend"))

from app import app  # noqa: E402,F401  (Vercel looks for an ASGI `app`)
