import { useState, useEffect, useRef, useCallback } from 'react'
import { MapContainer, TileLayer, CircleMarker, Polyline, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { runSimulation, fetchCities, checkHealth } from '../utils/api'
import Icon from '../components/Icon'
import Footer from '../components/Footer'
import './Simulate.css'

// ── Default config ─────────────────────────────────────────────────────────
const DEFAULT_CONFIG = {
  city: 'Bangalore, India',
  radius: 2000,
  mode: 'dual',
  r0: 2.5,
  infection_prob: 0.3,
  recovery_rate: 0.1,
  initial_infected: 3,
  vaccination_budget: 10,
  spread_algorithm: 'bfs',
  damage_fraction: 0.3,
  disaster_severity: 0.5,
  num_depots: 2,
  num_shelters: 4,
  truck_capacity: 100,
  routing_algorithm: 'dijkstra',
  speed: 1.0,
}

// ── Map bounds fitter ──────────────────────────────────────────────────────
function MapBoundsFitter({ bounds }) {
  const map = useMap()
  useEffect(() => {
    if (bounds && bounds.north && bounds.south && bounds.east && bounds.west) {
      try {
        map.fitBounds([
          [bounds.south, bounds.west],
          [bounds.north, bounds.east],
        ], { padding: [20, 20] })
      } catch (_) {}
    }
  }, [bounds, map])
  return null
}

// ── Text formatter for SITREP ─────────────────────────────────────────────
const formatSitrepText = (text) => {
  if (!text) return text
  // Replace "node 12345" with "Zone 45"
  return text.replace(/node (\d+)/gi, (match, p1) => `Zone ${p1.slice(-2)}`)
}

// ── Phase label map ────────────────────────────────────────────────────────
const PHASE_LABELS = {
  epidemic_spread: { label: 'Epidemic Spread', color: '#EF4444' },
  epidemic_complete: { label: 'Epidemic Done', color: '#10B981' },
  vaccination: { label: 'Vaccination', color: '#3B82F6' },
  disaster_damage: { label: 'Disaster Struck', color: '#F59E0B' },
  routing: { label: 'Relief Routing', color: '#3B82F6' },
  routing_complete: { label: 'Routes Found', color: '#10B981' },
  road_reconstruction: { label: 'Road Rebuild (Prim\'s)', color: '#10B981' },
  road_reconstruction_complete: { label: 'MST Complete', color: '#10B981' },
  all_pairs_routing: { label: 'Floyd-Warshall', color: '#8B5CF6' },
  supply_loading: { label: 'Supply Loading', color: '#F59E0B' },
  operation_ordering: { label: 'Op. Sequencing', color: '#0369A1' },
  rescue_routing: { label: 'B&B Rescue Tour', color: '#DB2777' },
  rescue_routing_complete: { label: 'Rescue Route Done', color: '#10B981' },
  shelter_placement: { label: 'Shelter Placement', color: '#9333EA' },
  shelter_placement_complete: { label: 'Shelters Placed', color: '#10B981' },
  emergency_broadcast: { label: 'Huffman Compress', color: '#7C3AED' },
  pattern_matching: { label: 'Boyer-Moore Match', color: '#6366F1' },
  np_completeness: { label: 'NP-Hard Proof', color: '#475569' },
}

// ── Loading status messages ────────────────────────────────────────────────
const LOADING_MESSAGES = [
  'Loading city road network from OpenStreetMap...',
  'Building graph of intersections and roads...',
  'Running epidemic spread simulation (BFS/DFS)...',
  'Applying disaster damage to road network...',
  'Calculating shortest relief routes (Dijkstra)...',
  'Rebuilding roads with minimum cost (Prim\'s MST)...',
  'Optimizing supply truck loading (0/1 Knapsack)...',
  'Planning rescue team routes (Branch & Bound)...',
  'Placing emergency shelters (Backtracking)...',
  'Compressing emergency broadcasts (Huffman)...',
  'Detecting outbreak patterns (Boyer-Moore)...',
  'Finalizing results...',
]

export default function Simulate() {
  const [config, setConfig] = useState(DEFAULT_CONFIG)
  const [cities, setCities] = useState([])
  const [simResult, setSimResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [loadingMsg, setLoadingMsg] = useState('')
  const [error, setError] = useState(null)
  const [activeFrame, setActiveFrame] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [backendOnline, setBackendOnline] = useState(null) // null = checking
  const playIntervalRef = useRef(null)
  const loadingMsgRef = useRef(null)

  // ── Check backend health on mount ────────────────────────────────────────
  useEffect(() => {
    document.title = 'Simulate — CrisisNet'
    checkHealth().then(ok => setBackendOnline(ok))
    fetchCities()
      .then(data => setCities(data.cities))
      .catch(() => {})
  }, [])

  // ── Cycle loading messages ────────────────────────────────────────────────
  useEffect(() => {
    if (loading) {
      let i = 0
      setLoadingMsg(LOADING_MESSAGES[0])
      loadingMsgRef.current = setInterval(() => {
        i = (i + 1) % LOADING_MESSAGES.length
        setLoadingMsg(LOADING_MESSAGES[i])
      }, 2500)
    } else {
      clearInterval(loadingMsgRef.current)
    }
    return () => clearInterval(loadingMsgRef.current)
  }, [loading])

  // ── Auto-play frames ──────────────────────────────────────────────────────
  useEffect(() => {
    if (isPlaying && simResult) {
      playIntervalRef.current = setInterval(() => {
        setActiveFrame(prev => {
          if (prev >= simResult.frames.length - 1) {
            setIsPlaying(false)
            return prev
          }
          return prev + 1
        })
      }, Math.max(150, 400 / config.speed))
    }
    return () => clearInterval(playIntervalRef.current)
  }, [isPlaying, simResult, config.speed])

  const handleRun = async () => {
    setLoading(true)
    setError(null)
    setSimResult(null)
    setActiveFrame(0)
    setIsPlaying(false)
    setBackendOnline(null)

    try {
      const isAlive = await checkHealth()
      setBackendOnline(isAlive)
      if (!isAlive) {
        throw new Error(
          'Backend is offline. Please start the Python server:\n' +
          'cd backend && venv\\Scripts\\activate && python -m uvicorn main:app --reload'
        )
      }
      const result = await runSimulation(config)
      setSimResult(result)
      // Auto-start playback after 300ms
      setTimeout(() => setIsPlaying(true), 300)
    } catch (err) {
      setError(err.message || 'Simulation failed. Make sure the backend is running on port 8000.')
    } finally {
      setLoading(false)
    }
  }

  const updateConfig = (key, value) => setConfig(prev => ({ ...prev, [key]: value }))

  const currentFrame = simResult?.frames?.[activeFrame]

  // ── Compute map center from graph bounds ──────────────────────────────────
  const mapCenter = (() => {
    if (!simResult?.graph?.bounds) return [12.9716, 77.5946] // Bangalore fallback
    const { north, south, east, west } = simResult.graph.bounds
    if (!north && !south) return [12.9716, 77.5946]
    return [(north + south) / 2, (east + west) / 2]
  })()

  // ── Live stats from current frame ─────────────────────────────────────────
  const liveStats = (() => {
    if (!currentFrame) return null
    const ns = currentFrame.node_states || {}
    const infected = Object.values(ns).filter(s => s === 'infected').length
    const recovered = Object.values(ns).filter(s => s === 'recovered').length
    const vaccinated = Object.values(ns).filter(s => s === 'vaccinated').length
    const damagedEdges = currentFrame.damaged_edges?.length ?? 0
    const mstEdges = currentFrame.mst_edges?.length ?? 0
    return { infected, recovered, vaccinated, damagedEdges, mstEdges }
  })()

  const phaseInfo = currentFrame ? PHASE_LABELS[currentFrame.phase] : null

  return (
    <div className="simulate-page">
      <div className="simulate-layout">
        {/* ── Left: Control Panel ──────────────────────────────────── */}
        <aside className="control-panel">
          <div className="panel-header">
            <h3>Simulation Controls</h3>
            <div className="panel-header-right">
              <span className="badge badge-blue">{config.mode.toUpperCase()}</span>
              {/* Backend status dot */}
              <div className={`backend-status ${backendOnline === true ? 'online' : backendOnline === false ? 'offline' : 'checking'}`}
                title={backendOnline === true ? 'Backend online' : backendOnline === false ? 'Backend offline' : 'Checking...'}>
                <span className="status-dot" />
                <span className="status-label">
                  {backendOnline === true ? 'Live' : backendOnline === false ? 'Offline' : '…'}
                </span>
              </div>
            </div>
          </div>

          {/* Backend offline warning */}
          {backendOnline === false && (
            <div className="offline-warning">
              <Icon name="alert" size={14} />
              <div>
                <strong>Backend offline</strong>
                <p>Start it with: <code>cd backend &amp;&amp; python -m uvicorn main:app --reload</code></p>
              </div>
            </div>
          )}

          {/* City Selection */}
          <div className="control-group">
            <label>City</label>
            <select value={config.city} onChange={e => updateConfig('city', e.target.value)}>
              {cities.length > 0
                ? cities.map(c => <option key={c.id} value={c.query}>{c.name}</option>)
                : <option value="Bangalore, India">Bangalore, India</option>
              }
            </select>
          </div>

          {/* Crisis Mode */}
          <div className="control-group">
            <label>Crisis Mode</label>
            <div className="mode-buttons">
              {['epidemic', 'disaster', 'dual'].map(mode => (
                <button
                  key={mode}
                  className={`mode-btn ${config.mode === mode ? 'mode-btn-active' : ''}`}
                  onClick={() => updateConfig('mode', mode)}
                >
                  <Icon name={mode === 'epidemic' ? 'virus' : mode === 'disaster' ? 'truck' : 'alert'} size={14} />
                  {mode.charAt(0).toUpperCase() + mode.slice(1)}
                </button>
              ))}
            </div>
          </div>

          {/* Epidemic Parameters */}
          {(config.mode === 'epidemic' || config.mode === 'dual') && (
            <div className="control-section">
              <h4 className="control-section-title">
                <span className="dot dot-red" />
                Epidemic Parameters
              </h4>
              <div className="control-group">
                <label>Spread Algorithm</label>
                <div className="mode-buttons">
                  <button className={`mode-btn ${config.spread_algorithm === 'bfs' ? 'mode-btn-active' : ''}`} onClick={() => updateConfig('spread_algorithm', 'bfs')}>BFS Wave</button>
                  <button className={`mode-btn ${config.spread_algorithm === 'dfs' ? 'mode-btn-active' : ''}`} onClick={() => updateConfig('spread_algorithm', 'dfs')}>DFS Chain</button>
                </div>
              </div>
              <div className="control-group">
                <label>R₀ Value <span className="control-value">{config.r0}</span></label>
                <input type="range" min="0.5" max="10" step="0.1" value={config.r0} onChange={e => updateConfig('r0', parseFloat(e.target.value))} />
              </div>
              <div className="control-group">
                <label>Infection Probability <span className="control-value">{config.infection_prob}</span></label>
                <input type="range" min="0.01" max="1" step="0.01" value={config.infection_prob} onChange={e => updateConfig('infection_prob', parseFloat(e.target.value))} />
              </div>
              <div className="control-group">
                <label>Recovery Rate <span className="control-value">{config.recovery_rate}</span></label>
                <input type="range" min="0.01" max="0.5" step="0.01" value={config.recovery_rate} onChange={e => updateConfig('recovery_rate', parseFloat(e.target.value))} />
              </div>
              <div className="control-group">
                <label>Vaccination Budget <span className="control-value">{config.vaccination_budget}</span></label>
                <input type="range" min="0" max="50" step="1" value={config.vaccination_budget} onChange={e => updateConfig('vaccination_budget', parseInt(e.target.value))} />
              </div>
            </div>
          )}

          {/* Disaster Parameters */}
          {(config.mode === 'disaster' || config.mode === 'dual') && (
            <div className="control-section">
              <h4 className="control-section-title">
                <span className="dot dot-amber" />
                Disaster Parameters
              </h4>
              <div className="control-group">
                <label>Road Damage <span className="control-value">{Math.round(config.damage_fraction * 100)}%</span></label>
                <input type="range" min="0.05" max="0.8" step="0.05" value={config.damage_fraction} onChange={e => updateConfig('damage_fraction', parseFloat(e.target.value))} />
              </div>
              <div className="control-group">
                <label>Severity <span className="control-value">{config.disaster_severity}</span></label>
                <input type="range" min="0.1" max="1" step="0.1" value={config.disaster_severity} onChange={e => updateConfig('disaster_severity', parseFloat(e.target.value))} />
              </div>
              <div className="control-group">
                <label>Truck Capacity <span className="control-value">{config.truck_capacity}kg</span></label>
                <input type="range" min="10" max="500" step="10" value={config.truck_capacity} onChange={e => updateConfig('truck_capacity', parseFloat(e.target.value))} />
              </div>
              <div className="control-group">
                <label>Shelters <span className="control-value">{config.num_shelters}</span></label>
                <input type="range" min="1" max="10" step="1" value={config.num_shelters} onChange={e => updateConfig('num_shelters', parseInt(e.target.value))} />
              </div>
            </div>
          )}

          {/* Speed */}
          <div className="control-section">
            <div className="control-group">
              <label>Playback Speed <span className="control-value">{config.speed}×</span></label>
              <input type="range" min="0.25" max="4" step="0.25" value={config.speed} onChange={e => updateConfig('speed', parseFloat(e.target.value))} />
            </div>
          </div>

          {/* Run Button */}
          <button
            className="btn btn-lg btn-accent run-btn"
            onClick={handleRun}
            disabled={loading}
            id="run-simulation-btn"
          >
            {loading ? (
              <><span className="spinner" />Running...</>
            ) : (
              <><Icon name="play" size={14} /> Run Simulation</>
            )}
          </button>
        </aside>

        {/* ── Right: Visualization Area ──────────────────────────── */}
        <main className="sim-main">
          {/* Playback Controls Bar */}
          {simResult && (
            <div className="playback-bar">
              <div className="playback-controls">
                <button className="playback-btn" onClick={() => { setIsPlaying(false); setActiveFrame(0) }} title="Reset">⏮</button>
                <button className="playback-btn" onClick={() => { setIsPlaying(false); setActiveFrame(Math.max(0, activeFrame - 1)) }} title="Previous">⏪</button>
                <button className="playback-btn playback-play" onClick={() => setIsPlaying(!isPlaying)} title={isPlaying ? 'Pause' : 'Play'}>
                  {isPlaying ? '‖' : '►'}
                </button>
                <button className="playback-btn" onClick={() => { setIsPlaying(false); setActiveFrame(Math.min(simResult.frames.length - 1, activeFrame + 1)) }} title="Next">⏩</button>
                <button className="playback-btn" onClick={() => { setIsPlaying(false); setActiveFrame(simResult.frames.length - 1) }} title="End">⏭</button>
              </div>
              <div className="playback-info">
                <span className="playback-step">Step {activeFrame + 1} / {simResult.frames.length}</span>
                {phaseInfo && (
                  <span className="phase-badge" style={{ background: phaseInfo.color + '22', color: phaseInfo.color, border: `1px solid ${phaseInfo.color}44` }}>
                    {phaseInfo.label}
                  </span>
                )}
              </div>
              <input
                type="range"
                className="playback-slider"
                min="0"
                max={simResult.frames.length - 1}
                value={activeFrame}
                onChange={e => { setIsPlaying(false); setActiveFrame(parseInt(e.target.value)) }}
              />
            </div>
          )}

          {/* Content Area */}
          <div className="sim-content">
            {/* Empty state */}
            {!simResult && !loading && !error && (
              <div className="sim-placeholder">
                <div className="placeholder-icon"><Icon name="globe" size={56} /></div>
                <h3>Configure &amp; Run</h3>
                <p>Set your crisis parameters on the left panel and hit <strong>Run Simulation</strong>.</p>
                {backendOnline === false && (
                  <div className="placeholder-backend-warn">
                    <Icon name="alert" size={16} />
                    Backend offline — start it first:
                    <code>cd backend &amp;&amp; python -m uvicorn main:app --reload</code>
                  </div>
                )}
              </div>
            )}

            {/* Loading state */}
            {loading && (
              <div className="sim-placeholder sim-loading">
                <div className="loading-rings">
                  <div className="ring ring-1" />
                  <div className="ring ring-2" />
                  <div className="ring ring-3" />
                  <Icon name="globe" size={32} />
                </div>
                <h3>Running Simulation</h3>
                <p className="loading-msg">{loadingMsg}</p>
                <div className="loading-steps">
                  {['Epidemic', 'Disaster', 'Routing', 'Analysis'].map((s, i) => (
                    <div key={s} className="loading-step-chip">{s}</div>
                  ))}
                </div>
              </div>
            )}

            {/* Error state */}
            {error && !loading && (
              <div className="sim-placeholder sim-error">
                <div className="placeholder-icon"><Icon name="alert" size={48} /></div>
                <h3>Simulation Failed</h3>
                <pre className="error-msg">{error}</pre>
                <button className="btn btn-secondary" onClick={handleRun} style={{ marginTop: '1rem' }}>
                  Retry
                </button>
              </div>
            )}

            {/* Results */}
            {simResult && currentFrame && (
              <div className="sim-results">
                {/* ── MAP ────────────────────────────────────────────── */}
                <div className="map-wrapper">
                  {/* Legend overlay */}
                  <div className="map-legend">
                    <div className="legend-item"><span className="legend-dot" style={{ background: '#EF4444' }} />Infected</div>
                    <div className="legend-item"><span className="legend-dot" style={{ background: '#10B981' }} />Recovered</div>
                    <div className="legend-item"><span className="legend-dot" style={{ background: '#3B82F6' }} />Vaccinated</div>
                    <div className="legend-item"><span className="legend-dot" style={{ background: '#8B5CF6' }} />Shelter</div>
                    <div className="legend-item"><span className="legend-dot" style={{ background: '#F59E0B' }} />Visited</div>
                    <div className="legend-item"><span className="legend-dot" style={{ background: '#64748b' }} />Healthy</div>
                  </div>

                  <MapContainer
                    center={mapCenter}
                    zoom={13}
                    style={{ height: '100%', width: '100%', background: '#0f172a' }}
                  >
                    <MapBoundsFitter bounds={simResult.graph.bounds} />
                    <TileLayer
                      url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
                      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
                    />

                    {/* Edges */}
                    {simResult.graph.edges.map((edge, i) => {
                      const source = simResult.graph.nodes.find(n => n.id === edge.source)
                      const target = simResult.graph.nodes.find(n => n.id === edge.target)
                      if (!source || !target) return null

                      let color = '#1e293b', weight = 1.5, opacity = 0.5

                      const isDamaged = currentFrame.damaged_edges?.some(e =>
                        (e[0] === edge.source && e[1] === edge.target) ||
                        (e[1] === edge.source && e[0] === edge.target)
                      )
                      if (isDamaged) { color = '#EF4444'; weight = 3; opacity = 0.85 }

                      const isMST = currentFrame.mst_edges?.some(e =>
                        (e.from === edge.source && e.to === edge.target) ||
                        (e.to === edge.source && e.from === edge.target)
                      )
                      if (isMST) { color = '#10B981'; weight = 3; opacity = 1 }

                      return (
                        <Polyline key={`e-${i}`}
                          positions={[[source.lat, source.lng], [target.lat, target.lng]]}
                          pathOptions={{ color, weight, opacity }}
                        />
                      )
                    })}

                    {/* Routing paths */}
                    {currentFrame.paths && Object.entries(currentFrame.paths).map(([, pathInfo], i) => {
                      if (!pathInfo?.path) return null
                      const positions = pathInfo.path.map(nid => {
                        const node = simResult.graph.nodes.find(n => n.id === nid)
                        return node ? [node.lat, node.lng] : null
                      }).filter(Boolean)
                      return (
                        <Polyline key={`route-${i}`}
                          positions={positions}
                          pathOptions={{ color: '#38BDF8', weight: 4, opacity: 0.95, dashArray: '6,4' }}
                        />
                      )
                    })}

                    {/* B&B best path */}
                    {currentFrame.current_best_path?.length > 0 && (
                      <Polyline
                        positions={currentFrame.current_best_path.map(nid => {
                          const node = simResult.graph.nodes.find(n => n.id === nid)
                          return node ? [node.lat, node.lng] : null
                        }).filter(Boolean)}
                        pathOptions={{ color: '#EC4899', weight: 4, opacity: 0.95, dashArray: '5,5' }}
                      />
                    )}
                    {currentFrame.optimal_path?.length > 0 && (
                      <Polyline
                        positions={currentFrame.optimal_path.map(nid => {
                          const node = simResult.graph.nodes.find(n => n.id === nid)
                          return node ? [node.lat, node.lng] : null
                        }).filter(Boolean)}
                        pathOptions={{ color: '#EC4899', weight: 4, opacity: 1 }}
                      />
                    )}

                    {/* Nodes */}
                    {simResult.graph.nodes.map(node => {
                      let fillColor = '#334155', radius = 4, fillOpacity = 0.7

                      const state = currentFrame.node_states?.[node.id] || 'healthy'
                      if (state === 'infected') { fillColor = '#EF4444'; radius = 6; fillOpacity = 1 }
                      else if (state === 'recovered') { fillColor = '#10B981'; radius = 5; fillOpacity = 0.9 }
                      else if (state === 'vaccinated') { fillColor = '#3B82F6'; radius = 5; fillOpacity = 1 }

                      if (currentFrame.visited?.includes(node.id)) {
                        if (fillColor === '#334155') fillColor = '#F59E0B'
                        fillOpacity = 0.85
                      }
                      if (currentFrame.current_node === node.id || currentFrame.trying_node === node.id) {
                        fillColor = '#EC4899'; radius = 8; fillOpacity = 1
                      }
                      if (currentFrame.placements?.includes(node.id) || currentFrame.current_placements?.includes(node.id)) {
                        fillColor = '#8B5CF6'; radius = 8; fillOpacity = 1
                      }
                      const isMSTNode = currentFrame.mst_nodes?.includes(node.id)
                      if (isMSTNode && fillColor === '#334155') { fillColor = '#10B981'; fillOpacity = 0.8 }

                      return (
                        <CircleMarker
                          key={`n-${node.id}`}
                          center={[node.lat, node.lng]}
                          radius={radius}
                          pathOptions={{ color: '#0f172a', weight: 0.5, fillColor, fillOpacity }}
                        />
                      )
                    })}
                  </MapContainer>
                </div>

                {/* ── Live Stats ────────────────────────────────────── */}
                {liveStats && (
                  <div className="live-stats-row">
                    <div className="live-stat infected">
                      <span className="ls-number">{liveStats.infected}</span>
                      <span className="ls-label">Infected</span>
                    </div>
                    <div className="live-stat recovered">
                      <span className="ls-number">{liveStats.recovered}</span>
                      <span className="ls-label">Recovered</span>
                    </div>
                    <div className="live-stat vaccinated">
                      <span className="ls-number">{liveStats.vaccinated}</span>
                      <span className="ls-label">Vaccinated</span>
                    </div>
                    <div className="live-stat damaged">
                      <span className="ls-number">{liveStats.damagedEdges}</span>
                      <span className="ls-label">Dmg Roads</span>
                    </div>
                    <div className="live-stat mst">
                      <span className="ls-number">{liveStats.mstEdges}</span>
                      <span className="ls-label">MST Roads</span>
                    </div>
                    <div className="live-stat ops">
                      <span className="ls-number">{(currentFrame.stats?.operations || currentFrame.data?.operations || 0).toLocaleString()}</span>
                      <span className="ls-label">Operations</span>
                    </div>
                  </div>
                )}

                {/* ── Situation Report (SITREP) ────────────────────────────── */}
                <div className="sitrep-panel">
                  <div className="sitrep-header">
                    <div className="sitrep-badge">
                      <span className="pulse-dot-small"></span>
                      SITREP • FRAME {activeFrame + 1} / {simResult.frames.length}
                    </div>
                    {phaseInfo && (
                      <span className="phase-badge" style={{ backgroundColor: `${phaseInfo.color}15`, color: phaseInfo.color, border: `1px solid ${phaseInfo.color}40` }}>
                        {currentFrame.algorithm || phaseInfo.label}
                      </span>
                    )}
                  </div>
                  <div className="sitrep-content">
                    <p className="sitrep-text">{formatSitrepText(currentFrame.description)}</p>
                  </div>
                </div>

                {/* ── Context Cards ────────────────────────────────── */}
                <div className="context-cards">
                  {currentFrame.phase?.includes('epidemic') && (
                    <div className="context-card context-epidemic">
                      <Icon name="virus" size={16} />
                      <span><strong>Critical Zones:</strong> Infection spreading. Immediate intervention required in high-risk zones.</span>
                    </div>
                  )}
                  {currentFrame.phase === 'vaccination' && (
                    <div className="context-card context-vaccination">
                      <Icon name="shield" size={16} />
                      <span><strong>Vaccination Priority:</strong> Highest degree zones targeted first to break the transmission network.</span>
                    </div>
                  )}
                  {currentFrame.paths && (
                    <div className="context-card context-routing">
                      <Icon name="map" size={16} />
                      <span><strong>Truck Routing:</strong> Optimal route found avoiding damaged roads. Logistics teams alerted.</span>
                    </div>
                  )}
                </div>

                {/* ── Detailed Data ────────────────────────────────── */}
                {currentFrame.data && (
                  <div className="frame-data">
                    {/* Knapsack */}
                    {currentFrame.data.selected_items && (
                      <div className="data-section">
                        <h4>Supply Loading — {currentFrame.data.utilization}% truck utilization</h4>
                        <div className="data-table">
                          <table>
                            <thead><tr><th>Item</th><th>Weight</th><th>Value</th></tr></thead>
                            <tbody>
                              {currentFrame.data.selected_items.map((item, i) => (
                                <tr key={i}>
                                  <td>{item.name}</td>
                                  <td>{item.weight}kg</td>
                                  <td><span className="value-bar" style={{ '--v': item.value / 100 }}>{item.value}</span></td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                    {/* Huffman */}
                    {currentFrame.data.code_table && (
                      <div className="data-section">
                        <h4>Emergency Broadcast Compression — {currentFrame.data.compression_ratio}% saved</h4>
                        <div className="huffman-stats">
                          <span>Original: <strong>{currentFrame.data.original_size_bits} bits</strong></span>
                          <span className="arr">→</span>
                          <span>Compressed: <strong>{currentFrame.data.compressed_size_bits} bits</strong></span>
                          <span className="savings-badge">−{currentFrame.data.compression_ratio}%</span>
                        </div>
                      </div>
                    )}

                    {/* Topological sort */}
                    {currentFrame.data.order && (
                      <div className="data-section">
                        <h4>Relief Operation Execution Order</h4>
                        <div className="topo-order">
                          {currentFrame.data.order.map((op, i) => (
                            <span key={i} className="topo-step">
                              <span className="topo-num">{i + 1}</span>
                              {op.replace(/_/g, ' ')}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Boyer-Moore matches */}
                    {currentFrame.data.matches && Array.isArray(currentFrame.data.matches) && (
                      <div className="data-section">
                        <h4>Outbreak Signature Matches</h4>
                        {currentFrame.data.matches.length === 0
                          ? <p style={{ color: 'var(--text-muted)', fontSize: 'var(--text-sm)' }}>No matches found.</p>
                          : currentFrame.data.matches.map((m, i) => (
                            <div key={i} className="match-item">
                              <span className="badge badge-red">{m.disease}</span>
                              <span className="match-detail">{m.comparisons} comparisons</span>
                            </div>
                          ))
                        }
                      </div>
                    )}

                    {/* NP-Completeness */}
                    {currentFrame.data.np_hardness_proof && (
                      <div className="data-section">
                        <h4>NP-Completeness Proof</h4>
                        <p className="np-problem"><strong>{currentFrame.data.problem}</strong></p>
                        <div className="np-steps">
                          {currentFrame.data.np_hardness_proof.steps.map((step, i) => (
                            <p key={i} className="np-step">{step}</p>
                          ))}
                        </div>
                        <div className="np-approx">
                          <strong>Approximation:</strong> {currentFrame.data.approximation?.description}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* ── Execution Log ────────────────────────────────── */}
                <div className="algo-log">
                  <h4>Execution Log</h4>
                  <div className="log-entries">
                    {(currentFrame.log || []).slice(-12).map((entry, i) => (
                      <div key={i} className="log-entry">{entry}</div>
                    ))}
                    {!currentFrame.log?.length && currentFrame.description && (
                      <div className="log-entry">{currentFrame.description}</div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
      <Footer />
    </div>
  )
}
