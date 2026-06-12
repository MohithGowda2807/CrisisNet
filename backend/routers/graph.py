"""
Graph Router — Endpoints for city graph loading and statistics.
"""

from fastapi import APIRouter, HTTPException
from services.graph_service import load_city_graph, graph_to_response, get_graph_stats

router = APIRouter()

# Available cities with their OSMnx query strings
AVAILABLE_CITIES = [
    {"id": "bangalore", "name": "Bangalore, India", "query": "Bangalore, India", "default_radius": 2000},
    {"id": "mumbai", "name": "Mumbai, India", "query": "Mumbai, India", "default_radius": 2000},
    {"id": "delhi", "name": "Delhi, India", "query": "Delhi, India", "default_radius": 2000},
    {"id": "chennai", "name": "Chennai, India", "query": "Chennai, India", "default_radius": 2000},
    {"id": "new_york", "name": "New York, USA", "query": "Manhattan, New York, USA", "default_radius": 2000},
    {"id": "london", "name": "London, UK", "query": "City of London, UK", "default_radius": 2000},
    {"id": "tokyo", "name": "Tokyo, Japan", "query": "Shibuya, Tokyo, Japan", "default_radius": 2000},
]


@router.get("/cities")
async def list_cities():
    """List available cities for simulation."""
    return {"cities": AVAILABLE_CITIES}


@router.get("/load")
async def load_graph(city: str = "Bangalore, India", radius: int = 2000):
    """Load a city road network graph."""
    try:
        G = load_city_graph(city, radius)
        response = graph_to_response(G, city)
        return response.model_dump()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to load graph: {str(e)}")


@router.get("/stats")
async def graph_stats(city: str = "Bangalore, India", radius: int = 2000):
    """Get statistics about a city graph."""
    try:
        G = load_city_graph(city, radius)
        stats = get_graph_stats(G, city)
        return stats.model_dump()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to compute stats: {str(e)}")
