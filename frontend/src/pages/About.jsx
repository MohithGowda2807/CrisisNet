import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useScrollReveal } from '../hooks/useScrollReveal'
import { ALGORITHM_INFO } from '../utils/constants'
import Icon from '../components/Icon'
import Footer from '../components/Footer'
import './About.css'

// ── Stakeholders ────────────────────────────────────────────────────────────
const STAKEHOLDERS = [
  {
    emoji: '🏛️',
    name: 'NDMA / State Disaster Management Authority',
    role: 'National & State Emergency Coordination',
    problem: 'During a dual crisis, they must decide which districts get resources first — with incomplete information and no time to think.',
    solution: 'CrisisNet runs BFS/DFS epidemic spread on actual road maps and outputs a ranked zone priority list — so coordinators know exactly which districts need immediate intervention, and why.',
    color: '#3B82F6',
    realExample: 'Like the 2018 Kerala floods — 14 districts hit, NDMA had to triage without a unified routing tool.',
  },
  {
    emoji: '🚛',
    name: 'SDRF / Red Cross Relief Coordinator',
    role: 'Field-Level Logistics Operations',
    problem: 'Disaster destroys roads. Trucks get stuck on impassable routes. Relief takes days when hours matter.',
    solution: 'Dijkstra\'s algorithm finds the shortest path through the damaged road network in real time — routing trucks around blocked roads to the highest-priority zones.',
    color: '#F59E0B',
    realExample: 'During Cyclone Fani 2019, 1.2 million people were evacuated in 48 hours — but supply delivery took 4x longer due to route confusion.',
  },
  {
    emoji: '🏥',
    name: 'Hospital & Healthcare Administrator',
    role: 'Patient Surge & Zone Infection Management',
    problem: 'Hospitals need advance warning to prepare ICU beds, ventilators, and isolation wards before the outbreak wave arrives.',
    solution: 'BFS wave simulation predicts which zones the infection will reach next, and on which day — giving hospitals a 48–72 hour lead time to prepare.',
    color: '#EF4444',
    realExample: 'During COVID-19\'s second wave in May 2021, hospital oxygen crises in Delhi could have been partially mitigated with accurate 3-day zone forecasts.',
  },
  {
    emoji: '📦',
    name: 'NGO Supply Manager (Goonj, CRY, iCall)',
    role: 'Ground-Level Resource Distribution',
    problem: 'Trucks have limited weight capacity. Every kg of space is critical. Manual loading wastes 20–30% of capacity on low-priority items.',
    solution: '0/1 Knapsack optimization picks the exact combination of supplies (water, medicine, food, blankets) that maximizes humanitarian value within the truck\'s weight limit.',
    color: '#10B981',
    realExample: 'In Assam floods 2022, NGOs reported that disorganized loading left high-priority medicines behind while lower-priority items filled trucks.',
  },
  {
    emoji: '🏕️',
    name: 'Shelter & Relief Camp Coordinator',
    role: 'Emergency Shelter Site Selection',
    problem: 'Placing multiple relief camps too close together wastes coverage. Too far apart leaves gaps. Manual placement misses optimal configurations.',
    solution: 'Backtracking algorithm places shelters so every camp covers a unique geographic zone — no overlap, no gaps — with a mathematically verified placement.',
    color: '#8B5CF6',
    realExample: 'Bihar floods 2019 — 48 of 230 relief camps were placed within 500m of each other, leaving entire wards without coverage.',
  },
]

// ── Algorithm decision mapping ───────────────────────────────────────────────
const ALGORITHM_DECISIONS = [
  { algo: 'BFS / DFS', decision: 'Which zones will the disease reach — and when?', stakeholder: '🏥 Hospital Admin' },
  { algo: 'Dijkstra', decision: 'Fastest truck route through damaged roads', stakeholder: '🚛 Relief Coordinator' },
  { algo: 'Prim\'s MST', decision: 'Which roads to repair first to reconnect all zones?', stakeholder: '🏛️ NDMA Officer' },
  { algo: '0/1 Knapsack', decision: 'What to load on each relief truck?', stakeholder: '📦 NGO Supply Manager' },
  { algo: 'Backtracking', decision: 'Where to place relief camps with no zone overlap?', stakeholder: '🏕️ Shelter Coordinator' },
  { algo: 'Floyd-Warshall', decision: 'Pre-compute all depot-to-zone routes for instant dispatch', stakeholder: '🚛 Relief Coordinator' },
  { algo: 'Greedy (Vaccination)', decision: 'Which zones to vaccinate first?', stakeholder: '🏛️ NDMA Officer' },
  { algo: 'Branch & Bound', decision: 'Optimal multi-zone rescue team tour', stakeholder: '🚛 Relief Coordinator' },
  { algo: 'Boyer-Moore', decision: 'Detect outbreak patterns in symptom reports', stakeholder: '🏥 Hospital Admin' },
  { algo: 'Huffman Coding', decision: 'Compress alerts for satellite / low-bandwidth channels', stakeholder: '🏛️ NDMA Officer' },
  { algo: 'Topological Sort', decision: 'Order relief operations by dependencies', stakeholder: '🚛 Relief Coordinator' },
  { algo: 'Merge / Quick / Heap Sort', decision: 'Rank zones by severity for priority dispatch', stakeholder: '📦 NGO Supply Manager' },
]

// ── Real incidents timeline ─────────────────────────────────────────────────
const INCIDENTS = [
  {
    year: '2018',
    event: 'Kerala Floods',
    impact: '2.5 million displaced across 14 districts. Supply routes washed out. Relief took 3–5 days to reach isolated zones.',
    gap: 'No tool to route trucks around flooded roads in real time.',
    color: '#3B82F6',
  },
  {
    year: '2019',
    event: 'Cyclone Fani, Odisha',
    impact: '1.2 million evacuated in 48 hours — a record. But supply delivery took 4× longer due to route confusion on damaged roads.',
    gap: 'Evacuation routing was manual. No optimization for return supply runs.',
    color: '#F59E0B',
  },
  {
    year: '2020',
    event: 'COVID-19 + Cyclone Amphan',
    impact: 'Amphan struck West Bengal in May 2020 during peak lockdown. Evacuees were moved into crowded shelters, spreading the virus.',
    gap: 'No tool existed to route evacuees away from infected zones while finding shelter.',
    color: '#EF4444',
  },
  {
    year: '2022',
    event: 'Assam & Northeast Floods',
    impact: '5.4 million affected. NGOs reported 20–30% truck capacity wasted on non-priority supplies due to manual loading decisions.',
    gap: 'No supply optimization for weight-limited relief trucks.',
    color: '#8B5CF6',
  },
]

export default function About() {
  useScrollReveal()

  useEffect(() => {
    document.title = 'About CrisisNet — Disaster Response Decision Platform'
  }, [])

  const categories = {}
  Object.entries(ALGORITHM_INFO).forEach(([key, algo]) => {
    if (!categories[algo.category]) categories[algo.category] = []
    categories[algo.category].push({ id: key, ...algo })
  })

  return (
    <div className="about-page">
      <div className="container">

        {/* ── Hero Header ─────────────────────────────────────────── */}
        <div className="about-header reveal">
          <span className="section-label">About CrisisNet</span>
          <h1>A decision support platform<br />for disaster coordinators</h1>
          <p className="about-subtitle">
            Built for the people who respond when floods, earthquakes, and epidemics hit India simultaneously.
            CrisisNet runs 14 optimization algorithms on real city road networks to answer the questions
            coordinators actually ask — in plain English, in real time.
          </p>
          <div className="about-hero-actions">
            <Link to="/simulate" className="btn btn-accent">Try the Simulation →</Link>
            <Link to="/benchmark" className="btn btn-secondary">View Algorithm Benchmarks</Link>
          </div>
        </div>

        {/* ── The Problem ─────────────────────────────────────────── */}
        <section className="about-section reveal">
          <span className="section-label">The Problem</span>
          <h2>India faces dual crises — and has no unified response tool</h2>
          <div className="about-prose">
            <p>
              During the 2020 COVID-19 lockdown, Cyclone Amphan struck West Bengal. Millions had to be
              evacuated — but shelters were already stressed by the pandemic. Coordinators had to simultaneously
              route evacuees, avoid infection zones, manage supply trucks on damaged roads, and decide which
              districts got help first. <strong>They had no tool that handled all of this at once.</strong>
            </p>
            <p>
              Epidemic models ignore road damage. Logistics tools ignore infection zones. Relief coordination
              tools don't do route optimization. CrisisNet is the first platform to run all these constraints
              simultaneously on real city infrastructure.
            </p>
          </div>

          {/* Incident Timeline */}
          <div className="incident-timeline">
            {INCIDENTS.map((inc, i) => (
              <div key={i} className="incident-card reveal" style={{ '--inc-color': inc.color }}>
                <div className="incident-year" style={{ color: inc.color }}>{inc.year}</div>
                <div className="incident-event">{inc.event}</div>
                <p className="incident-impact">{inc.impact}</p>
                <div className="incident-gap">
                  <span className="gap-label">Gap CrisisNet fills:</span>
                  <span>{inc.gap}</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ── Stakeholders ────────────────────────────────────────── */}
        <section className="about-section reveal">
          <span className="section-label">Who Uses This</span>
          <h2>Built for 5 types of real-world responders</h2>
          <p className="section-desc">
            Each stakeholder gets specific, actionable answers — not abstract algorithm output.
          </p>

          <div className="stakeholder-cards-grid">
            {STAKEHOLDERS.map((s, i) => (
              <div key={i} className="about-stakeholder-card reveal" style={{ '--sh-color': s.color }}>
                <div className="sh-card-top">
                  <span className="sh-emoji">{s.emoji}</span>
                  <div>
                    <h4 className="sh-name">{s.name}</h4>
                    <span className="sh-role">{s.role}</span>
                  </div>
                </div>
                <div className="sh-problem">
                  <span className="sh-label problem-label">Their Problem</span>
                  <p>{s.problem}</p>
                </div>
                <div className="sh-solution">
                  <span className="sh-label solution-label">What CrisisNet gives them</span>
                  <p>{s.solution}</p>
                </div>
                <div className="sh-example">
                  <Icon name="alert" size={12} />
                  <span>{s.realExample}</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ── Algorithm → Decision Table ──────────────────────────── */}
        <section className="about-section reveal">
          <span className="section-label">Under The Hood</span>
          <h2>Every algorithm answers a real question</h2>
          <p className="section-desc">
            These aren't textbook exercises. Each algorithm is the mathematically optimal solution
            to a constraint that emergency coordinators face during a real crisis.
          </p>

          <div className="decision-table-wrap">
            <table className="decision-table">
              <thead>
                <tr>
                  <th>Algorithm</th>
                  <th>Decision It Makes</th>
                  <th>Used By</th>
                </tr>
              </thead>
              <tbody>
                {ALGORITHM_DECISIONS.map((row, i) => (
                  <tr key={i}>
                    <td><code>{row.algo}</code></td>
                    <td>{row.decision}</td>
                    <td className="td-stakeholder">{row.stakeholder}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* ── How To Read The Simulation ──────────────────────────── */}
        <section className="about-section reveal">
          <span className="section-label">Using The Platform</span>
          <h2>You don't need a computer science degree</h2>

          <div className="usage-steps">
            <div className="usage-step">
              <div className="usage-step-num">1</div>
              <div className="usage-step-content">
                <h4>Pick a city and crisis type</h4>
                <p>Choose from 7 Indian cities. Set whether you're modeling an epidemic, a disaster, or both simultaneously. Adjust severity using the sliders — these directly map to real parameters (R₀ is the same number epidemiologists use).</p>
              </div>
            </div>
            <div className="usage-step">
              <div className="usage-step-num">2</div>
              <div className="usage-step-content">
                <h4>Hit Run — the simulation takes 10–30 seconds</h4>
                <p>The backend loads actual road data from OpenStreetMap, builds the city graph, and runs all 14 algorithms. The map fills in with colored zones. Red = infected. Amber = damaged roads. Green = MST-repaired. Blue = relief routes.</p>
              </div>
            </div>
            <div className="usage-step">
              <div className="usage-step-num">3</div>
              <div className="usage-step-content">
                <h4>Read the Situation Report (SITREP)</h4>
                <p>Below every map frame, a plain-English SITREP explains what's happening: how many zones are infected, what the algorithm decided, and what it means for relief operations. No technical jargon required.</p>
              </div>
            </div>
            <div className="usage-step">
              <div className="usage-step-num">4</div>
              <div className="usage-step-content">
                <h4>Use the playback controls to step through decisions</h4>
                <p>Each frame is one algorithm step. You can slow down, go frame-by-frame, and see exactly how the disease spread, which route was chosen, and what was loaded on the truck. The execution log shows the algorithm's internal reasoning.</p>
              </div>
            </div>
          </div>
        </section>

        {/* ── Algorithm Category Grid ─────────────────────────────── */}
        <section className="about-section reveal">
          <span className="section-label">Algorithm Coverage</span>
          <h2>14 algorithms across 6 crisis domains</h2>
          <div className="category-grid">
            {Object.entries(categories).map(([category, algos]) => (
              <div key={category} className="category-card">
                <div className="category-header">
                  <span className="category-name">{category}</span>
                  <span className="category-count">{algos.length}</span>
                </div>
                <div className="category-algos">
                  {algos.map((algo) => (
                    <div key={algo.id} className="category-algo-row">
                      <div className="category-algo-icon" style={{ color: algo.color }}>
                        <Icon name={algo.icon} size={16} />
                      </div>
                      <div>
                        <span className="category-algo-name">{algo.name}</span>
                        <span className="category-algo-time">{algo.complexity}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ── Architecture ────────────────────────────────────────── */}
        <section className="about-section reveal">
          <span className="section-label">Technical Architecture</span>
          <h2>How it's built</h2>
          <div className="arch-cards">
            <div className="arch-info-card">
              <div className="arch-info-icon" style={{ background: 'linear-gradient(135deg, #D1FAE5, #CFFAFE)', color: '#059669' }}>
                <Icon name="cpu" size={24} />
              </div>
              <h4>Python Backend</h4>
              <p>FastAPI server with 5 engine modules. All 14 algorithms run server-side on real graph data from OpenStreetMap via OSMnx and NetworkX. Results cached to disk.</p>
            </div>
            <div className="arch-info-card">
              <div className="arch-info-icon" style={{ background: 'linear-gradient(135deg, #DBEAFE, #EDE9FE)', color: '#3B82F6' }}>
                <Icon name="activity" size={24} />
              </div>
              <h4>Real-Time Streaming</h4>
              <p>WebSocket streams simulation frames from backend to frontend. Each frame contains zone states, road states, and algorithm decision data — enabling step-by-step playback.</p>
            </div>
            <div className="arch-info-card">
              <div className="arch-info-icon" style={{ background: 'linear-gradient(135deg, #FEE2E2, #FCE7F3)', color: '#EF4444' }}>
                <Icon name="map" size={24} />
              </div>
              <h4>Real OpenStreetMap Data</h4>
              <p>Every intersection is a graph node. Every road is a weighted edge. Disaster damage is applied probabilistically. Epidemic dynamics use standard SIR model parameters.</p>
            </div>
            <div className="arch-info-card">
              <div className="arch-info-icon" style={{ background: 'linear-gradient(135deg, #FEF3C7, #FDE68A)', color: '#D97706' }}>
                <Icon name="chart" size={24} />
              </div>
              <h4>Interactive Dashboard</h4>
              <p>React 18 with Leaflet.js for maps and Recharts for performance analytics. Benchmark any algorithm against real data — see exactly how it scales from 50 to 2000 inputs.</p>
            </div>
          </div>
        </section>

        {/* ── Developer ────────────────────────────────────────────── */}
        <section className="about-section reveal">
          <h2>Developer</h2>
          <div className="dev-card">
            <div className="dev-avatar"><span>MG</span></div>
            <div className="dev-info">
              <h3>Mohith S D Gowda</h3>
              <p className="dev-role">B.E. Computer Science &amp; Engineering</p>
              <p className="dev-org">RV College of Engineering, Bangalore — DAA Lab, 4th Semester</p>
              <div className="dev-links">
                <a href="https://github.com/MohithGowda2807" target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-secondary">
                  <Icon name="github" size={14} />GitHub
                </a>
              </div>
            </div>
          </div>
        </section>

      </div>
      <Footer />
    </div>
  )
}
