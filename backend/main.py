"""
CrisisNet Backend — FastAPI Application Entry Point

Serves the REST API and WebSocket endpoints for the CrisisNet
Epidemic & Disaster Relief Optimizer.
"""

import os
import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from routers import graph, simulation, benchmark, auth, saas

# ── Load env config ───────────────────────────────────────────────────
from dotenv import load_dotenv
load_dotenv()

ALLOWED_ORIGINS_RAW = os.getenv(
    "ALLOWED_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000",
)
ALLOWED_ORIGINS = [o.strip() for o in ALLOWED_ORIGINS_RAW.split(",")]

app = FastAPI(
    title="CrisisNet API",
    description="Epidemic & Disaster Relief Optimizer — Backend API",
    version="1.0.0",
)

# ── CORS ─────────────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Routers ───────────────────────────────────────────────────────────
app.include_router(graph.router, prefix="/api/graph", tags=["Graph"])
app.include_router(simulation.router, prefix="/api/simulation", tags=["Simulation"])
app.include_router(benchmark.router, prefix="/api/benchmark", tags=["Benchmark"])
app.include_router(auth.router, prefix="/api", tags=["Auth"])
app.include_router(saas.router, prefix="/api", tags=["SaaS"])


@app.get("/")
async def root():
    return {
        "name": "CrisisNet API",
        "version": "1.0.0",
        "status": "operational",
        "docs": "/docs",
    }


@app.get("/health")
async def health():
    """Health-check endpoint — frontend pings this to confirm backend is alive."""
    return {"status": "ok", "version": "1.0.0"}


if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
