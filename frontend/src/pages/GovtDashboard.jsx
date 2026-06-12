import { useState, useEffect, useRef, useContext, useCallback } from 'react'
import { MapContainer, TileLayer, CircleMarker, Polyline, Popup } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { AuthContext } from '../context/AuthContext'
import { API_BASE_URL } from '../utils/api'
import axios from 'axios'
import Icon from '../components/Icon'
import Footer from '../components/Footer'
import './GovtDashboard.css'

const WS_URL = 'ws://localhost:8000/api/saas/ws/sos-alerts'

// 10 NDRF Resource Depots
const NDRF_DEPOTS = [
  { name: "Central Command", lat: 12.9716, lng: 77.5946 },
  { name: "North Unit (Yeshwanthpur)", lat: 13.0285, lng: 77.5409 },
  { name: "South Unit (Jayanagar)", lat: 12.9141, lng: 77.5841 },
  { name: "East Unit (Whitefield)", lat: 12.9904, lng: 77.7126 },
  { name: "West Unit (Vijayanagar)", lat: 12.9781, lng: 77.5376 },
  { name: "Koramangala Outpost", lat: 12.9250, lng: 77.6256 },
  { name: "Hebbal Base", lat: 13.0483, lng: 77.6205 },
  { name: "Banashankari Unit", lat: 12.9259, lng: 77.5469 },
  { name: "Electronic City Rapid Response", lat: 12.8452, lng: 77.6602 },
  { name: "Yelahanka Base", lat: 13.1007, lng: 77.5963 },
]

// ── Sound alert (Web Audio API) ───────────────────────────────────────────────
function playAlertSound() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)()
    const oscillator = ctx.createOscillator()
    const gain = ctx.createGain()
    oscillator.connect(gain)
    gain.connect(ctx.destination)
    oscillator.type = 'sine'
    oscillator.frequency.setValueAtTime(880, ctx.currentTime)
    oscillator.frequency.setValueAtTime(660, ctx.currentTime + 0.1)
    oscillator.frequency.setValueAtTime(880, ctx.currentTime + 0.2)
    gain.gain.setValueAtTime(0.3, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5)
    oscillator.start(ctx.currentTime)
    oscillator.stop(ctx.currentTime + 0.5)
  } catch (_) {}
}

export default function GovtDashboard() {
  const { user } = useContext(AuthContext)
  const [requests, setRequests] = useState([])
  const [selectedRequest, setSelectedRequest] = useState(null)
  const [dispatching, setDispatching] = useState(false)
  const [loading, setLoading] = useState(true)
  const [algoLogs, setAlgoLogs] = useState([])  // live algorithm log lines

  // Real-time alert state
  const [liveAlerts, setLiveAlerts] = useState([])      // persistent alert list
  const [toasts, setToasts] = useState([])               // ephemeral toast popups
  const [wsStatus, setWsStatus] = useState('connecting') // connecting | live | offline
  const wsRef = useRef(null)
  const reconnectTimerRef = useRef(null)
  const algoLogEndRef = useRef(null)

  // ── Fetch all requests ───────────────────────────────────────────────────
  const fetchRequests = useCallback(async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/saas/all-requests`)
      setRequests(res.data)
    } catch (err) {
      console.error('Failed to fetch requests:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchRequests()
    const interval = setInterval(fetchRequests, 8000)
    return () => clearInterval(interval)
  }, [fetchRequests])

  // ── WebSocket: real-time SOS stream ─────────────────────────────────────
  const connectWebSocket = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return

    const ws = new WebSocket(WS_URL)
    wsRef.current = ws

    ws.onopen = () => {
      setWsStatus('live')
      clearTimeout(reconnectTimerRef.current)
    }

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data)

        if (msg.type === 'new_sos') {
          // Play alert sound
          playAlertSound()

          // Add to live alert list (top)
          setLiveAlerts(prev => [msg, ...prev].slice(0, 50))

          // Show floating toast
          const toastId = Date.now()
          setToasts(prev => [{ ...msg, toastId }, ...prev])

          // Auto-dismiss toast after 8 seconds
          setTimeout(() => {
            setToasts(prev => prev.filter(t => t.toastId !== toastId))
          }, 8000)

          // Refresh request list so map & sidebar update
          fetchRequests()
        }

        if (msg.type === 'algo_log') {
          setAlgoLogs(prev => [...prev, msg.msg])
          // Auto-scroll
          setTimeout(() => algoLogEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50)
        }

        if (msg.type === 'sos_dispatched' || msg.type === 'sos_in_progress' || msg.type === 'sos_resolved') {
          fetchRequests()
        }
      } catch (_) {}
    }

    ws.onclose = () => {
      setWsStatus('offline')
      // Reconnect after 4 seconds
      reconnectTimerRef.current = setTimeout(connectWebSocket, 4000)
    }

    ws.onerror = () => {
      setWsStatus('offline')
      ws.close()
    }
  }, [fetchRequests])

  useEffect(() => {
    connectWebSocket()
    return () => {
      clearTimeout(reconnectTimerRef.current)
      wsRef.current?.close()
    }
  }, [connectWebSocket])

  // ── Dismiss a toast manually ─────────────────────────────────────────────
  const dismissToast = (id) => setToasts(prev => prev.filter(t => t.toastId !== id))

  // ── Dispatch rescue ──────────────────────────────────────────────────────
  const handleDispatch = async () => {
    if (!selectedRequest) return
    setAlgoLogs([])   // clear previous run
    setDispatching(true)
    try {
      // Depot coordinates are omitted so backend can allocate nearest team
      await axios.post(`${API_BASE_URL}/saas/dispatch`, {
        request_id: selectedRequest.id,
      })
      await fetchRequests()
      // Keep panel open so user can read the log; they can click another to deselect
    } catch (err) {
      alert('Failed to dispatch: ' + (err.response?.data?.detail || err.message))
    } finally {
      setDispatching(false)
    }
  }

  const handleInProgress = async (id) => {
    try {
      await axios.post(`${API_BASE_URL}/saas/in-progress/${id}`)
      fetchRequests()
    } catch (err) {
      alert('Failed to update status')
    }
  }

  const handleResolve = async (id) => {
    try {
      await axios.post(`${API_BASE_URL}/saas/resolve/${id}`)
      fetchRequests()
      if (selectedRequest?.id === id) setSelectedRequest(null)
    } catch (err) {
      alert('Failed to resolve')
    }
  }

  const pendingCount = requests.filter(r => r.status === 'pending').length
  const dispatchedCount = requests.filter(r => r.status === 'dispatched' || r.status === 'in_progress').length

  return (
    <div className="govt-dashboard">

      {/* ── Floating SOS Toast Notifications ───────────────────────────── */}
      <div className="toast-container">
        {toasts.map(toast => (
          <div key={toast.toastId} className="sos-toast">
            <div className="toast-header">
              <span className="toast-pulse" />
              <strong>🚨 NEW SOS ALERT</strong>
              <button className="toast-close" onClick={() => dismissToast(toast.toastId)}>✕</button>
            </div>
            <div className="toast-body">
              <div className="toast-citizen">
                <Icon name="users" size={14} />
                <span><strong>{toast.citizen?.name}</strong> &nbsp;|&nbsp; {toast.citizen?.phone}</span>
              </div>
              <div className="toast-citizen">
                <Icon name="map" size={14} />
                <span>{toast.location?.address}</span>
              </div>
              <div className="toast-desc">{toast.description}</div>
              <div className="toast-email">✉ {toast.citizen?.email}</div>
            </div>
          </div>
        ))}
      </div>

      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="govt-header">
        <div className="govt-title">
          <Icon name="shield" size={24} />
          <div>
            <h2>NDRF Command Center</h2>
            <p>Live Rescue Operations &bull; Logged in as <strong>{user?.name}</strong></p>
          </div>
        </div>
        <div className="govt-header-right">
          <div className="ws-status-badge" title={wsStatus === 'live' ? 'Real-time stream active' : 'Reconnecting...'}>
            <span className={`ws-dot ${wsStatus}`} />
            {wsStatus === 'live' ? 'LIVE' : wsStatus === 'connecting' ? 'Connecting…' : 'Offline — Reconnecting'}
          </div>
          <div className="stat-chip red">{pendingCount} Pending</div>
          <div className="stat-chip amber">{dispatchedCount} Dispatched</div>
        </div>
      </div>

      <div className="govt-layout">

        {/* ── LEFT: Alert Sidebar ─────────────────────────────────────── */}
        <aside className="govt-sidebar">

          {/* Live Alert Feed */}
          {liveAlerts.length > 0 && (
            <div className="alert-feed-section">
              <div className="alert-feed-header">
                <span className="pulse-dot-small" />
                Live SOS Feed
                <span className="alert-count-badge">{liveAlerts.length}</span>
              </div>
              <div className="alert-feed-list">
                {liveAlerts.slice(0, 5).map((alert, i) => (
                  <div key={i} className="alert-feed-item">
                    <div className="alert-feed-top">
                      <strong>{alert.citizen?.name}</strong>
                      <span className="alert-time">
                        {alert.submitted_at ? new Date(alert.submitted_at).toLocaleTimeString() : 'Just now'}
                      </span>
                    </div>
                    <div className="alert-feed-phone">📞 {alert.citizen?.phone} &nbsp;|&nbsp; ✉ {alert.citizen?.email}</div>
                    <div className="alert-feed-addr">📍 {alert.location?.address}</div>
                    <div className="alert-feed-desc">{alert.description}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* All Requests */}
          <div className="sidebar-header">
            <h3>All SOS Requests</h3>
            <span className="badge badge-red">{pendingCount} Pending</span>
          </div>

          <div className="request-list">
            {loading && <p className="text-muted loading-hint">Loading requests…</p>}
            {!loading && requests.length === 0 && (
              <p className="text-muted loading-hint">No SOS requests yet. Monitoring…</p>
            )}
            {requests.map(req => (
              <div
                key={req.id}
                className={`govt-req-card ${selectedRequest?.id === req.id ? 'selected' : ''} status-${req.status}`}
                onClick={() => setSelectedRequest(req)}
              >
                <div className="req-status-dot" />
                <div className="req-info">
                  <strong>#{req.id} — {req.address}</strong>
                  {req.user && (
                    <div className="req-citizen-inline">
                      <span>👤 {req.user.name}</span>
                      {req.user.phone && <span>📞 {req.user.phone}</span>}
                    </div>
                  )}
                  <p>{req.description}</p>
                  <div className="req-meta">
                    <span className={`req-badge ${req.status}`}>{req.status.toUpperCase().replace('_', ' ')}</span>
                    {req.created_at && (
                      <span className="req-time">
                        {new Date(req.created_at).toLocaleTimeString()}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Action Panel for selected request */}
          {selectedRequest && (
            <div className="dispatch-panel">
              <h4>Selected Request #{selectedRequest.id}</h4>
              {selectedRequest.user && (
                <div className="dispatch-detail">
                  <div className="dispatch-row">
                    <Icon name="users" size={13} />
                    <span><strong>{selectedRequest.user.name}</strong></span>
                  </div>
                  <div className="dispatch-row">
                    <Icon name="phone" size={13} />
                    <span>{selectedRequest.user.phone || 'No phone provided'} &nbsp;|&nbsp; {selectedRequest.user.email}</span>
                  </div>
                </div>
              )}

              <div className="dispatch-detail">
                <div className="dispatch-row">
                  <Icon name="map" size={13} />
                  <span>{selectedRequest.address}</span>
                </div>
                <div className="dispatch-row">
                  <Icon name="alert" size={13} />
                  <span>{selectedRequest.description || 'No description'}</span>
                </div>
                <div className="dispatch-row">
                  <span className={`req-badge ${selectedRequest.status}`}>
                    {selectedRequest.status.toUpperCase().replace('_', ' ')}
                  </span>
                </div>
              </div>

              {selectedRequest.status === 'pending' && (
                <button
                  className="btn btn-accent btn-block dispatch-btn"
                  onClick={handleDispatch}
                  disabled={dispatching}
                >
                  {dispatching ? (
                    <><span className="spinner" /> Running Algorithm…</>
                  ) : (
                    <><Icon name="truck" size={14} /> Dispatch via Haversine + Dijkstra</>
                  )}
                </button>
              )}

              {/* ── Live Algorithm Console ─────────────────────────── */}
              {(dispatching || algoLogs.length > 0) && (
                <div className="algo-console">
                  <div className="algo-console-header">
                    <span className="algo-console-dot" />
                    <span>Algorithm Execution Log</span>
                    {dispatching && <span className="algo-console-running">RUNNING</span>}
                    {!dispatching && algoLogs.length > 0 && <span className="algo-console-done">DONE ✓</span>}
                  </div>
                  <div className="algo-console-body">
                    {algoLogs.length === 0 && dispatching && (
                      <span className="algo-console-line algo-waiting">⏳ Initializing algorithms...</span>
                    )}
                    {algoLogs.map((line, i) => (
                      <div key={i} className="algo-console-line">{line}</div>
                    ))}
                    <div ref={algoLogEndRef} />
                  </div>
                </div>
              )}

              {selectedRequest.status === 'dispatched' && (
                <button
                  className="btn btn-secondary btn-block"
                  style={{ borderColor: '#F59E0B', color: '#F59E0B' }}
                  onClick={() => handleInProgress(selectedRequest.id)}
                >
                  🚧 Mark as Under Progress
                </button>
              )}

              {selectedRequest.status === 'in_progress' && (
                <button
                  className="btn btn-secondary btn-block"
                  style={{ borderColor: '#10B981', color: '#10B981' }}
                  onClick={() => handleResolve(selectedRequest.id)}
                >
                  ✅ Mark as Completed
                </button>
              )}

              {selectedRequest.status === 'resolved' && (
                <div className="resolved-msg">✓ This request has been resolved.</div>
              )}
            </div>
          )}
        </aside>

        {/* ── RIGHT: Map ──────────────────────────────────────────────── */}
        <div className="govt-map">
          <MapContainer
            center={[12.9716, 77.5946]}
            zoom={11}
            style={{ height: '100%', width: '100%' }}
          >
            <TileLayer
              url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
              attribution="&copy; OpenStreetMap &copy; CARTO"
            />

            {/* NDRF Depots */}
            {NDRF_DEPOTS.map((depot, idx) => (
              <CircleMarker
                key={`depot-${idx}`}
                center={[depot.lat, depot.lng]}
                radius={10}
                pathOptions={{ color: '#38BDF8', fillColor: '#38BDF8', fillOpacity: 0.8 }}
              >
                <Popup>🏢 NDRF Base: {depot.name}</Popup>
              </CircleMarker>
            ))}

            {/* All SOS requests */}
            {requests.map(req => {
              let color = '#EF4444'
              if (req.status === 'dispatched') color = '#F59E0B'
              if (req.status === 'in_progress') color = '#3B82F6' // blue for in progress
              if (req.status === 'resolved') color = '#10B981'
              const isSelected = selectedRequest?.id === req.id
              return (
                <CircleMarker
                  key={req.id}
                  center={[req.lat, req.lng]}
                  radius={isSelected ? 12 : 7}
                  pathOptions={{
                    color: isSelected ? '#fff' : color,
                    weight: isSelected ? 2 : 1,
                    fillColor: color,
                    fillOpacity: 0.9,
                  }}
                >
                  <Popup>
                    <div style={{ minWidth: 200 }}>
                      <strong>SOS #{req.id}</strong><br />
                      {req.user && <div>👤 {req.user.name} 📞 {req.user.phone || 'No phone'}</div>}
                      📍 {req.address}<br />
                      📝 {req.description}<br />
                      <span style={{
                        background: color,
                        color: '#fff',
                        padding: '2px 8px',
                        borderRadius: 4,
                        fontSize: 11,
                        display: 'inline-block',
                        marginTop: 4,
                      }}>
                        {req.status.toUpperCase().replace('_', ' ')}
                      </span>
                    </div>
                  </Popup>
                </CircleMarker>
              )
            })}

            {/* Dispatch routes */}
            {requests
              .filter(r => (r.status === 'dispatched' || r.status === 'in_progress') && r.dispatch_route)
              .map(req => {
                let coords
                try { coords = JSON.parse(req.dispatch_route) } catch { return null }
                return (
                  <Polyline
                    key={`route-${req.id}`}
                    positions={coords}
                    pathOptions={{ color: '#38BDF8', weight: 3, dashArray: '6,4', opacity: 0.9 }}
                  />
                )
              })}
          </MapContainer>

          {/* Map legend */}
          <div className="map-legend-overlay">
            <div className="legend-row"><span className="ldot" style={{ background: '#38BDF8' }} />NDRF Depot</div>
            <div className="legend-row"><span className="ldot" style={{ background: '#EF4444' }} />Pending</div>
            <div className="legend-row"><span className="ldot" style={{ background: '#F59E0B' }} />Dispatched</div>
            <div className="legend-row"><span className="ldot" style={{ background: '#3B82F6' }} />In Progress</div>
            <div className="legend-row"><span className="ldot" style={{ background: '#10B981' }} />Resolved</div>
          </div>
        </div>
      </div>

      <Footer />
    </div>
  )
}
