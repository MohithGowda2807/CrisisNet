"""
Logistics Engine — Dijkstra, Prim's MST, Floyd-Warshall, 0/1 Knapsack.

All algorithms operate on real road network graphs and return
step-by-step execution data for visualization.
"""

import heapq
import math
from typing import Generator
import networkx as nx


def dijkstra_shortest_path(
    G: nx.Graph,
    source: int,
    targets: list[int] | None = None,
) -> Generator[dict, None, None]:
    """
    Dijkstra's algorithm for shortest path from source to all/specific targets.
    
    Yields step-by-step state for animation:
    - Current node being processed
    - Priority queue state
    - Distances discovered so far
    - Edges relaxed
    """
    dist = {node: float("inf") for node in G.nodes()}
    prev = {node: None for node in G.nodes()}
    dist[source] = 0
    visited = set()
    pq = [(0, source)]
    operations = 0
    step = 0
    history = []
    relaxed_edges = []
    targets_found = set()

    while pq:
        d, u = heapq.heappop(pq)
        operations += 1

        if u in visited:
            continue
        visited.add(u)
        step += 1

        # Check if we found a target
        if targets and u in targets:
            targets_found.add(u)

        edges_relaxed_this_step = []

        for v, data in G[u].items():
            operations += 1
            weight = data.get("length", 1.0)
            new_dist = d + weight

            if new_dist < dist[v]:
                dist[v] = new_dist
                prev[v] = u
                heapq.heappush(pq, (new_dist, v))
                edges_relaxed_this_step.append({"from": u, "to": v, "dist": round(new_dist, 2)})
                relaxed_edges.append((u, v))

        if step % 500 == 0:
            print(f"[Algorithm: Dijkstra] ⏳ Explored {step} nodes... Queue size: {len(pq)} | Current Path Cost: {d:.2f}")

        # Basic history snapshot for visualization
        history.append({
            "current": u,
            "relaxed": edges_relaxed_this_step,
            "dist": d
        })

        log_entry = (
            f"Step {step}: Visit node {u} (dist={round(d, 2)}m), "
            f"relaxed {len(edges_relaxed_this_step)} edges"
        )
        history.append(log_entry)

        yield {
            "step": step,
            "phase": "routing",
            "algorithm": "Dijkstra's Shortest Path",
            "description": log_entry,
            "current_node": u,
            "visited": list(visited),
            "distances": {k: round(v, 2) for k, v in dist.items() if v < float("inf")},
            "relaxed_edges": edges_relaxed_this_step,
            "all_relaxed": relaxed_edges.copy(),
            "stats": {
                "operations": operations,
                "nodes_visited": len(visited),
                "pq_size": len(pq),
                "targets_found": len(targets_found) if targets else "all",
            },
            "log": list(history),
        }

        # Early termination if all targets found
        if targets and targets_found == set(targets):
            break

    # Reconstruct paths to targets
    paths = {}
    if targets:
        for t in targets:
            path = []
            node = t
            while node is not None:
                path.append(node)
                node = prev[node]
            path.reverse()
            if dist[t] < float("inf"):
                paths[t] = {
                    "path": path,
                    "distance": round(dist[t], 2),
                    "hops": len(path) - 1,
                }

    yield {
        "step": step,
        "phase": "routing_complete",
        "algorithm": "Dijkstra's Shortest Path",
        "description": f"Dijkstra complete. Visited {len(visited)} nodes in {step} steps.",
        "visited": list(visited),
        "distances": {k: round(v, 2) for k, v in dist.items() if v < float("inf")},
        "paths": paths,
        "stats": {
            "operations": operations,
            "nodes_visited": len(visited),
            "total_steps": step,
        },
        "log": history,
        "is_complete": True,
    }


def prims_mst(G: nx.Graph) -> Generator[dict, None, None]:
    """
    Prim's algorithm for Minimum Spanning Tree.
    
    Used for road reconstruction — find the minimum cost set of roads
    to repair that keeps all zones connected.
    
    Yields step-by-step state for animation.
    """
    if G.number_of_nodes() == 0:
        return

    start = list(G.nodes())[0]
    in_mst = {start}
    mst_edges = []
    total_weight = 0
    operations = 0
    step = 0
    history = []

    # Priority queue: (weight, from_node, to_node)
    candidates = []
    for neighbor, data in G[start].items():
        weight = data.get("length", 1.0)
        heapq.heappush(candidates, (weight, start, neighbor))
        operations += 1

    while candidates and len(in_mst) < G.number_of_nodes():
        weight, u, v = heapq.heappop(candidates)
        operations += 1

        if v in in_mst:
            continue

        in_mst.add(v)
        mst_edges.append({"from": u, "to": v, "weight": round(weight, 2)})
        total_weight += weight
        step += 1

        # Add new candidates from v
        for neighbor, data in G[v].items():
            if neighbor not in in_mst:
                w = data.get("length", 1.0)
                heapq.heappush(candidates, (w, v, neighbor))
                operations += 1

        log_entry = (
            f"Step {step}: Add edge ({u}→{v}, {round(weight, 2)}m) to MST. "
            f"Total cost: {round(total_weight, 2)}m. "
            f"MST has {len(in_mst)}/{G.number_of_nodes()} nodes."
        )
        history.append(log_entry)

        yield {
            "step": step,
            "phase": "road_reconstruction",
            "algorithm": "Prim's MST",
            "description": log_entry,
            "mst_nodes": list(in_mst),
            "mst_edges": list(mst_edges),
            "latest_edge": {"from": u, "to": v, "weight": round(weight, 2)},
            "stats": {
                "operations": operations,
                "mst_node_count": len(in_mst),
                "mst_edge_count": len(mst_edges),
                "total_weight": round(total_weight, 2),
                "remaining": G.number_of_nodes() - len(in_mst),
            },
            "log": list(history),
        }

    yield {
        "step": step,
        "phase": "road_reconstruction_complete",
        "algorithm": "Prim's MST",
        "description": (
            f"MST complete. {len(mst_edges)} roads to repair, "
            f"total reconstruction cost: {round(total_weight, 2)}m"
        ),
        "mst_nodes": list(in_mst),
        "mst_edges": list(mst_edges),
        "stats": {
            "operations": operations,
            "total_weight": round(total_weight, 2),
            "total_steps": step,
        },
        "log": history,
        "is_complete": True,
    }


def floyd_warshall(G: nx.Graph, max_nodes: int = 100) -> dict:
    """
    Floyd-Warshall all-pairs shortest paths.
    
    Used for complete routing table computation for multi-depot
    disaster relief planning.
    
    For large graphs, operates on a subgraph of max_nodes.
    """
    nodes = list(G.nodes())[:max_nodes]
    n = len(nodes)
    node_idx = {node: i for i, node in enumerate(nodes)}
    
    # Initialize distance matrix
    INF = float("inf")
    dist = [[INF] * n for _ in range(n)]
    next_hop = [[None] * n for _ in range(n)]
    operations = 0

    for i in range(n):
        dist[i][i] = 0

    for u, v, data in G.edges(data=True):
        if u in node_idx and v in node_idx:
            i, j = node_idx[u], node_idx[v]
            w = data.get("length", 1.0)
            dist[i][j] = w
            dist[j][i] = w
            next_hop[i][j] = j
            next_hop[j][i] = i
            operations += 2

    # Floyd-Warshall main loop
    steps = []
    for k in range(n):
        improvements = 0
        for i in range(n):
            for j in range(n):
                operations += 1
                if dist[i][k] + dist[k][j] < dist[i][j]:
                    dist[i][j] = dist[i][k] + dist[k][j]
                    next_hop[i][j] = next_hop[i][k]
                    improvements += 1

        steps.append({
            "k": k,
            "node": nodes[k],
            "improvements": improvements,
        })

    # Build result summary
    reachable_pairs = sum(1 for i in range(n) for j in range(i + 1, n) if dist[i][j] < INF)
    avg_dist = 0
    count = 0
    for i in range(n):
        for j in range(i + 1, n):
            if dist[i][j] < INF:
                avg_dist += dist[i][j]
                count += 1
    avg_dist = round(avg_dist / max(count, 1), 2)

    return {
        "algorithm": "Floyd-Warshall",
        "node_count": n,
        "operations": operations,
        "complexity": f"O(n³) = O({n}³) = {n**3} iterations",
        "reachable_pairs": reachable_pairs,
        "total_pairs": n * (n - 1) // 2,
        "avg_distance": avg_dist,
        "steps": steps[:20],  # first 20 steps for log
        "description": (
            f"Computed all-pairs shortest paths for {n} nodes. "
            f"{reachable_pairs} reachable pairs, avg distance: {avg_dist}m. "
            f"{operations} operations (O(n³))."
        ),
    }


def knapsack_01(
    items: list[dict],
    capacity: float,
) -> dict:
    """
    0/1 Knapsack for relief truck loading optimization.
    
    Given a set of supply items with weights and values (importance),
    find the optimal loading that maximizes total value within
    the truck's weight capacity.
    
    Returns selected items, DP table dimensions, and metrics.
    """
    n = len(items)
    # Discretize capacity for DP (scale to integer cents)
    scale = 10
    W = int(capacity * scale)
    operations = 0

    # DP table
    dp = [[0] * (W + 1) for _ in range(n + 1)]

    for i in range(1, n + 1):
        w = int(items[i - 1]["weight"] * scale)
        v = items[i - 1]["value"]
        for j in range(W + 1):
            operations += 1
            if w <= j:
                dp[i][j] = max(dp[i - 1][j], dp[i - 1][j - w] + v)
            else:
                dp[i][j] = dp[i - 1][j]

    # Backtrack to find selected items
    selected = []
    j = W
    for i in range(n, 0, -1):
        if dp[i][j] != dp[i - 1][j]:
            selected.append(items[i - 1])
            j -= int(items[i - 1]["weight"] * scale)
        operations += 1

    total_weight = sum(item["weight"] for item in selected)
    total_value = sum(item["value"] for item in selected)

    return {
        "algorithm": "0/1 Knapsack",
        "selected_items": selected,
        "total_weight": round(total_weight, 2),
        "total_value": round(total_value, 2),
        "capacity": capacity,
        "utilization": round(total_weight / capacity * 100, 1),
        "items_considered": n,
        "items_selected": len(selected),
        "dp_table_size": f"{n + 1} × {W + 1}",
        "operations": operations,
        "complexity": f"O(n×W) = O({n}×{W}) = {n * W}",
        "description": (
            f"Loaded {len(selected)}/{n} items. "
            f"Total weight: {round(total_weight, 2)}/{capacity}kg "
            f"({round(total_weight / capacity * 100, 1)}% utilization). "
            f"Total value: {round(total_value, 2)}."
        ),
    }


# Default supply items for demo
DEFAULT_SUPPLIES = [
    {"name": "Drinking Water (20L)", "weight": 20.0, "value": 95},
    {"name": "Rice (10kg)", "weight": 10.0, "value": 80},
    {"name": "First Aid Kit", "weight": 5.0, "value": 90},
    {"name": "Blankets (×10)", "weight": 8.0, "value": 60},
    {"name": "Tarpaulin Sheets", "weight": 12.0, "value": 70},
    {"name": "Medicine Box", "weight": 3.0, "value": 98},
    {"name": "Torch + Batteries", "weight": 2.0, "value": 40},
    {"name": "Canned Food (×20)", "weight": 15.0, "value": 75},
    {"name": "Baby Food + Supplies", "weight": 6.0, "value": 85},
    {"name": "Tent (4-person)", "weight": 18.0, "value": 65},
    {"name": "Cooking Stove + Gas", "weight": 7.0, "value": 50},
    {"name": "Rope (50m)", "weight": 4.0, "value": 35},
    {"name": "Chlorine Tablets", "weight": 1.0, "value": 88},
    {"name": "Generator (small)", "weight": 25.0, "value": 55},
    {"name": "Satellite Phone", "weight": 1.5, "value": 92},
]
