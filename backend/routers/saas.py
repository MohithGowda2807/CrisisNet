from fastapi import APIRouter, Depends, HTTPException, status, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session
from typing import List, Optional
from pydantic import BaseModel
import json
import asyncio
from datetime import datetime

from models.database import get_db, User, HelpRequest, RequestStatus, UserRole
from routers.auth import get_current_user
from services.email_service import send_sos_confirmation, send_dispatch_notification
from services.graph_service import load_city_graph, apply_disaster_damage
from engines.logistics import dijkstra_shortest_path
import math

# ── Multi-Depot Resource Teams (Bangalore) ──────────────────────────────────
NDRF_DEPOTS = [
    {"name": "Central Command", "lat": 12.9716, "lng": 77.5946},
    {"name": "North Unit (Yeshwanthpur)", "lat": 13.0285, "lng": 77.5409},
    {"name": "South Unit (Jayanagar)", "lat": 12.9141, "lng": 77.5841},
    {"name": "East Unit (Whitefield)", "lat": 12.9904, "lng": 77.7126},
    {"name": "West Unit (Vijayanagar)", "lat": 12.9781, "lng": 77.5376},
    {"name": "Koramangala Outpost", "lat": 12.9250, "lng": 77.6256},
    {"name": "Hebbal Base", "lat": 13.0483, "lng": 77.6205},
    {"name": "Banashankari Unit", "lat": 12.9259, "lng": 77.5469},
    {"name": "Electronic City Rapid Response", "lat": 12.8452, "lng": 77.6602},
    {"name": "Yelahanka Base", "lat": 13.1007, "lng": 77.5963},
]

def haversine(lat1, lon1, lat2, lon2):
    R = 6371  # Radius of earth in km
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = math.sin(dlat/2)**2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon/2)**2
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1-a))
    return R * c

router = APIRouter(prefix="/saas", tags=["saas"])


# ── WebSocket SOS Broadcast Manager ──────────────────────────────────────────
class SOSBroadcastManager:
    """Manages WebSocket connections for real-time SOS alerts to govt users."""

    def __init__(self):
        # Set of active govt WebSocket connections
        self._connections: set[WebSocket] = set()

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self._connections.add(websocket)

    def disconnect(self, websocket: WebSocket):
        self._connections.discard(websocket)

    async def broadcast_sos(self, payload: dict):
        """Send SOS alert to ALL connected govt clients instantly."""
        dead = set()
        for ws in self._connections:
            try:
                await ws.send_json(payload)
            except Exception:
                dead.add(ws)
        # Prune dead connections
        for ws in dead:
            self._connections.discard(ws)

    @property
    def active_count(self) -> int:
        return len(self._connections)


# Single shared instance
sos_manager = SOSBroadcastManager()


# ── Schemas ───────────────────────────────────────────────────────────────────

class HelpRequestCreate(BaseModel):
    lat: float
    lng: float
    address: str
    description: Optional[str] = None


class CitizenInfo(BaseModel):
    name: str
    email: str
    phone: Optional[str] = None
    
    class Config:
        from_attributes = True


class HelpRequestResponse(BaseModel):
    id: int
    user_id: int
    lat: float
    lng: float
    address: str
    status: RequestStatus
    severity: Optional[str] = None
    description: Optional[str] = None
    dispatch_route: Optional[str] = None
    created_at: Optional[datetime] = None
    user: Optional[CitizenInfo] = None

    class Config:
        from_attributes = True


class DispatchPayload(BaseModel):
    request_id: int
    # Depot coordinates are now optional, as the backend calculates the nearest
    depot_lat: Optional[float] = None
    depot_lng: Optional[float] = None


# ── WebSocket: Govt real-time SOS stream ─────────────────────────────────────

@router.websocket("/ws/sos-alerts")
async def sos_alert_stream(websocket: WebSocket):
    """
    Govt-side WebSocket. When a citizen POSTs /sos, all connected
    govt clients receive the full SOS payload in real-time.
    """
    await sos_manager.connect(websocket)
    try:
        # Keep alive — govt clients just listen
        await websocket.send_json({
            "type": "connected",
            "message": "🔴 LIVE — SOS Alert Stream Active",
            "active_listeners": sos_manager.active_count,
        })
        while True:
            # We only need to receive pings to keep connection alive
            try:
                await asyncio.wait_for(websocket.receive_text(), timeout=30)
            except asyncio.TimeoutError:
                # Send keep-alive ping
                await websocket.send_json({"type": "ping"})
    except WebSocketDisconnect:
        sos_manager.disconnect(websocket)
    except Exception:
        sos_manager.disconnect(websocket)


# ── REST Routes ───────────────────────────────────────────────────────────────

@router.post("/sos", response_model=HelpRequestResponse)
async def create_sos_request(
    request: HelpRequestCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Citizens submit an SOS — instantly broadcast to ALL govt users via WebSocket."""
    new_request = HelpRequest(
        user_id=current_user.id,
        lat=request.lat,
        lng=request.lng,
        address=request.address,
        description=request.description,
        status=RequestStatus.PENDING,
    )
    db.add(new_request)
    db.commit()
    db.refresh(new_request)

    # ── Broadcast to ALL connected govt WebSocket clients immediately ──────
    alert_payload = {
        "type": "new_sos",
        "sos_id": new_request.id,
        "citizen": {
            "name": current_user.name,
            "email": current_user.email,
            "phone": current_user.phone or "Not provided",
        },
        "location": {
            "address": request.address,
            "lat": request.lat,
            "lng": request.lng,
        },
        "description": request.description or "No description provided.",
        "severity": "HIGH",
        "submitted_at": datetime.utcnow().isoformat() + "Z",
        "status": "PENDING",
    }
    await sos_manager.broadcast_sos(alert_payload)

    # ── Send email confirmation to citizen ────────────────────────────────
    try:
        send_sos_confirmation(current_user.email, current_user.name)
    except Exception:
        pass  # Email failure should not block SOS submission

    return new_request


@router.get("/my-requests", response_model=List[HelpRequestResponse])
def get_my_requests(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Citizens view their own requests."""
    requests = db.query(HelpRequest).filter(HelpRequest.user_id == current_user.id).all()
    return requests


@router.get("/all-requests", response_model=List[HelpRequestResponse])
def get_all_requests(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Govt/NDRF views all requests."""
    if current_user.role != UserRole.GOVT:
        raise HTTPException(status_code=403, detail="Not authorized. Govt access only.")
    requests = db.query(HelpRequest).all()
    return requests


@router.post("/dispatch", response_model=HelpRequestResponse)
async def dispatch_rescue(
    payload: DispatchPayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Govt/NDRF dispatches a rescue team using Dijkstra's Algorithm."""
    if current_user.role != UserRole.GOVT:
        raise HTTPException(status_code=403, detail="Not authorized. Govt access only.")

    sos_request = db.query(HelpRequest).filter(HelpRequest.id == payload.request_id).first()
    if not sos_request:
        raise HTTPException(status_code=404, detail="Request not found")

    if sos_request.status != RequestStatus.PENDING:
        raise HTTPException(status_code=400, detail="Request is already dispatched or resolved")

    # ── 1. Haversine Nearest-Neighbor Allocation ────────────────────────
    print(f"\n[Algorithm] SOS at ({sos_request.lat:.4f}, {sos_request.lng:.4f})")
    print(f"[Algorithm] Running Haversine allocation across {len(NDRF_DEPOTS)} NDRF bases...")

    await sos_manager.broadcast_sos({
        "type": "algo_log", "sos_id": payload.request_id,
        "msg": f"🚨 SOS received at ({sos_request.lat:.4f}, {sos_request.lng:.4f})"
    })
    await sos_manager.broadcast_sos({
        "type": "algo_log", "sos_id": payload.request_id,
        "msg": f"🔍 Computing Haversine distance to all {len(NDRF_DEPOTS)} NDRF bases..."
    })

    closest_depot = None
    min_dist = float('inf')
    distances_to_log = []

    for depot in NDRF_DEPOTS:
        d = haversine(sos_request.lat, sos_request.lng, depot["lat"], depot["lng"])
        distances_to_log.append((depot["name"], d))
        if d < min_dist:
            min_dist = d
            closest_depot = depot

    # Log all distances
    for name, d in sorted(distances_to_log, key=lambda x: x[1]):
        marker = " <- NEAREST" if name == closest_depot["name"] else ""
        print(f"[Haversine]   {name}: {d:.2f} km{marker}")
        await sos_manager.broadcast_sos({
            "type": "algo_log", "sos_id": payload.request_id,
            "msg": f"   📏 {name}: {d:.2f} km" + (" ← NEAREST ✅" if marker else "")
        })

    depot_lat = closest_depot["lat"]
    depot_lng = closest_depot["lng"]
    depot_name = closest_depot["name"]

    print(f"[Algorithm] Allocated: {depot_name} ({min_dist:.2f} km away)")
    await sos_manager.broadcast_sos({
        "type": "algo_log", "sos_id": payload.request_id,
        "msg": f"✅ Team Allocated: {depot_name} — {min_dist:.2f} km from SOS"
    })

    # ── 2. Fast Synthetic Graph Dijkstra ───────────────────────────────
    await sos_manager.broadcast_sos({
        "type": "algo_log", "sos_id": payload.request_id,
        "msg": "🗺️ Building weighted graph (depots + SOS as nodes)..."
    })

    import heapq as hq

    # Create node list: all depots + sos point as a graph
    nodes = [(d["lat"], d["lng"], d["name"]) for d in NDRF_DEPOTS]
    sos_idx = len(nodes)
    nodes.append((sos_request.lat, sos_request.lng, "SOS_TARGET"))
    depot_idx = next(i for i, d in enumerate(NDRF_DEPOTS) if d["name"] == depot_name)

    n = len(nodes)
    # Build adjacency (fully-connected weighted graph using Haversine distances)
    graph = {i: [] for i in range(n)}
    for i in range(n):
        for j in range(n):
            if i != j:
                w = haversine(nodes[i][0], nodes[i][1], nodes[j][0], nodes[j][1])
                graph[i].append((w, j))

    await sos_manager.broadcast_sos({
        "type": "algo_log", "sos_id": payload.request_id,
        "msg": f"🚀 Running Dijkstra's algorithm — {n} nodes, {n*(n-1)} edges..."
    })

    # Dijkstra on synthetic graph
    dist_map = {i: float('inf') for i in range(n)}
    prev_map = {i: None for i in range(n)}
    dist_map[depot_idx] = 0
    visited_d = set()
    pq = [(0, depot_idx)]
    step_count = 0

    while pq:
        cost, u = hq.heappop(pq)
        if u in visited_d:
            continue
        visited_d.add(u)
        step_count += 1

        node_name = nodes[u][2]
        print(f"[Dijkstra] Step {step_count}: Visit '{node_name}' cost={cost:.3f} km")
        await sos_manager.broadcast_sos({
            "type": "algo_log", "sos_id": payload.request_id,
            "msg": f"   ⚙️ Step {step_count}: Exploring '{node_name}' (cost: {cost:.2f} km)"
        })

        if u == sos_idx:
            break

        for w, v in graph[u]:
            new_cost = cost + w
            if new_cost < dist_map[v]:
                dist_map[v] = new_cost
                prev_map[v] = u
                hq.heappush(pq, (new_cost, v))

    # Reconstruct path
    path_indices = []
    cur = sos_idx
    while cur is not None:
        path_indices.append(cur)
        cur = prev_map[cur]
    path_indices.reverse()

    route_coords = [[nodes[i][0], nodes[i][1]] for i in path_indices]
    total_dist = dist_map[sos_idx]

    print(f"[Algorithm] Route found: {len(route_coords)} waypoints, {total_dist:.2f} km total")
    await sos_manager.broadcast_sos({
        "type": "algo_log", "sos_id": payload.request_id,
        "msg": f"🏁 Optimal route found! {len(route_coords)} waypoints — Total: {total_dist:.2f} km"
    })

    sos_request.status = RequestStatus.DISPATCHED

    db.commit()
    db.refresh(sos_request)

    # ── Notify citizen by email ───────────────────────────────────────────
    try:
        send_dispatch_notification(
            sos_request.user.email, sos_request.user.name, eta_minutes=12
        )
    except Exception:
        pass

    # ── Broadcast dispatch update to govt WebSocket clients ───────────────
    await sos_manager.broadcast_sos({
        "type": "sos_dispatched",
        "sos_id": sos_request.id,
        "dispatched_by": current_user.name,
    })

    return sos_request


@router.post("/in-progress/{request_id}")
async def mark_in_progress(
    request_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Govt/NDRF marks a dispatched rescue as actively in progress."""
    if current_user.role != UserRole.GOVT:
        raise HTTPException(status_code=403, detail="Not authorized")

    sos_request = db.query(HelpRequest).filter(HelpRequest.id == request_id).first()
    if not sos_request:
        raise HTTPException(status_code=404, detail="Request not found")

    sos_request.status = RequestStatus.IN_PROGRESS
    db.commit()

    await sos_manager.broadcast_sos({
        "type": "sos_in_progress",
        "sos_id": request_id,
        "updated_by": current_user.name,
    })

    return {"message": "Request marked as in progress"}


@router.post("/resolve/{request_id}")
async def resolve_request(
    request_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role != UserRole.GOVT:
        raise HTTPException(status_code=403, detail="Not authorized")

    sos_request = db.query(HelpRequest).filter(HelpRequest.id == request_id).first()
    if not sos_request:
        raise HTTPException(status_code=404, detail="Request not found")

    sos_request.status = RequestStatus.RESOLVED
    db.commit()

    await sos_manager.broadcast_sos({
        "type": "sos_resolved",
        "sos_id": request_id,
        "resolved_by": current_user.name,
    })

    return {"message": "Request resolved successfully"}
