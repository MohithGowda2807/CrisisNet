"""
NP-Hard Solvers — Branch & Bound TSP, Backtracking Shelter Placement.

These algorithms solve computationally intractable problems with
exact and approximate methods, demonstrating NP-complexity concepts.
"""

import math
import random
import time
from typing import Generator
import networkx as nx

# Hard wall-clock timeout for NP-hard routines (seconds)
_TSP_TIMEOUT = 4.0
_BACKTRACK_TIMEOUT = 3.0


def branch_and_bound_tsp(
    G: nx.Graph,
    depot: int,
    targets: list[int],
    max_nodes: int = 8,
    timeout: float = _TSP_TIMEOUT,
) -> Generator[dict, None, None]:
    """
    Branch & Bound for Travelling Salesman Problem variant.
    
    Find the optimal route for a rescue team starting at depot,
    visiting all target zones, and returning to depot.
    
    Uses lower-bound estimation to prune branches.
    Yields step-by-step state for animation.
    """
    # Limit problem size for tractability
    if len(targets) > max_nodes:
        targets = targets[:max_nodes]

    all_nodes = [depot] + targets
    n = len(all_nodes)
    operations = 0
    step = 0
    history = []

    # Precompute shortest distances between all pairs using Dijkstra
    dist_matrix = {}
    for i, u in enumerate(all_nodes):
        try:
            lengths = nx.single_source_dijkstra_path_length(G, u, weight="length")
        except Exception:
            lengths = {}
        for j, v in enumerate(all_nodes):
            dist_matrix[(i, j)] = lengths.get(v, float("inf"))
        operations += len(lengths)

    # Lower bound: sum of minimum outgoing edges / 2
    def compute_lower_bound(visited_mask, current, cost):
        lb = cost
        for i in range(n):
            if not (visited_mask & (1 << i)):
                min_edge = float("inf")
                for j in range(n):
                    if i != j:
                        min_edge = min(min_edge, dist_matrix.get((i, j), float("inf")))
                lb += min_edge
        return lb

    best_cost = float("inf")
    best_path = []
    nodes_explored = 0
    nodes_pruned = 0
    start_time = time.time()

    # Stack-based B&B: (cost, visited_mask, current_node, path)
    initial_mask = 1  # depot visited
    stack = [(0, initial_mask, 0, [0])]  # start at depot (index 0)

    while stack:
        # ── Timeout guard ────────────────────────────────────────────
        if time.time() - start_time > timeout:
            log_entry = (
                f"Time limit ({timeout}s) reached. Returning best route found. "
                f"Explored {nodes_explored}, pruned {nodes_pruned}."
            )
            history.append(log_entry)
            yield {
                "step": step,
                "phase": "rescue_routing_complete",
                "algorithm": "Branch & Bound (TSP)",
                "description": log_entry,
                "optimal_path": [all_nodes[i] for i in best_path] if best_path else [],
                "optimal_cost": round(best_cost, 2) if best_cost < float("inf") else None,
                "nodes_explored": nodes_explored,
                "nodes_pruned": nodes_pruned,
                "timed_out": True,
                "stats": {"operations": operations, "explored": nodes_explored, "pruned": nodes_pruned},
                "log": list(history),
                "is_complete": True,
            }
            return
        # ────────────────────────────────────────────────────────────
        cost, visited, current, path = stack.pop()
        operations += 1
        nodes_explored += 1
        step += 1

        # All nodes visited — return to depot
        if visited == (1 << n) - 1:
            total = cost + dist_matrix.get((current, 0), float("inf"))
            if total < best_cost:
                best_cost = total
                best_path = path + [0]

                log_entry = (
                    f"Step {step}: Found better tour! Cost: {round(total, 2)}m. "
                    f"Path: {' → '.join(str(all_nodes[i]) for i in best_path)}"
                )
                history.append(log_entry)

                yield {
                    "step": step,
                    "phase": "rescue_routing",
                    "algorithm": "Branch & Bound (TSP)",
                    "description": log_entry,
                    "current_best_path": [all_nodes[i] for i in best_path],
                    "current_best_cost": round(best_cost, 2),
                    "nodes_explored": nodes_explored,
                    "nodes_pruned": nodes_pruned,
                    "stats": {"operations": operations, "explored": nodes_explored, "pruned": nodes_pruned},
                    "log": list(history),
                }
            continue

        # Try extending to unvisited nodes
        for next_idx in range(n):
            if visited & (1 << next_idx):
                continue

            new_cost = cost + dist_matrix.get((current, next_idx), float("inf"))
            new_mask = visited | (1 << next_idx)
            operations += 1

            # Compute lower bound
            lb = compute_lower_bound(new_mask, next_idx, new_cost)
            operations += n

            if lb < best_cost:
                stack.append((new_cost, new_mask, next_idx, path + [next_idx]))
            else:
                nodes_pruned += 1

        # Periodic yield for animation
        if step % max(1, n * 2) == 0:
            log_entry = (
                f"Step {step}: Exploring... Best: {round(best_cost, 2)}m. "
                f"Explored: {nodes_explored}, Pruned: {nodes_pruned}"
            )
            history.append(log_entry)
            yield {
                "step": step,
                "phase": "rescue_routing",
                "algorithm": "Branch & Bound (TSP)",
                "description": log_entry,
                "current_best_path": [all_nodes[i] for i in best_path] if best_path else [],
                "current_best_cost": round(best_cost, 2) if best_cost < float("inf") else None,
                "nodes_explored": nodes_explored,
                "nodes_pruned": nodes_pruned,
                "stats": {"operations": operations, "explored": nodes_explored, "pruned": nodes_pruned},
                "log": list(history),
            }

    # Final result
    yield {
        "step": step,
        "phase": "rescue_routing_complete",
        "algorithm": "Branch & Bound (TSP)",
        "description": (
            f"Optimal rescue route found! Cost: {round(best_cost, 2)}m. "
            f"Explored {nodes_explored} nodes, pruned {nodes_pruned}. "
            f"Route: {' → '.join(str(all_nodes[i]) for i in best_path)}"
        ),
        "optimal_path": [all_nodes[i] for i in best_path],
        "optimal_cost": round(best_cost, 2),
        "nodes_explored": nodes_explored,
        "nodes_pruned": nodes_pruned,
        "stats": {
            "operations": operations,
            "explored": nodes_explored,
            "pruned": nodes_pruned,
            "total_steps": step,
            "pruning_efficiency": round(nodes_pruned / max(nodes_explored + nodes_pruned, 1) * 100, 1),
        },
        "log": history,
        "is_complete": True,
    }


def backtracking_shelter_placement(
    G: nx.Graph,
    num_shelters: int,
    min_distance: float = 500,
    timeout: float = _BACKTRACK_TIMEOUT,
) -> Generator[dict, None, None]:
    """
    Backtracking algorithm for shelter placement.
    
    Place emergency shelters at graph nodes such that no two shelters
    are within min_distance of each other (constraint satisfaction).
    Similar to N-Queens — non-conflicting zone placement.
    
    Yields step-by-step state for animation.
    """
    nodes = list(G.nodes())
    n = len(nodes)
    operations = 0
    step = 0
    history = []
    best_solution = []
    start_time = time.time()

    # Precompute distances using shortest paths (sample for speed)
    node_positions = {}
    for node in nodes:
        data = G.nodes[node]
        node_positions[node] = (data.get("y", 0), data.get("x", 0))

    def euclidean_approx(a, b):
        """Approximate distance using Euclidean on lat/lng (fast enough for constraint checking)."""
        lat1, lng1 = node_positions[a]
        lat2, lng2 = node_positions[b]
        # Approximate meters
        dlat = (lat2 - lat1) * 111000
        dlng = (lng2 - lng1) * 111000 * math.cos(math.radians(lat1))
        return math.sqrt(dlat ** 2 + dlng ** 2)

    def is_valid(node, current_placements):
        """Check if placing a shelter at node violates minimum distance constraint."""
        nonlocal operations
        for placed in current_placements:
            operations += 1
            if euclidean_approx(node, placed) < min_distance:
                return False
        return True

    def backtrack(start_idx, current):
        nonlocal step, operations, best_solution

        # Timeout guard
        if time.time() - start_time > timeout:
            return True  # stop recursion

        if len(current) == num_shelters:
            if not best_solution or _coverage_score(G, current, node_positions) > _coverage_score(G, best_solution, node_positions):
                best_solution = list(current)
            return True

        for i in range(start_idx, n):
            if time.time() - start_time > timeout:
                return True
            node = nodes[i]
            operations += 1
            step += 1

            if is_valid(node, current):
                current.append(node)

                log_entry = (
                    f"Step {step}: Place shelter at node {node}. "
                    f"Shelters placed: {len(current)}/{num_shelters}"
                )

                # Yield progress periodically
                if step % 10 == 0 or len(current) == num_shelters:
                    history.append(log_entry)
                    yield {
                        "step": step,
                        "phase": "shelter_placement",
                        "algorithm": "Backtracking",
                        "description": log_entry,
                        "current_placements": list(current),
                        "trying_node": node,
                        "stats": {"operations": operations, "shelters_placed": len(current)},
                        "log": list(history),
                    }

                yield from backtrack(i + 1, current)

                if best_solution and len(best_solution) == num_shelters:
                    return

                current.pop()  # Backtrack

    yield from backtrack(0, [])

    yield {
        "step": step,
        "phase": "shelter_placement_complete",
        "algorithm": "Backtracking",
        "description": (
            f"Placed {len(best_solution)} shelters with min distance {min_distance}m apart. "
            f"{operations} operations, {step} total steps."
        ),
        "placements": best_solution,
        "stats": {
            "operations": operations,
            "total_steps": step,
            "shelters_placed": len(best_solution),
            "min_distance": min_distance,
        },
        "log": history,
        "is_complete": True,
    }


def _coverage_score(G, shelters, positions):
    """Score a shelter placement by total coverage radius."""
    if not shelters:
        return 0
    total = 0
    for node in G.nodes():
        min_dist = float("inf")
        for s in shelters:
            lat1, lng1 = positions.get(node, (0, 0))
            lat2, lng2 = positions.get(s, (0, 0))
            dlat = (lat2 - lat1) * 111000
            dlng = (lng2 - lng1) * 111000
            d = math.sqrt(dlat ** 2 + dlng ** 2)
            min_dist = min(min_dist, d)
        total += 1 / (1 + min_dist)
    return total


def np_completeness_demo() -> dict:
    """
    Demonstrate NP-Completeness concepts:
    - Formal problem definition
    - Reduction from known NP-Complete problem
    - Approximation algorithm comparison
    """
    return {
        "problem": "Optimal Multi-Resource Allocation in Dual-Crisis",
        "formal_definition": (
            "Given a graph G=(V,E), a set of resources R with costs, "
            "k affected zones, and constraints C (budget, time, capacity), "
            "find an allocation A: R→V that maximizes total lives saved "
            "subject to constraints C."
        ),
        "np_hardness_proof": {
            "reduction_from": "Set Cover Problem (known NP-Complete)",
            "steps": [
                "1. Given a Set Cover instance (U, S, k), construct a CrisisNet instance:",
                "2. Each element in U → an affected zone (node in G)",
                "3. Each set in S → a resource with coverage radius",
                "4. Budget k → resource allocation limit",
                "5. Optimal allocation covers all zones ⟺ Set Cover of size ≤ k exists",
                "6. Since Set Cover is NP-Complete, our problem is NP-Hard.",
                "7. The decision version (can we save ≥ L lives?) is in NP (verify in poly-time).",
                "8. Therefore, the problem is NP-Complete. □",
            ],
        },
        "approximation": {
            "algorithm": "Greedy Approximation (ln(n)-factor)",
            "description": (
                "Greedily assign resources to the zone that maximizes "
                "marginal lives saved per unit cost. This achieves a "
                "ln(n)-approximation ratio, matching the best known "
                "ratio for Set Cover."
            ),
            "ratio": "O(ln n)",
            "vs_optimal": "Within ln(n) factor of optimal solution",
        },
    }
