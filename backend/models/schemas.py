"""
Pydantic schemas for CrisisNet API request/response models.
"""

from __future__ import annotations
from pydantic import BaseModel, Field
from typing import Optional
from enum import Enum


# ── Enums ──────────────────────────────────────────────────────────────

class CrisisMode(str, Enum):
    EPIDEMIC = "epidemic"
    DISASTER = "disaster"
    DUAL = "dual"


class SimulationState(str, Enum):
    READY = "ready"
    RUNNING = "running"
    PAUSED = "paused"
    COMPLETE = "complete"


class SpreadAlgorithm(str, Enum):
    BFS = "bfs"
    DFS = "dfs"


class RoutingAlgorithm(str, Enum):
    DIJKSTRA = "dijkstra"
    FLOYD_WARSHALL = "floyd_warshall"
    PRIMS_MST = "prims_mst"


class SortAlgorithm(str, Enum):
    MERGE = "merge_sort"
    QUICK = "quick_sort"
    HEAP = "heap_sort"


# ── Graph Schemas ──────────────────────────────────────────────────────

class CityRequest(BaseModel):
    city: str = Field(default="Bangalore, India", description="City name for OSMnx query")
    radius: int = Field(default=2000, description="Radius in meters from city center", ge=500, le=10000)


class NodeData(BaseModel):
    id: int
    lat: float
    lng: float
    label: str = ""
    state: str = "normal"  # normal, infected, recovered, damaged, shelter, depot


class EdgeData(BaseModel):
    source: int
    target: int
    weight: float
    state: str = "normal"  # normal, damaged, repaired, route, spread


class GraphResponse(BaseModel):
    nodes: list[NodeData]
    edges: list[EdgeData]
    node_count: int
    edge_count: int
    city: str
    bounds: dict  # {north, south, east, west}


class GraphStats(BaseModel):
    node_count: int
    edge_count: int
    avg_degree: float
    density: float
    diameter_estimate: int
    connected_components: int
    city: str


# ── Simulation Schemas ─────────────────────────────────────────────────

class SimulationConfig(BaseModel):
    city: str = "Bangalore, India"
    radius: int = 2000
    mode: CrisisMode = CrisisMode.DUAL
    # Epidemic params
    r0: float = Field(default=2.5, ge=0.5, le=10.0, description="Basic reproduction number")
    infection_prob: float = Field(default=0.3, ge=0.01, le=1.0)
    recovery_rate: float = Field(default=0.1, ge=0.01, le=0.5)
    initial_infected: int = Field(default=3, ge=1, le=20)
    vaccination_budget: int = Field(default=10, ge=0, le=100)
    spread_algorithm: SpreadAlgorithm = SpreadAlgorithm.BFS
    # Disaster params
    damage_fraction: float = Field(default=0.3, ge=0.05, le=0.8, description="Fraction of edges damaged")
    disaster_severity: float = Field(default=0.5, ge=0.1, le=1.0)
    num_depots: int = Field(default=2, ge=1, le=5)
    num_shelters: int = Field(default=4, ge=1, le=10)
    truck_capacity: float = Field(default=100.0, ge=10.0, le=1000.0)
    routing_algorithm: RoutingAlgorithm = RoutingAlgorithm.DIJKSTRA
    # Simulation params
    speed: float = Field(default=1.0, ge=0.1, le=5.0, description="Simulation speed multiplier")


class SimulationFrame(BaseModel):
    step: int
    phase: str  # "epidemic_spread", "disaster_damage", "vaccination", "routing", etc.
    algorithm: str
    description: str
    nodes: list[NodeData]
    edges: list[EdgeData]
    stats: dict
    algorithm_log: list[str]
    is_complete: bool = False


class SimulationStatus(BaseModel):
    state: SimulationState
    current_step: int
    total_steps: int
    mode: CrisisMode
    stats: dict


# ── Benchmark Schemas ──────────────────────────────────────────────────

class BenchmarkRequest(BaseModel):
    algorithms: list[str]
    input_sizes: list[int] = Field(default=[50, 100, 200, 500, 1000, 2000])
    iterations: int = Field(default=3, ge=1, le=10)


class BenchmarkResult(BaseModel):
    algorithm: str
    input_size: int
    avg_time_ms: float
    min_time_ms: float
    max_time_ms: float
    operations_count: int
    complexity_class: str  # "O(n)", "O(n log n)", "O(n²)", "O(n³)", "O(2^n)"


class BenchmarkResponse(BaseModel):
    results: list[BenchmarkResult]
    total_time_ms: float


# ── Knapsack Schemas ───────────────────────────────────────────────────

class SupplyItem(BaseModel):
    name: str
    weight: float
    value: float  # priority/importance


class KnapsackResult(BaseModel):
    selected_items: list[SupplyItem]
    total_weight: float
    total_value: float
    capacity: float
    dp_table_size: str


# ── Huffman Schemas ────────────────────────────────────────────────────

class HuffmanResult(BaseModel):
    original_text: str
    encoded_bits: str
    compression_ratio: float
    code_table: dict[str, str]
    tree_structure: dict
    original_size_bits: int
    compressed_size_bits: int
