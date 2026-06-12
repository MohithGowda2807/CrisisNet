import { useState, useEffect } from 'react'
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ScatterChart, Scatter } from 'recharts'
import { runBenchmark, getAlgorithms, checkHealth } from '../utils/api'
import { ALGORITHM_INFO } from '../utils/constants'
import Icon from '../components/Icon'
import Footer from '../components/Footer'
import './Benchmark.css'

const DEFAULT_INPUT_SIZES = [50, 100, 200, 500, 1000, 2000]

const CHART_COLORS = [
  '#2563EB', '#DC2626', '#16A34A', '#D97706', '#7C3AED',
  '#0D9488', '#BE185D', '#0369A1', '#9333EA', '#059669',
]

export default function Benchmark() {
  const [algorithms, setAlgorithms] = useState([])
  const [selected, setSelected] = useState(['bfs_spread', 'dijkstra', 'merge_sort'])
  const [inputSizes, setInputSizes] = useState(DEFAULT_INPUT_SIZES)
  const [results, setResults] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [chartType, setChartType] = useState('line')
  const [backendOnline, setBackendOnline] = useState(null)

  useEffect(() => {
    document.title = 'Benchmark — CrisisNet'
    checkHealth().then(ok => setBackendOnline(ok))
    getAlgorithms()
      .then(data => {
        setAlgorithms(data.algorithms)
        setBackendOnline(true)
      })
      .catch(() => {
        setBackendOnline(false)
        // Use local fallback with correct IDs matching benchmark_service.py
        setAlgorithms(
          Object.entries(ALGORITHM_INFO).map(([id, info]) => ({
            id,
            name: info.name,
            category: info.category,
            unit: info.unit,
          }))
        )
      })
  }, [])

  const toggleAlgorithm = (id) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((a) => a !== id) : [...prev, id]
    )
  }

  const handleRun = async () => {
    if (selected.length === 0) return
    setLoading(true)
    setError(null)

    try {
      const data = await runBenchmark({ algorithms: selected, input_sizes: inputSizes })
      setResults(data)
    } catch (err) {
      setError(err.message || 'Benchmark failed. Ensure backend is running on localhost:8000')
    } finally {
      setLoading(false)
    }
  }

  // Transform results for Recharts
  const getChartData = () => {
    if (!results) return []
    const bySize = {}
    for (const r of results.results) {
      if (!bySize[r.input_size]) bySize[r.input_size] = { input_size: r.input_size }
      bySize[r.input_size][r.algorithm] = r.avg_time_ms
    }
    return Object.values(bySize).sort((a, b) => a.input_size - b.input_size)
  }

  const chartData = getChartData()

  // Group algorithms by category for the selector
  const groupedAlgorithms = {}
  const algoList = algorithms.length > 0 ? algorithms : Object.entries(ALGORITHM_INFO).map(([id, info]) => ({ id, name: info.name, category: info.category, unit: info.unit }))
  for (const algo of algoList) {
    if (!groupedAlgorithms[algo.category]) groupedAlgorithms[algo.category] = []
    groupedAlgorithms[algo.category].push(algo)
  }

  return (
    <div className="benchmark-page">
      <div className="container">
        {/* Header */}
        <div className="bench-header">
          <div>
            <span className="section-label">Performance Analysis</span>
            <h1>Algorithm Benchmarking</h1>
            <p>Empirical complexity analysis — measure real execution time across input sizes.</p>
          </div>
        </div>

        <div className="bench-layout">
          {/* Sidebar: Algorithm Selector */}
          <aside className="bench-sidebar">
            <h4>Select Algorithms</h4>
            <p className="bench-hint">Choose algorithms to benchmark and compare.</p>

            {Object.entries(groupedAlgorithms).map(([category, algos]) => (
              <div key={category} className="algo-group">
                <span className="algo-group-label">{category}</span>
                {algos.map((algo) => (
                  <label key={algo.id} className="algo-checkbox">
                    <input
                      type="checkbox"
                      checked={selected.includes(algo.id)}
                      onChange={() => toggleAlgorithm(algo.id)}
                    />
                    <span className="checkbox-custom"></span>
                    <span className="algo-check-name">{algo.name}</span>
                  </label>
                ))}
              </div>
            ))}

            <button
              className="btn btn-accent run-btn"
              onClick={handleRun}
              disabled={loading || selected.length === 0}
            >
              {loading ? (
                <>
                  <span className="spinner"></span>
                  Running...
                </>
              ) : (
                `Benchmark ${selected.length} Algorithm${selected.length !== 1 ? 's' : ''}`
              )}
            </button>
          </aside>

          {/* Main: Results */}
          <main className="bench-main">
            {/* Backend offline banner */}
          {backendOnline === false && (
            <div className="bench-offline-banner">
              <Icon name="alert" size={18} />
              <div>
                <strong>Backend is offline</strong>
                <p>Start the Python server to run benchmarks:</p>
                <code>cd backend &amp;&amp; venv\Scripts\activate &amp;&amp; python -m uvicorn main:app --reload</code>
              </div>
            </div>
          )}

          {error && (
              <div className="bench-error">
                <Icon name="alert" size={16} /> {error}
              </div>
            )}

            {!results && !loading && (
              <div className="bench-placeholder">
                <div className="placeholder-icon"><Icon name="chart" size={48} /></div>
                <h3>Select & Run</h3>
                <p>Choose algorithms from the sidebar and run benchmarks to see performance data.</p>
              </div>
            )}

            {loading && (
              <div className="bench-placeholder">
                <div className="spinner-large"></div>
                <h3>Benchmarking...</h3>
                <p>Running algorithms with varying input sizes. This takes a few seconds.</p>
              </div>
            )}

            {results && (
              <div className="bench-results">
                {/* Chart Controls */}
                <div className="chart-controls">
                  <h3>Performance Comparison</h3>
                  <div className="chart-type-selector">
                    {['line', 'bar', 'scatter'].map((type) => (
                      <button
                        key={type}
                        className={`mode-btn ${chartType === type ? 'mode-btn-active' : ''}`}
                        onClick={() => setChartType(type)}
                      >
                        {type === 'line' ? 'Line' : type === 'bar' ? 'Bar' : 'Scatter'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Chart */}
                <div className="chart-container">
                  <ResponsiveContainer width="100%" height={400}>
                    {chartType === 'line' ? (
                      <LineChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E2" />
                        <XAxis dataKey="input_size" label={{ value: 'Input Size (n)', position: 'bottom', offset: -5 }} tick={{ fontSize: 12 }} />
                        <YAxis label={{ value: 'Time (ms)', angle: -90, position: 'insideLeft' }} tick={{ fontSize: 12 }} />
                        <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #E5E5E2', boxShadow: '0 4px 12px rgba(0,0,0,0.08)' }} />
                        <Legend />
                        {selected.map((algo, i) => (
                          <Line key={algo} type="monotone" dataKey={algo} name={ALGORITHM_INFO[algo]?.name || algo} stroke={CHART_COLORS[i % CHART_COLORS.length]} strokeWidth={2.5} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                        ))}
                      </LineChart>
                    ) : chartType === 'bar' ? (
                      <BarChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E2" />
                        <XAxis dataKey="input_size" tick={{ fontSize: 12 }} />
                        <YAxis tick={{ fontSize: 12 }} />
                        <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #E5E5E2' }} />
                        <Legend />
                        {selected.map((algo, i) => (
                          <Bar key={algo} dataKey={algo} name={ALGORITHM_INFO[algo]?.name || algo} fill={CHART_COLORS[i % CHART_COLORS.length]} radius={[4, 4, 0, 0]} />
                        ))}
                      </BarChart>
                    ) : (
                      <ScatterChart>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E2" />
                        <XAxis dataKey="input_size" name="Input Size" tick={{ fontSize: 12 }} />
                        <YAxis dataKey="time" name="Time (ms)" tick={{ fontSize: 12 }} />
                        <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #E5E5E2' }} />
                        <Legend />
                        {selected.map((algo, i) => {
                          const scatterData = results.results
                            .filter((r) => r.algorithm === algo)
                            .map((r) => ({ input_size: r.input_size, time: r.avg_time_ms }))
                          return (
                            <Scatter key={algo} name={ALGORITHM_INFO[algo]?.name || algo} data={scatterData} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                          )
                        })}
                      </ScatterChart>
                    )}
                  </ResponsiveContainer>
                </div>

                {/* Complexity Table */}
                <div className="complexity-section">
                  <h3>Complexity Analysis</h3>
                  <div className="complexity-table">
                    <table>
                      <thead>
                        <tr>
                          <th>Algorithm</th>
                          <th>Category</th>
                          <th>Complexity</th>
                          <th>Avg Time (n=500)</th>
                          <th>Avg Time (n=1000)</th>
                          <th>Growth</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selected.map((algo) => {
                          const info = ALGORITHM_INFO[algo] || {}
                          const r500 = results.results.find((r) => r.algorithm === algo && r.input_size === 500)
                          const r1000 = results.results.find((r) => r.algorithm === algo && r.input_size === 1000)
                          const growth = r500 && r1000 && r500.avg_time_ms > 0
                            ? (r1000.avg_time_ms / r500.avg_time_ms).toFixed(2)
                            : '—'

                          return (
                            <tr key={algo}>
                              <td>
                                <span className="algo-dot" style={{ background: info.color }}></span>
                                {info.name || algo}
                              </td>
                              <td>{info.category || '—'}</td>
                              <td><code>{info.complexity || '—'}</code></td>
                              <td className="mono">{r500 ? `${r500.avg_time_ms.toFixed(3)}ms` : '—'}</td>
                              <td className="mono">{r1000 ? `${r1000.avg_time_ms.toFixed(3)}ms` : '—'}</td>
                              <td className="mono">{growth}×</td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Summary */}
                <div className="bench-summary">
                  <span>Total benchmark time: <strong>{results.total_time_ms?.toFixed(1)}ms</strong></span>
                  <span>•</span>
                  <span>Algorithms tested: <strong>{selected.length}</strong></span>
                  <span>•</span>
                  <span>Data points: <strong>{results.results?.length}</strong></span>
                </div>
              </div>
            )}
          </main>
        </div>
      </div>
      <Footer />
    </div>
  )
}
