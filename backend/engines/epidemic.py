"""
Epidemic Engine — BFS/DFS spread simulation, greedy vaccination, Boyer-Moore matching.

All algorithms return step-by-step state snapshots so the frontend
can animate each step of execution.
"""

import random
from collections import deque
from typing import Generator
import networkx as nx


def bfs_spread(
    G: nx.Graph,
    initial_infected: list[int],
    infection_prob: float = 0.3,
    recovery_rate: float = 0.1,
    max_steps: int = 50,
) -> Generator[dict, None, None]:
    """
    BFS-based epidemic spread simulation.
    
    Infection spreads level-by-level from initially infected nodes.
    Each step, infected nodes attempt to infect their neighbors with
    the given probability. Infected nodes recover at the recovery rate.
    
    Yields per-step snapshots for animation.
    """
    states = {n: "healthy" for n in G.nodes()}
    for n in initial_infected:
        states[n] = "infected"

    infected_queue = deque(initial_infected)
    step = 0
    operations = 0
    history = []

    while step < max_steps and any(s == "infected" for s in states.values()):
        newly_infected = []
        newly_recovered = []
        next_queue = deque()

        # Process current wave (BFS level)
        level_size = len(infected_queue)
        processed_this_level = set()

        for _ in range(level_size):
            if not infected_queue:
                break
            node = infected_queue.popleft()
            if node in processed_this_level:
                continue
            processed_this_level.add(node)
            operations += 1

            if states[node] != "infected":
                continue

            # Try to infect neighbors
            for neighbor in G.neighbors(node):
                operations += 1
                if states[neighbor] == "healthy":
                    if random.random() < infection_prob:
                        states[neighbor] = "infected"
                        newly_infected.append(neighbor)
                        next_queue.append(neighbor)

            # Check for recovery
            if random.random() < recovery_rate:
                states[node] = "recovered"
                newly_recovered.append(node)
            else:
                next_queue.append(node)

        infected_queue = next_queue
        step += 1

        stats = _compute_stats(states)
        log_entry = (
            f"Step {step}: BFS wave — {len(newly_infected)} new infections, "
            f"{len(newly_recovered)} recoveries | "
            f"Infected: {stats['infected']}, Recovered: {stats['recovered']}"
        )
        history.append(log_entry)

        yield {
            "step": step,
            "phase": "epidemic_spread",
            "algorithm": "BFS Spread",
            "description": log_entry,
            "node_states": dict(states),
            "newly_infected": newly_infected,
            "newly_recovered": newly_recovered,
            "stats": {**stats, "operations": operations},
            "log": list(history),
        }

    # Final state
    yield {
        "step": step,
        "phase": "epidemic_complete",
        "algorithm": "BFS Spread",
        "description": f"Epidemic simulation complete after {step} steps.",
        "node_states": dict(states),
        "newly_infected": [],
        "newly_recovered": [],
        "stats": {**_compute_stats(states), "operations": operations, "total_steps": step},
        "log": history,
        "is_complete": True,
    }


def dfs_spread(
    G: nx.Graph,
    initial_infected: list[int],
    infection_prob: float = 0.3,
    recovery_rate: float = 0.1,
    max_steps: int = 50,
) -> Generator[dict, None, None]:
    """
    DFS-based epidemic spread simulation.
    
    Unlike BFS, DFS follows deep chains of infection, modeling how
    diseases can spread through tight-knit community structures before
    reaching broader populations.
    
    Yields per-step snapshots for animation.
    """
    states = {n: "healthy" for n in G.nodes()}
    for n in initial_infected:
        states[n] = "infected"

    infected_stack = list(initial_infected)
    step = 0
    operations = 0
    history = []

    while step < max_steps and any(s == "infected" for s in states.values()):
        newly_infected = []
        newly_recovered = []
        next_stack = []

        # Process nodes via DFS (stack-based)
        visited_this_step = set()
        nodes_to_process = min(len(infected_stack), max(5, len(infected_stack) // 3))

        for _ in range(nodes_to_process):
            if not infected_stack:
                break
            node = infected_stack.pop()
            if node in visited_this_step:
                continue
            visited_this_step.add(node)
            operations += 1

            if states[node] != "infected":
                continue

            # DFS: push neighbors onto stack (deeper exploration first)
            neighbors = list(G.neighbors(node))
            random.shuffle(neighbors)

            for neighbor in neighbors:
                operations += 1
                if states[neighbor] == "healthy":
                    if random.random() < infection_prob:
                        states[neighbor] = "infected"
                        newly_infected.append(neighbor)
                        infected_stack.append(neighbor)  # Push for deep exploration

            # Recovery check
            if random.random() < recovery_rate:
                states[node] = "recovered"
                newly_recovered.append(node)
            else:
                next_stack.append(node)

        infected_stack = next_stack + infected_stack
        step += 1

        stats = _compute_stats(states)
        log_entry = (
            f"Step {step}: DFS chain — {len(newly_infected)} new infections, "
            f"{len(newly_recovered)} recoveries | "
            f"Infected: {stats['infected']}, Recovered: {stats['recovered']}"
        )
        history.append(log_entry)

        yield {
            "step": step,
            "phase": "epidemic_spread",
            "algorithm": "DFS Spread",
            "description": log_entry,
            "node_states": dict(states),
            "newly_infected": newly_infected,
            "newly_recovered": newly_recovered,
            "stats": {**stats, "operations": operations},
            "log": list(history),
        }

    yield {
        "step": step,
        "phase": "epidemic_complete",
        "algorithm": "DFS Spread",
        "description": f"Epidemic simulation complete after {step} steps.",
        "node_states": dict(states),
        "newly_infected": [],
        "newly_recovered": [],
        "stats": {**_compute_stats(states), "operations": operations, "total_steps": step},
        "log": history,
        "is_complete": True,
    }


def greedy_vaccination(
    G: nx.Graph,
    states: dict[int, str],
    budget: int,
) -> dict:
    """
    Greedy vaccination strategy: vaccinate nodes with highest degree
    centrality first (most connections = highest impact).
    
    Returns the vaccination result with selected nodes and impact metrics.
    """
    operations = 0

    # Compute degree centrality for healthy nodes
    healthy_nodes = [n for n, s in states.items() if s == "healthy"]
    if not healthy_nodes:
        return {
            "vaccinated": [],
            "operations": 0,
            "strategy": "greedy_degree_centrality",
            "description": "No healthy nodes available for vaccination.",
        }

    # Sort by degree (greedy choice: highest degree first)
    node_degrees = []
    for node in healthy_nodes:
        deg = G.degree(node)
        node_degrees.append((node, deg))
        operations += 1

    node_degrees.sort(key=lambda x: -x[1])
    operations += len(node_degrees)  # sorting cost

    # Select top-k nodes
    vaccinated = []
    for node, degree in node_degrees[:budget]:
        states[node] = "vaccinated"
        vaccinated.append({"node": node, "degree": degree})
        operations += 1

    # Compute impact: how many infected neighbors are now blocked
    blocked_infections = 0
    for v in vaccinated:
        for neighbor in G.neighbors(v["node"]):
            if states.get(neighbor) == "infected":
                blocked_infections += 1
            operations += 1

    return {
        "vaccinated": vaccinated,
        "total_vaccinated": len(vaccinated),
        "blocked_infections": blocked_infections,
        "operations": operations,
        "strategy": "greedy_degree_centrality",
        "description": (
            f"Vaccinated {len(vaccinated)} highest-degree nodes. "
            f"Estimated {blocked_infections} infection pathways blocked."
        ),
    }


def boyer_moore_search(text: str, pattern: str) -> dict:
    """
    Boyer-Moore string matching algorithm.
    
    Used to match disease symptom reports against known outbreak
    signature patterns. Returns match positions and algorithm metrics.
    """
    n, m = len(text), len(pattern)
    if m == 0 or m > n:
        return {
            "matches": [],
            "comparisons": 0,
            "text_length": n,
            "pattern_length": m,
            "algorithm": "Boyer-Moore",
        }

    # Build bad character table
    bad_char = {}
    for i in range(m):
        bad_char[pattern[i]] = i

    matches = []
    comparisons = 0
    shifts = 0
    i = 0  # index in text

    while i <= n - m:
        j = m - 1  # start from end of pattern

        while j >= 0 and pattern[j] == text[i + j]:
            comparisons += 1
            j -= 1

        if j < 0:
            # Match found
            matches.append(i)
            i += (m - bad_char.get(text[i + m], -1)) if i + m < n else 1
            shifts += 1
        else:
            comparisons += 1
            # Shift based on bad character rule
            shift = max(1, j - bad_char.get(text[i + j], -1))
            i += shift
            shifts += 1

    return {
        "matches": matches,
        "match_count": len(matches),
        "comparisons": comparisons,
        "shifts": shifts,
        "text_length": n,
        "pattern_length": m,
        "algorithm": "Boyer-Moore",
        "description": (
            f"Found {len(matches)} matches of '{pattern}' in text. "
            f"{comparisons} comparisons, {shifts} shifts performed."
        ),
    }


# Known outbreak signatures for pattern matching demo
OUTBREAK_SIGNATURES = [
    {"name": "COVID-19", "pattern": "fever-cough-fatigue-loss_of_taste"},
    {"name": "Dengue", "pattern": "fever-headache-rash-joint_pain"},
    {"name": "Malaria", "pattern": "fever-chills-sweating-headache"},
    {"name": "Cholera", "pattern": "diarrhea-vomiting-dehydration"},
    {"name": "Typhoid", "pattern": "fever-abdominal_pain-weakness-rash"},
    {"name": "H1N1 Flu", "pattern": "fever-cough-sore_throat-body_ache"},
]


def match_outbreak_signatures(symptom_report: str) -> dict:
    """
    Match a symptom report string against known outbreak signature
    database using Boyer-Moore on each pattern.
    """
    results = []
    total_comparisons = 0

    for signature in OUTBREAK_SIGNATURES:
        result = boyer_moore_search(symptom_report, signature["pattern"])
        total_comparisons += result["comparisons"]
        if result["match_count"] > 0:
            results.append({
                "disease": signature["name"],
                "pattern": signature["pattern"],
                "match_positions": result["matches"],
                "comparisons": result["comparisons"],
            })

    return {
        "matches": results,
        "total_signatures_checked": len(OUTBREAK_SIGNATURES),
        "total_comparisons": total_comparisons,
        "algorithm": "Boyer-Moore Pattern Matching",
        "description": (
            f"Checked {len(OUTBREAK_SIGNATURES)} outbreak signatures. "
            f"Found {len(results)} matches. Total comparisons: {total_comparisons}."
        ),
    }


def _compute_stats(states: dict) -> dict:
    """Compute epidemic statistics from node states."""
    counts = {"healthy": 0, "infected": 0, "recovered": 0, "vaccinated": 0}
    for s in states.values():
        counts[s] = counts.get(s, 0) + 1
    total = sum(counts.values())
    return {
        **counts,
        "total": total,
        "infection_rate": round(counts["infected"] / max(total, 1) * 100, 1),
        "recovery_rate": round(counts["recovered"] / max(total, 1) * 100, 1),
    }
