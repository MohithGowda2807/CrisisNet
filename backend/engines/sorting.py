"""
Sorting Engine — Merge Sort, Quick Sort, Heap Sort, Topological Sort.

All sorting algorithms return step-by-step state for visualization,
showing comparisons, swaps, and intermediate array states.
"""

from collections import deque
import networkx as nx


def merge_sort(arr: list[dict], key: str = "severity") -> dict:
    """
    Merge Sort for zone severity sorting.
    
    Sorts zones by a given key (e.g., severity, population, damage_level).
    Returns sorted array and per-step merge operations for visualization.
    """
    steps = []
    operations = 0
    comparisons = 0

    def _merge_sort(data, depth=0):
        nonlocal operations, comparisons
        if len(data) <= 1:
            return data

        mid = len(data) // 2
        left = _merge_sort(data[:mid], depth + 1)
        right = _merge_sort(data[mid:], depth + 1)

        # Merge
        merged = []
        i = j = 0
        while i < len(left) and j < len(right):
            comparisons += 1
            operations += 1
            if left[i].get(key, 0) <= right[j].get(key, 0):
                merged.append(left[i])
                i += 1
            else:
                merged.append(right[j])
                j += 1

        merged.extend(left[i:])
        merged.extend(right[j:])
        operations += len(left) - i + len(right) - j

        steps.append({
            "operation": "merge",
            "depth": depth,
            "left_size": len(left),
            "right_size": len(right),
            "merged_size": len(merged),
        })

        return merged

    sorted_arr = _merge_sort(list(arr))

    return {
        "algorithm": "Merge Sort",
        "sorted": sorted_arr,
        "sort_key": key,
        "comparisons": comparisons,
        "operations": operations,
        "merge_steps": len(steps),
        "complexity": f"O(n log n) = O({len(arr)} × {len(arr).bit_length()}) ≈ {len(arr) * len(arr).bit_length()}",
        "description": (
            f"Sorted {len(arr)} zones by {key}. "
            f"{comparisons} comparisons, {len(steps)} merge operations."
        ),
    }


def quick_sort(arr: list[dict], key: str = "severity") -> dict:
    """
    Quick Sort with Lomuto partition scheme for zone sorting.
    Returns sorted array and per-step partition operations.
    """
    steps = []
    operations = 0
    comparisons = 0
    swaps = 0
    data = list(arr)

    def _quick_sort(lo, hi, depth=0):
        nonlocal operations, comparisons, swaps
        if lo < hi:
            # Partition
            pivot = data[hi]
            pivot_val = pivot.get(key, 0)
            i = lo - 1

            for j in range(lo, hi):
                comparisons += 1
                operations += 1
                if data[j].get(key, 0) <= pivot_val:
                    i += 1
                    data[i], data[j] = data[j], data[i]
                    swaps += 1

            data[i + 1], data[hi] = data[hi], data[i + 1]
            swaps += 1
            p = i + 1

            steps.append({
                "operation": "partition",
                "depth": depth,
                "pivot_index": p,
                "pivot_value": pivot_val,
                "range": [lo, hi],
            })

            _quick_sort(lo, p - 1, depth + 1)
            _quick_sort(p + 1, hi, depth + 1)

    _quick_sort(0, len(data) - 1)

    return {
        "algorithm": "Quick Sort",
        "sorted": data,
        "sort_key": key,
        "comparisons": comparisons,
        "swaps": swaps,
        "operations": operations,
        "partition_steps": len(steps),
        "complexity": f"O(n log n) average, O(n²) worst. n={len(arr)}",
        "description": (
            f"Sorted {len(arr)} zones by {key}. "
            f"{comparisons} comparisons, {swaps} swaps, "
            f"{len(steps)} partitions."
        ),
    }


def heap_sort(arr: list[dict], key: str = "priority") -> dict:
    """
    Heap Sort using max-heap for priority-based rescue team dispatch.
    Returns sorted array (descending priority) and heap operations.
    """
    operations = 0
    comparisons = 0
    swaps = 0
    data = list(arr)
    n = len(data)
    steps = []

    def _heapify(size, root):
        nonlocal operations, comparisons, swaps
        largest = root
        left = 2 * root + 1
        right = 2 * root + 2

        if left < size:
            comparisons += 1
            operations += 1
            if data[left].get(key, 0) > data[largest].get(key, 0):
                largest = left

        if right < size:
            comparisons += 1
            operations += 1
            if data[right].get(key, 0) > data[largest].get(key, 0):
                largest = right

        if largest != root:
            data[root], data[largest] = data[largest], data[root]
            swaps += 1
            _heapify(size, largest)

    # Build max heap
    for i in range(n // 2 - 1, -1, -1):
        _heapify(n, i)
    steps.append({"operation": "build_heap", "heap_size": n})

    # Extract elements
    for i in range(n - 1, 0, -1):
        data[0], data[i] = data[i], data[0]
        swaps += 1
        _heapify(i, 0)
        steps.append({"operation": "extract_max", "heap_size": i})

    return {
        "algorithm": "Heap Sort",
        "sorted": data,
        "sort_key": key,
        "comparisons": comparisons,
        "swaps": swaps,
        "operations": operations,
        "heap_steps": len(steps),
        "complexity": f"O(n log n) = O({n} × {n.bit_length()}) ≈ {n * n.bit_length()}",
        "description": (
            f"Sorted {n} items by {key} using heap sort. "
            f"{comparisons} comparisons, {swaps} swaps."
        ),
    }


def topological_sort(dependencies: list[tuple[str, str]]) -> dict:
    """
    Topological Sort for relief operation dependency ordering.
    
    Given a list of (prerequisite, operation) pairs, find a valid
    execution order for relief operations.
    """
    G = nx.DiGraph()
    for prereq, op in dependencies:
        G.add_edge(prereq, op)

    operations = 0
    in_degree = {node: 0 for node in G.nodes()}
    for node in G.nodes():
        for neighbor in G.successors(node):
            in_degree[neighbor] = in_degree.get(neighbor, 0) + 1
            operations += 1

    # Kahn's algorithm
    queue = deque([n for n, d in in_degree.items() if d == 0])
    order = []
    steps = []

    while queue:
        node = queue.popleft()
        order.append(node)
        operations += 1

        for neighbor in G.successors(node):
            in_degree[neighbor] -= 1
            operations += 1
            if in_degree[neighbor] == 0:
                queue.append(neighbor)

        steps.append({
            "processed": node,
            "order_so_far": list(order),
            "queue": list(queue),
        })

    has_cycle = len(order) != len(G.nodes())

    return {
        "algorithm": "Topological Sort (Kahn's)",
        "order": order,
        "steps": steps,
        "operations": operations,
        "has_cycle": has_cycle,
        "node_count": len(G.nodes()),
        "edge_count": len(G.edges()),
        "complexity": f"O(V+E) = O({len(G.nodes())}+{len(G.edges())})",
        "description": (
            f"{'Valid' if not has_cycle else 'INVALID (cycle detected)'} "
            f"execution order for {len(order)} relief operations. "
            f"{operations} operations."
        ),
    }


# Default relief operation dependencies for demo
DEFAULT_RELIEF_DEPENDENCIES = [
    ("assess_damage", "clear_roads"),
    ("assess_damage", "identify_shelters"),
    ("clear_roads", "deploy_trucks"),
    ("identify_shelters", "setup_shelters"),
    ("deploy_trucks", "distribute_food"),
    ("deploy_trucks", "distribute_medicine"),
    ("setup_shelters", "evacuate_population"),
    ("evacuate_population", "distribute_food"),
    ("distribute_medicine", "setup_field_hospital"),
    ("setup_field_hospital", "treat_injured"),
    ("clear_roads", "restore_power"),
    ("restore_power", "setup_communication"),
    ("setup_communication", "coordinate_rescue"),
    ("coordinate_rescue", "deploy_rescue_teams"),
]
