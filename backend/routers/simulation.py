"""
Simulation Router — REST + WebSocket endpoints for running crisis simulations.
"""

import json
import random
import asyncio
import time
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, HTTPException
from models.schemas import SimulationConfig, CrisisMode, SpreadAlgorithm, RoutingAlgorithm
from services.graph_service import load_city_graph, graph_to_response, apply_disaster_damage
from engines.epidemic import bfs_spread, dfs_spread, greedy_vaccination, match_outbreak_signatures
from engines.logistics import (
    dijkstra_shortest_path, prims_mst, floyd_warshall,
    knapsack_01, DEFAULT_SUPPLIES,
)
from engines.nphard import branch_and_bound_tsp, backtracking_shelter_placement, np_completeness_demo
from engines.sorting import topological_sort, DEFAULT_RELIEF_DEPENDENCIES
from engines.compression import huffman_encode, SAMPLE_BROADCASTS

router = APIRouter()

# Max frames to return — prevents enormous JSON responses
MAX_FRAMES = 100
# Sample every Nth Dijkstra frame to keep frame count manageable
DIJKSTRA_SAMPLE = 5
# Sample every Nth Prim's frame
PRIMS_SAMPLE = 4


def _sample_generator(gen, sample_every: int = 1, always_last: bool = True):
    """Yield every Nth frame from a generator, always yielding the last."""
    frames = []
    for i, frame in enumerate(gen):
        if i % sample_every == 0 or frame.get("is_complete"):
            frames.append(frame)
        if frame.get("is_complete"):
            break
    return frames


@router.post("/run")
async def run_simulation(config: SimulationConfig):
    """
    Run a complete simulation and return all frames.
    Frames are capped at MAX_FRAMES for performance.
    """
    try:
        G = load_city_graph(config.city, config.radius)
        frames = []
        nodes = list(G.nodes())

        if len(nodes) < 3:
            raise HTTPException(status_code=500, detail="Graph too small. Try a different city or radius.")

        # ── Phase 1: Epidemic Spread ────────────────────────────────────
        if config.mode in (CrisisMode.EPIDEMIC, CrisisMode.DUAL):
            initial = random.sample(nodes, min(config.initial_infected, len(nodes)))

            if config.spread_algorithm == SpreadAlgorithm.BFS:
                spread_gen = bfs_spread(G, initial, config.infection_prob, config.recovery_rate)
            else:
                spread_gen = dfs_spread(G, initial, config.infection_prob, config.recovery_rate)

            # Sample epidemic frames (every 2nd step to reduce volume)
            for i, frame in enumerate(spread_gen):
                if i % 2 == 0 or frame.get("is_complete"):
                    frames.append(frame)
                if frame.get("is_complete"):
                    break
                if len(frames) >= 30:  # cap epidemic phase at 30 frames
                    break

            # Vaccination
            last_states = frames[-1].get("node_states", {}) if frames else {}
            vacc_result = greedy_vaccination(G, dict(last_states), config.vaccination_budget)
            frames.append({
                "step": len(frames) + 1,
                "phase": "vaccination",
                "algorithm": "Greedy Vaccination",
                "description": vacc_result["description"],
                "node_states": last_states,
                "data": vacc_result,
            })

        # ── Phase 2: Disaster Damage + Logistics ───────────────────────
        if config.mode in (CrisisMode.DISASTER, CrisisMode.DUAL):
            G_damaged, damaged_edges = apply_disaster_damage(
                G, config.damage_fraction, config.disaster_severity
            )

            frames.append({
                "step": len(frames) + 1,
                "phase": "disaster_damage",
                "algorithm": "Disaster Simulation",
                "description": f"Disaster struck! {len(damaged_edges)} roads damaged or destroyed.",
                "damaged_edges": [(u, v) for u, v in damaged_edges],
            })

            # Dijkstra routing — sample every DIJKSTRA_SAMPLE-th frame
            depots = random.sample(nodes, min(config.num_depots, len(nodes)))
            non_depots = [n for n in nodes if n not in depots]
            affected = random.sample(non_depots, min(5, len(non_depots)))

            for depot in depots[:1]:  # only 1 depot to limit frame count
                dijkstra_frames = _sample_generator(
                    dijkstra_shortest_path(G_damaged, depot, affected),
                    sample_every=DIJKSTRA_SAMPLE,
                )
                frames.extend(dijkstra_frames[:15])

            # Prim's MST — sample every PRIMS_SAMPLE-th frame
            prim_frames = _sample_generator(
                prims_mst(G_damaged),
                sample_every=PRIMS_SAMPLE,
            )
            frames.extend(prim_frames[:15])

            # Floyd-Warshall (on small subgraph)
            fw_result = floyd_warshall(G_damaged, max_nodes=min(40, len(nodes)))
            frames.append({
                "step": len(frames) + 1,
                "phase": "all_pairs_routing",
                "algorithm": "Floyd-Warshall",
                "description": fw_result["description"],
                "data": fw_result,
            })

            # 0/1 Knapsack
            knapsack_result = knapsack_01(DEFAULT_SUPPLIES, config.truck_capacity)
            frames.append({
                "step": len(frames) + 1,
                "phase": "supply_loading",
                "algorithm": "0/1 Knapsack",
                "description": knapsack_result["description"],
                "data": knapsack_result,
            })

            # Topological Sort for relief operations
            topo_result = topological_sort(DEFAULT_RELIEF_DEPENDENCIES)
            frames.append({
                "step": len(frames) + 1,
                "phase": "operation_ordering",
                "algorithm": "Topological Sort",
                "description": topo_result["description"],
                "data": topo_result,
            })

            # Branch & Bound TSP (with timeout — safe)
            if len(affected) >= 2:
                tsp_targets = affected[:min(5, len(affected))]
                try:
                    for frame in branch_and_bound_tsp(G_damaged, depots[0], tsp_targets, max_nodes=5, timeout=3.0):
                        frames.append(frame)
                        if frame.get("is_complete"):
                            break
                except Exception:
                    pass  # TSP failed — skip gracefully

            # Backtracking shelter placement (with timeout — safe)
            try:
                for frame in backtracking_shelter_placement(G, config.num_shelters, min_distance=300, timeout=2.0):
                    frames.append(frame)
                    if frame.get("is_complete"):
                        break
            except Exception:
                pass

            # Huffman encoding
            broadcast = SAMPLE_BROADCASTS[0]
            huffman_result = huffman_encode(broadcast["message"])
            frames.append({
                "step": len(frames) + 1,
                "phase": "emergency_broadcast",
                "algorithm": "Huffman Coding",
                "description": huffman_result["description"],
                "data": huffman_result,
            })

        # ── Phase 3: Boyer-Moore Pattern Matching ──────────────────────
        symptom_report = (
            "Patient reports: fever-cough-fatigue-loss_of_taste followed by "
            "fever-headache-rash-joint_pain in neighboring district. "
            "Earlier cases showed fever-chills-sweating-headache patterns."
        )
        pattern_result = match_outbreak_signatures(symptom_report)
        frames.append({
            "step": len(frames) + 1,
            "phase": "pattern_matching",
            "algorithm": "Boyer-Moore",
            "description": pattern_result["description"],
            "data": pattern_result,
        })

        # ── NP-Completeness Demo ────────────────────────────────────────
        np_result = np_completeness_demo()
        frames.append({
            "step": len(frames) + 1,
            "phase": "np_completeness",
            "algorithm": "NP-Completeness Proof",
            "description": "Formal proof that optimal resource allocation is NP-Hard.",
            "data": np_result,
        })

        # Re-number steps cleanly
        for i, f in enumerate(frames):
            f["step"] = i + 1

        graph_response = graph_to_response(G, config.city)

        return {
            "status": "complete",
            "total_frames": len(frames),
            "graph": graph_response.model_dump(),
            "frames": frames,
        }

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.websocket("/ws")
async def simulation_websocket(websocket: WebSocket):
    """
    WebSocket endpoint for streaming simulation frames in real-time.
    Client sends a config JSON, server streams frames as they're computed.
    """
    await websocket.accept()

    try:
        data = await websocket.receive_text()
        config_dict = json.loads(data)
        config = SimulationConfig(**config_dict)

        G = load_city_graph(config.city, config.radius)
        graph_response = graph_to_response(G, config.city)
        nodes = list(G.nodes())

        # Send initial graph data
        await websocket.send_json({
            "type": "init",
            "graph": graph_response.model_dump(),
            "config": config.model_dump(),
        })

        frame_delay = max(0.05, 0.25 / config.speed)

        # Stream epidemic frames
        if config.mode in (CrisisMode.EPIDEMIC, CrisisMode.DUAL):
            initial = random.sample(nodes, min(config.initial_infected, len(nodes)))
            spread_fn = bfs_spread if config.spread_algorithm == SpreadAlgorithm.BFS else dfs_spread

            frame_count = 0
            for frame in spread_fn(G, initial, config.infection_prob, config.recovery_rate):
                if frame_count % 2 == 0 or frame.get("is_complete"):
                    await websocket.send_json({"type": "frame", "data": frame})
                    await asyncio.sleep(frame_delay)
                frame_count += 1
                if frame.get("is_complete") or frame_count > 60:
                    break

            last_states = frame.get("node_states", {})
            vacc = greedy_vaccination(G, dict(last_states), config.vaccination_budget)
            await websocket.send_json({"type": "frame", "data": {
                "phase": "vaccination", "algorithm": "Greedy Vaccination",
                "description": vacc["description"], "node_states": last_states, "data": vacc,
            }})
            await asyncio.sleep(frame_delay)

        # Stream disaster frames
        if config.mode in (CrisisMode.DISASTER, CrisisMode.DUAL):
            G_damaged, damaged = apply_disaster_damage(G, config.damage_fraction, config.disaster_severity)

            await websocket.send_json({"type": "frame", "data": {
                "phase": "disaster_damage",
                "algorithm": "Disaster Simulation",
                "description": f"{len(damaged)} roads damaged by disaster.",
                "damaged_edges": [(u, v) for u, v in damaged],
            }})
            await asyncio.sleep(frame_delay)

            # Dijkstra
            depot = random.choice(nodes)
            non_depots = [n for n in nodes if n != depot]
            targets = random.sample(non_depots, min(4, len(non_depots)))
            step_count = 0
            for frame in dijkstra_shortest_path(G_damaged, depot, targets):
                step_count += 1
                if step_count % DIJKSTRA_SAMPLE == 0 or frame.get("is_complete"):
                    await websocket.send_json({"type": "frame", "data": frame})
                    await asyncio.sleep(frame_delay * 0.5)
                if frame.get("is_complete"):
                    break

            # Prim's MST
            step_count = 0
            for frame in prims_mst(G_damaged):
                step_count += 1
                if step_count % PRIMS_SAMPLE == 0 or frame.get("is_complete"):
                    await websocket.send_json({"type": "frame", "data": frame})
                    await asyncio.sleep(frame_delay * 0.3)
                if frame.get("is_complete"):
                    break

            # Knapsack
            knapsack_result = knapsack_01(DEFAULT_SUPPLIES, config.truck_capacity)
            await websocket.send_json({"type": "frame", "data": {
                "phase": "supply_loading", "algorithm": "0/1 Knapsack",
                "description": knapsack_result["description"], "data": knapsack_result,
            }})
            await asyncio.sleep(frame_delay)

            # Huffman
            huffman_result = huffman_encode(SAMPLE_BROADCASTS[0]["message"])
            await websocket.send_json({"type": "frame", "data": {
                "phase": "emergency_broadcast", "algorithm": "Huffman Coding",
                "description": huffman_result["description"], "data": huffman_result,
            }})

        await websocket.send_json({"type": "complete"})

    except WebSocketDisconnect:
        pass
    except Exception as e:
        try:
            await websocket.send_json({"type": "error", "message": str(e)})
        except Exception:
            pass
