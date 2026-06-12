"""
Graph Service — Loads real city road networks from OpenStreetMap via OSMnx.

Provides functions to:
- Download and cache city road networks
- Convert NetworkX graphs to serializable format
- Generate graph statistics
- Apply disaster damage to edges
"""

import os
import pickle
import hashlib
import networkx as nx

try:
    import osmnx as ox
except ImportError:
    ox = None

import random
import math
from models.schemas import NodeData, EdgeData, GraphResponse, GraphStats

CACHE_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "cache")


def _ensure_cache_dir():
    os.makedirs(CACHE_DIR, exist_ok=True)


def _cache_key(city: str, radius: int) -> str:
    raw = f"{city}_{radius}"
    return hashlib.md5(raw.encode()).hexdigest()


def _generate_synthetic_graph(city: str, radius: int) -> nx.Graph:
    """
    Generate a synthetic city-like graph when OSMnx is unavailable.
    Uses a grid + random edges to simulate a road network with realistic
    lat/lng coordinates.
    """
    # City center coordinates (approximate)
    city_coords = {
        "Bangalore, India": (12.9716, 77.5946),
        "Mumbai, India": (19.0760, 72.8777),
        "Delhi, India": (28.7041, 77.1025),
        "New York, USA": (40.7128, -74.0060),
        "London, UK": (51.5074, -0.1278),
        "Tokyo, Japan": (35.6762, 139.6503),
    }

    center = city_coords.get(city, (12.9716, 77.5946))
    
    # Scale radius to approximate degrees
    scale = radius / 111000  # ~111km per degree

    # Create grid dimensions based on radius — cap at 10x10=100 nodes
    grid_size = max(6, min(10, radius // 250))
    G = nx.Graph()

    node_id = 0
    node_grid = {}

    for i in range(grid_size):
        for j in range(grid_size):
            lat = center[0] + (i - grid_size / 2) * scale * 2 / grid_size
            lng = center[1] + (j - grid_size / 2) * scale * 2 / grid_size
            # Add small jitter for realism
            lat += random.uniform(-scale * 0.05, scale * 0.05)
            lng += random.uniform(-scale * 0.05, scale * 0.05)
            
            G.add_node(node_id, y=lat, x=lng)
            node_grid[(i, j)] = node_id
            node_id += 1

    # Add grid edges (roads)
    for i in range(grid_size):
        for j in range(grid_size):
            current = node_grid[(i, j)]
            # Right neighbor
            if j + 1 < grid_size:
                neighbor = node_grid[(i, j + 1)]
                dist = _haversine(
                    G.nodes[current]["y"], G.nodes[current]["x"],
                    G.nodes[neighbor]["y"], G.nodes[neighbor]["x"]
                )
                G.add_edge(current, neighbor, length=dist)
            # Bottom neighbor
            if i + 1 < grid_size:
                neighbor = node_grid[(i + 1, j)]
                dist = _haversine(
                    G.nodes[current]["y"], G.nodes[current]["x"],
                    G.nodes[neighbor]["y"], G.nodes[neighbor]["x"]
                )
                G.add_edge(current, neighbor, length=dist)

    # Add random diagonal/shortcut edges for realism
    num_shortcuts = int(node_id * 0.1)
    nodes = list(G.nodes())
    for _ in range(num_shortcuts):
        a, b = random.sample(nodes, 2)
        if not G.has_edge(a, b):
            dist = _haversine(
                G.nodes[a]["y"], G.nodes[a]["x"],
                G.nodes[b]["y"], G.nodes[b]["x"]
            )
            # Only add if reasonably close
            if dist < radius * 0.3:
                G.add_edge(a, b, length=dist)

    # Ensure connectivity — keep only largest connected component
    if not nx.is_connected(G):
        largest_cc = max(nx.connected_components(G), key=len)
        G = G.subgraph(largest_cc).copy()
        G = nx.convert_node_labels_to_integers(G)

    return G


def _haversine(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate distance in meters between two lat/lng points."""
    R = 6371000  # Earth radius in meters
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def load_city_graph(city: str, radius: int = 2000) -> nx.Graph:
    """
    Load a city road network graph. Uses OSMnx for real data if available,
    otherwise falls back to a synthetic graph.
    Results are cached to disk.
    """
    _ensure_cache_dir()
    cache_file = os.path.join(CACHE_DIR, f"{_cache_key(city, radius)}.pkl")

    # Check cache first
    if os.path.exists(cache_file):
        with open(cache_file, "rb") as f:
            return pickle.load(f)

    G = None

    # Try OSMnx for real data
    if ox is not None:
        try:
            G_directed = ox.graph_from_place(city, network_type="drive")
            # Simplify and convert to undirected
            G_directed = ox.simplification.consolidate_intersections(
                ox.projection.project_graph(G_directed), tolerance=15, rebuild_graph=True
            )
            G_directed = ox.projection.project_graph(G_directed, to_latlong=True)
            G = G_directed.to_undirected()
            
            # Subsample if too large — cap at 150 nodes
            if len(G.nodes()) > 150:
                center_node = ox.distance.nearest_nodes(
                    G_directed,
                    *ox.geocoding.geocode(city)[::-1]
                )
                # BFS to get nearby nodes
                nearby = set()
                queue = [center_node]
                while queue and len(nearby) < 150:
                    node = queue.pop(0)
                    if node not in nearby:
                        nearby.add(node)
                        queue.extend(n for n in G.neighbors(node) if n not in nearby)
                G = G.subgraph(nearby).copy()
        except Exception:
            G = None

    # Fallback to synthetic
    if G is None:
        G = _generate_synthetic_graph(city, radius)

    # Ensure all edges have 'length' attribute
    for u, v, data in G.edges(data=True):
        if "length" not in data:
            lat1, lng1 = G.nodes[u].get("y", 0), G.nodes[u].get("x", 0)
            lat2, lng2 = G.nodes[v].get("y", 0), G.nodes[v].get("x", 0)
            data["length"] = _haversine(lat1, lng1, lat2, lng2)

    # Ensure connectivity — always operate on largest connected component
    if not nx.is_connected(G):
        largest_cc = max(nx.connected_components(G), key=len)
        G = G.subgraph(largest_cc).copy()

    # Relabel nodes to sequential integers
    G = nx.convert_node_labels_to_integers(G)

    # Cache to disk
    with open(cache_file, "wb") as f:
        pickle.dump(G, f)

    return G


def graph_to_response(G: nx.Graph, city: str) -> GraphResponse:
    """Convert a NetworkX graph to API response format."""
    nodes = []
    lats, lngs = [], []

    for node_id, data in G.nodes(data=True):
        lat = data.get("y", data.get("lat", 0))
        lng = data.get("x", data.get("lng", 0))
        lats.append(lat)
        lngs.append(lng)
        nodes.append(NodeData(
            id=int(node_id),
            lat=float(lat),
            lng=float(lng),
            label=str(node_id),
            state="normal"
        ))

    edges = []
    for u, v, data in G.edges(data=True):
        edges.append(EdgeData(
            source=int(u),
            target=int(v),
            weight=round(float(data.get("length", 1.0)), 2),
            state="normal"
        ))

    bounds = {
        "north": max(lats) if lats else 0,
        "south": min(lats) if lats else 0,
        "east": max(lngs) if lngs else 0,
        "west": min(lngs) if lngs else 0,
    }

    return GraphResponse(
        nodes=nodes,
        edges=edges,
        node_count=len(nodes),
        edge_count=len(edges),
        city=city,
        bounds=bounds,
    )


def get_graph_stats(G: nx.Graph, city: str) -> GraphStats:
    """Compute statistics about the graph."""
    degrees = [d for _, d in G.degree()]
    components = nx.number_connected_components(G)

    # Diameter estimate (only on largest component to avoid infinite)
    largest_cc = max(nx.connected_components(G), key=len)
    subgraph = G.subgraph(largest_cc)
    try:
        # Sample-based diameter estimate for large graphs
        if len(subgraph) > 100:
            samples = random.sample(list(subgraph.nodes()), min(20, len(subgraph)))
            max_dist = 0
            for s in samples:
                lengths = nx.single_source_shortest_path_length(subgraph, s)
                max_dist = max(max_dist, max(lengths.values()))
            diameter_est = max_dist
        else:
            diameter_est = nx.diameter(subgraph)
    except Exception:
        diameter_est = -1

    return GraphStats(
        node_count=G.number_of_nodes(),
        edge_count=G.number_of_edges(),
        avg_degree=round(sum(degrees) / max(len(degrees), 1), 2),
        density=round(nx.density(G), 6),
        diameter_estimate=diameter_est,
        connected_components=components,
        city=city,
    )


def apply_disaster_damage(G: nx.Graph, damage_fraction: float, severity: float) -> tuple[nx.Graph, list[tuple]]:
    """
    Simulate disaster damage by increasing edge weights and marking
    some edges as damaged/destroyed.
    
    Returns the modified graph and list of damaged edges.
    """
    G = G.copy()
    edges = list(G.edges())
    num_damaged = max(1, int(len(edges) * damage_fraction))
    damaged_edges = random.sample(edges, min(num_damaged, len(edges)))

    for u, v in damaged_edges:
        original_weight = G[u][v].get("length", 100)
        # Increase weight based on severity (damage makes roads harder to traverse)
        damage_multiplier = 1 + severity * random.uniform(2, 10)
        G[u][v]["length"] = original_weight * damage_multiplier
        G[u][v]["damaged"] = True
        G[u][v]["damage_level"] = round(severity * random.uniform(0.5, 1.0), 2)

    return G, damaged_edges
