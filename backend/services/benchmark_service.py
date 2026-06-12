"""
Benchmark Service — Empirical complexity analysis for all algorithms.

Runs each algorithm with increasing input sizes and measures
execution time, producing data for complexity visualization.
"""

import time
import random
import networkx as nx
from engines.epidemic import bfs_spread, dfs_spread, boyer_moore_search
from engines.logistics import dijkstra_shortest_path, prims_mst, floyd_warshall, knapsack_01
from engines.sorting import merge_sort, quick_sort, heap_sort, topological_sort
from engines.compression import huffman_encode


def _generate_test_graph(n: int) -> nx.Graph:
    """Generate a connected random graph with n nodes for benchmarking."""
    # Use Watts-Strogatz for realistic connected graph
    k = min(4, n - 1)
    G = nx.watts_strogatz_graph(n, k, 0.3)
    # Add lat/lng attributes
    for node in G.nodes():
        G.nodes[node]["y"] = 12.9 + random.uniform(-0.05, 0.05)
        G.nodes[node]["x"] = 77.5 + random.uniform(-0.05, 0.05)
    # Add edge weights
    for u, v in G.edges():
        G[u][v]["length"] = random.uniform(100, 2000)
    return G


def _time_execution(func, *args, **kwargs) -> tuple[float, any]:
    """Time a function execution. Returns (time_ms, result)."""
    start = time.perf_counter()
    result = func(*args, **kwargs)
    # If result is a generator, consume it
    if hasattr(result, "__next__"):
        last = None
        for frame in result:
            last = frame
        result = last
    elapsed = (time.perf_counter() - start) * 1000
    return elapsed, result


def benchmark_algorithm(algorithm: str, input_sizes: list[int], iterations: int = 3) -> list[dict]:
    """
    Benchmark a single algorithm across multiple input sizes.
    
    Returns list of results with timing data for each input size.
    """
    results = []

    for n in input_sizes:
        times = []
        ops_count = 0

        for _ in range(iterations):
            try:
                t, result = _run_algorithm(algorithm, n)
                times.append(t)
                if isinstance(result, dict):
                    ops_count = result.get("operations", result.get("stats", {}).get("operations", 0))
            except Exception:
                times.append(-1)

        valid_times = [t for t in times if t >= 0]
        if not valid_times:
            continue

        results.append({
            "algorithm": algorithm,
            "input_size": n,
            "avg_time_ms": round(sum(valid_times) / len(valid_times), 3),
            "min_time_ms": round(min(valid_times), 3),
            "max_time_ms": round(max(valid_times), 3),
            "operations_count": ops_count,
            "complexity_class": _get_complexity_class(algorithm),
        })

    return results


def _run_algorithm(algorithm: str, n: int) -> tuple[float, any]:
    """Run a specific algorithm with input size n and return timing."""
    if algorithm == "bfs_spread":
        G = _generate_test_graph(n)
        initial = random.sample(list(G.nodes()), min(3, n))
        return _time_execution(bfs_spread, G, initial, 0.3, 0.1, 20)

    elif algorithm == "dfs_spread":
        G = _generate_test_graph(n)
        initial = random.sample(list(G.nodes()), min(3, n))
        return _time_execution(dfs_spread, G, initial, 0.3, 0.1, 20)

    elif algorithm == "dijkstra":
        G = _generate_test_graph(n)
        source = random.choice(list(G.nodes()))
        return _time_execution(dijkstra_shortest_path, G, source)

    elif algorithm == "prims_mst":
        G = _generate_test_graph(n)
        return _time_execution(prims_mst, G)

    elif algorithm == "floyd_warshall":
        G = _generate_test_graph(min(n, 200))
        return _time_execution(floyd_warshall, G, min(n, 200))

    elif algorithm == "knapsack":
        items = [{"name": f"item_{i}", "weight": random.uniform(1, 20), "value": random.uniform(10, 100)} for i in range(n)]
        return _time_execution(knapsack_01, items, n * 5.0)

    elif algorithm == "merge_sort":
        arr = [{"name": f"zone_{i}", "severity": random.uniform(0, 100)} for i in range(n)]
        return _time_execution(merge_sort, arr, "severity")

    elif algorithm == "quick_sort":
        arr = [{"name": f"zone_{i}", "severity": random.uniform(0, 100)} for i in range(n)]
        return _time_execution(quick_sort, arr, "severity")

    elif algorithm == "heap_sort":
        arr = [{"name": f"zone_{i}", "priority": random.uniform(0, 100)} for i in range(n)]
        return _time_execution(heap_sort, arr, "priority")

    elif algorithm == "boyer_moore":
        text = "".join(random.choices("abcdefghij-_", k=n))
        pattern = text[n // 3: n // 3 + min(10, n // 5)]
        return _time_execution(boyer_moore_search, text, pattern)

    elif algorithm == "huffman":
        text = "".join(random.choices("abcdefghijklmnopqrstuvwxyz .!,", k=n))
        return _time_execution(huffman_encode, text)

    else:
        raise ValueError(f"Unknown algorithm: {algorithm}")


def _get_complexity_class(algorithm: str) -> str:
    """Return the theoretical complexity class of an algorithm."""
    classes = {
        "bfs_spread": "O(V+E)",
        "dfs_spread": "O(V+E)",
        "dijkstra": "O((V+E) log V)",
        "prims_mst": "O(E log V)",
        "floyd_warshall": "O(V³)",
        "knapsack": "O(n×W)",
        "merge_sort": "O(n log n)",
        "quick_sort": "O(n log n) avg",
        "heap_sort": "O(n log n)",
        "boyer_moore": "O(n/m) best",
        "huffman": "O(n log n)",
        "branch_and_bound": "O(n! / pruning)",
        "backtracking": "O(C(n,k))",
        "topological_sort": "O(V+E)",
    }
    return classes.get(algorithm, "Unknown")


AVAILABLE_ALGORITHMS = [
    {"id": "bfs_spread", "name": "BFS Spread", "category": "Graph Traversal", "unit": "II"},
    {"id": "dfs_spread", "name": "DFS Spread", "category": "Graph Traversal", "unit": "II"},
    {"id": "dijkstra", "name": "Dijkstra's Shortest Path", "category": "Greedy", "unit": "IV"},
    {"id": "prims_mst", "name": "Prim's MST", "category": "Greedy", "unit": "IV"},
    {"id": "floyd_warshall", "name": "Floyd-Warshall", "category": "Dynamic Programming", "unit": "IV"},
    {"id": "knapsack", "name": "0/1 Knapsack", "category": "Dynamic Programming", "unit": "IV"},
    {"id": "merge_sort", "name": "Merge Sort", "category": "Divide & Conquer", "unit": "II"},
    {"id": "quick_sort", "name": "Quick Sort", "category": "Divide & Conquer", "unit": "II"},
    {"id": "heap_sort", "name": "Heap Sort", "category": "Sorting", "unit": "III"},
    {"id": "boyer_moore", "name": "Boyer-Moore", "category": "String Matching", "unit": "III"},
    {"id": "huffman", "name": "Huffman Coding", "category": "Greedy", "unit": "IV"},
    {"id": "topological_sort", "name": "Topological Sort", "category": "Graph", "unit": "II"},
    {"id": "branch_and_bound", "name": "Branch & Bound (TSP)", "category": "NP-Hard", "unit": "V"},
    {"id": "backtracking", "name": "Backtracking (Shelters)", "category": "NP-Hard", "unit": "V"},
]
