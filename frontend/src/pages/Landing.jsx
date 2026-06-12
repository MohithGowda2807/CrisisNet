import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useScrollReveal } from '../hooks/useScrollReveal'
import { ALGORITHM_INFO, CAPABILITIES, TECH_STACK, HOW_IT_WORKS } from '../utils/constants'
import Icon from '../components/Icon'
import Footer from '../components/Footer'
import './Landing.css'

export default function Landing() {
  useScrollReveal()

  useEffect(() => {
    document.title = 'CrisisNet — Real-Time Crisis Response Platform'
  }, [])

  return (
    <div className="landing">
      {/* ── Hero ──────────────────────────────────────────────── */}
      <section className="hero">
        <div className="hero-bg">
          <div className="hero-grid-pattern"></div>
          <div className="hero-glow hero-glow-1"></div>
          <div className="hero-glow hero-glow-2"></div>
        </div>
        <div className="container hero-content">
          <div className="hero-badge">
            <span className="hero-badge-dot pulse-dot"></span>
            <span>India's Disaster Response Decision Platform</span>
          </div>
          <h1 className="hero-title">
            When flood meets epidemic,<br />
            <span className="hero-gradient">every minute costs lives</span>
          </h1>
          <p className="hero-subtitle">
            CrisisNet is a real-time decision support tool for disaster coordinators — routing relief trucks, containing outbreaks, and placing emergency shelters on actual Indian city road networks.
          </p>
          <div className="hero-actions">
            <Link to="/simulate" className="btn btn-lg btn-accent">
              Open Simulation
              <Icon name="arrowRight" size={16} />
            </Link>
            <Link to="/benchmark" className="btn btn-lg btn-secondary">
              Performance Dashboard
            </Link>
          </div>

          {/* Hero Visual — Abstract Map Preview */}
          <div className="hero-visual">
            <div className="hero-map-preview">
              <div className="map-node map-node-infected" style={{top: '25%', left: '30%'}}></div>
              <div className="map-node map-node-infected" style={{top: '35%', left: '40%'}}></div>
              <div className="map-node map-node-safe" style={{top: '20%', left: '55%'}}></div>
              <div className="map-node map-node-depot" style={{top: '60%', left: '25%'}}></div>
              <div className="map-node map-node-safe" style={{top: '45%', left: '65%'}}></div>
              <div className="map-node map-node-infected" style={{top: '50%', left: '45%'}}></div>
              <div className="map-node map-node-safe" style={{top: '70%', left: '60%'}}></div>
              <div className="map-node map-node-depot" style={{top: '30%', left: '75%'}}></div>
              <div className="map-edge" style={{top: '28%', left: '33%', width: '80px', transform: 'rotate(25deg)'}}></div>
              <div className="map-edge" style={{top: '38%', left: '43%', width: '120px', transform: 'rotate(-15deg)'}}></div>
              <div className="map-edge map-edge-damaged" style={{top: '45%', left: '48%', width: '100px', transform: 'rotate(40deg)'}}></div>
              <div className="map-edge" style={{top: '55%', left: '28%', width: '110px', transform: 'rotate(-30deg)'}}></div>
              <div className="map-edge" style={{top: '65%', left: '55%', width: '90px', transform: 'rotate(10deg)'}}></div>
              <div className="map-edge" style={{top: '25%', left: '58%', width: '105px', transform: 'rotate(20deg)'}}></div>
              <div className="map-pulse" style={{top: '33%', left: '38%'}}></div>
              <div className="hero-map-label hero-map-label-1">Infection zone</div>
              <div className="hero-map-label hero-map-label-2">Supply depot</div>
              <div className="hero-map-label hero-map-label-3">Damaged road</div>
            </div>
            <div className="hero-stats-strip">
              <div className="hero-stat-item">
                <span className="hero-stat-number">5</span>
                <span className="hero-stat-text">Stakeholders</span>
              </div>
              <div className="hero-stat-divider"></div>
              <div className="hero-stat-item">
                <span className="hero-stat-number">14</span>
                <span className="hero-stat-text">Algorithms</span>
              </div>
              <div className="hero-stat-divider"></div>
              <div className="hero-stat-item">
                <span className="hero-stat-number">7</span>
                <span className="hero-stat-text">Cities</span>
              </div>
              <div className="hero-stat-divider"></div>
              <div className="hero-stat-item">
                <span className="hero-stat-number">Real-Time</span>
                <span className="hero-stat-text">&nbsp;</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Problem Statement ─────────────────────────────────── */}
      <section className="section" id="problem">
        <div className="container">
          <div className="section-header reveal">
            <span className="section-label">Inspired By Real Events</span>
            <h2>India has faced this exact scenario — twice</h2>
          </div>

          {/* Crisis Examples */}
          <div className="crisis-examples reveal">
            <div className="crisis-card crisis-card-kerala">
              <div className="crisis-year">Kerala · August 2018</div>
              <div className="crisis-title">Kerala Floods 2018</div>
              <p className="crisis-desc">
                Over 2.5 million people were displaced across 14 districts. Major supply routes were completely washed out by floodwaters, leaving rescue teams unable to reach affected zones. Emergency aid took 3–5 days to arrive — days that cost lives.
              </p>
              <span className="crisis-stat">⚠ 2.5M displaced · Aid delayed 3–5 days</span>
            </div>
            <div className="crisis-card crisis-card-covid">
              <div className="crisis-year">West Bengal · May 2020</div>
              <div className="crisis-title">COVID-19 + Cyclone Amphan 2020</div>
              <p className="crisis-desc">
                Cyclone Amphan struck West Bengal at the height of the COVID-19 lockdown. Thousands needed evacuation, but crowded shelters risked spreading the virus. No existing routing tool could account for both the storm damage and infection containment simultaneously.
              </p>
              <span className="crisis-stat">⚠ No dual-crisis routing tool existed</span>
            </div>
          </div>

          <div className="problem-layout reveal">
            <div className="problem-text">
              <p>
                COVID-19 overlapping with earthquakes, floods, and cyclones showed that
                existing tools can't handle both crises at once. Roads are destroyed.
                Hospitals are overwhelmed. Supply chains are broken.
              </p>
              <p>
                CrisisNet solves this by running 14 optimization algorithms simultaneously
                on real city infrastructure to maximize lives saved with minimum resources.
              </p>
            </div>
            <div className="problem-visual">
              <div className="problem-card problem-card-epidemic">
                <div className="problem-card-icon" style={{color: '#EF4444'}}>
                  <Icon name="virus" size={28} />
                </div>
                <div>
                  <h4>Epidemic Active</h4>
                  <p>Disease spreading through contact networks</p>
                </div>
              </div>
              <div className="problem-card-plus">+</div>
              <div className="problem-card problem-card-disaster">
                <div className="problem-card-icon" style={{color: '#F59E0B'}}>
                  <Icon name="alert" size={28} />
                </div>
                <div>
                  <h4>Disaster Strikes</h4>
                  <p>Roads destroyed, infrastructure collapsed</p>
                </div>
              </div>
              <div className="problem-card-equals">=</div>
              <div className="problem-card problem-card-crisis">
                <div className="problem-card-icon" style={{color: '#3B82F6'}}>
                  <Icon name="shield" size={28} />
                </div>
                <div>
                  <h4>CrisisNet Response</h4>
                  <p>Optimized routing, triage, and resource allocation</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Stakeholders ──────────────────────────────────────── */}
      <section className="section section-alt" id="capabilities">
        <div className="container">
          <div className="section-header reveal">
            <span className="section-label">Who Uses CrisisNet</span>
            <h2>Built for the people who respond when disaster strikes</h2>
          </div>
          <div className="stakeholder-grid">
            <div className="stakeholder-card reveal reveal-delay-1" style={{'--stakeholder-color': '#3B82F6'}}>
              <span className="stakeholder-emoji">🏛️</span>
              <h4>NDMA / State Disaster Authority</h4>
              <p className="stakeholder-question">"Which zones need immediate evacuation?"</p>
              <p className="stakeholder-answer">Infection spread map with zone priority ranking — updated every simulation step. See exactly where the disease is heading.</p>
            </div>
            <div className="stakeholder-card reveal reveal-delay-2" style={{'--stakeholder-color': '#F59E0B'}}>
              <span className="stakeholder-emoji">🚛</span>
              <h4>Relief Coordinator (SDRF / Red Cross)</h4>
              <p className="stakeholder-question">"Which road can our trucks actually take?"</p>
              <p className="stakeholder-answer">Shortest path through the damaged road network — avoids blocked roads, finds alternate corridors using Dijkstra's algorithm.</p>
            </div>
            <div className="stakeholder-card reveal reveal-delay-3" style={{'--stakeholder-color': '#EF4444'}}>
              <span className="stakeholder-emoji">🏥</span>
              <h4>Hospital Administrator</h4>
              <p className="stakeholder-question">"When will the outbreak reach our facility?"</p>
              <p className="stakeholder-answer">BFS infection wave simulation predicts day-by-day spread — giving hospitals time to prepare surge capacity.</p>
            </div>
            <div className="stakeholder-card reveal reveal-delay-1" style={{'--stakeholder-color': '#10B981'}}>
              <span className="stakeholder-emoji">📦</span>
              <h4>NGO Supply Manager</h4>
              <p className="stakeholder-question">"What supplies fit on each relief truck?"</p>
              <p className="stakeholder-answer">0/1 Knapsack optimization loads maximum-value supplies within the truck's weight limit — no manual guesswork.</p>
            </div>
            <div className="stakeholder-card reveal reveal-delay-2" style={{'--stakeholder-color': '#8B5CF6'}}>
              <span className="stakeholder-emoji">🏕️</span>
              <h4>Shelter &amp; Camp Coordinator</h4>
              <p className="stakeholder-question">"Where do we place relief camps without overlapping zones?"</p>
              <p className="stakeholder-answer">Backtracking algorithm places shelters so every camp covers a unique area — no duplication, no gaps.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ── How It Works ──────────────────────────────────────── */}
      <section className="section" id="how-it-works">
        <div className="container">
          <div className="section-header reveal">
            <span className="section-label">How Coordinators Use It</span>
            <h2>From crisis alert to optimized action in minutes</h2>
            <p>No technical training needed — designed for field coordinators.</p>
          </div>
          <div className="steps-grid">
            {HOW_IT_WORKS.map((step, i) => (
              <div key={i} className={`step-card reveal reveal-delay-${i + 1}`}>
                <div className="step-number">{step.step}</div>
                <h4>{step.title}</h4>
                <p className="step-desc">{step.description}</p>
                <p className="step-detail">{step.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Algorithm Showcase ────────────────────────────────── */}
      <section className="section section-alt" id="algorithms">
        <div className="container">
          <div className="section-header reveal">
            <span className="section-label">Under the Hood</span>
            <h2>12 algorithms, each solving a real problem</h2>
            <p>Every algorithm has a practical purpose — no textbook exercises.</p>
          </div>
          <div className="algo-masonry reveal">
            {Object.entries(ALGORITHM_INFO).map(([key, algo]) => (
              <div key={key} className="algo-chip" style={{'--chip-color': algo.color}}>
                <div className="algo-chip-top">
                  <div className="algo-chip-icon" style={{color: algo.color}}>
                    <Icon name={algo.icon} size={18} />
                  </div>
                  <span className="algo-chip-category">{algo.category}</span>
                </div>
                <h4 className="algo-chip-name">{algo.name}</h4>
                <p className="algo-chip-desc">{algo.description}</p>
                <span className="algo-chip-complexity">{algo.complexity}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Tech Stack ────────────────────────────────────────── */}
      <section className="section" id="tech">
        <div className="container">
          <div className="section-header reveal">
            <span className="section-label">Technology</span>
            <h2>Production-grade architecture</h2>
            <p>Python backend computes, React frontend visualizes, WebSocket streams.</p>
          </div>
          <div className="tech-strip reveal">
            {TECH_STACK.map((tech, i) => (
              <div key={i} className="tech-pill">
                <span className="tech-dot" style={{background: tech.color}}></span>
                <span className="tech-pill-name">{tech.name}</span>
                <span className="tech-pill-role">{tech.category}</span>
              </div>
            ))}
          </div>
          <div className="arch-diagram reveal">
            <div className="arch-block arch-block-frontend">
              <span className="arch-block-label">Frontend</span>
              <span>React + Leaflet + Recharts</span>
            </div>
            <div className="arch-arrow">
              <svg width="40" height="24" viewBox="0 0 40 24" fill="none">
                <path d="M0 12h36M30 6l6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
              <span>WebSocket</span>
              <svg width="40" height="24" viewBox="0 0 40 24" fill="none" style={{transform: 'scaleX(-1)'}}>
                <path d="M0 12h36M30 6l6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            <div className="arch-block arch-block-backend">
              <span className="arch-block-label">Backend</span>
              <span>FastAPI + NetworkX + OSMnx</span>
            </div>
          </div>
        </div>
      </section>

      {/* ── CTA ───────────────────────────────────────────────── */}
      <section className="section section-alt cta-section">
        <div className="container">
          <div className="cta-content reveal">
            <h2>See your city's response plan</h2>
            <p>Pick any Indian city, set the crisis parameters, and get an optimized response plan in seconds.</p>
            <Link to="/simulate" className="btn btn-lg btn-accent">
              Open Simulation
              <Icon name="arrowRight" size={16} />
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  )
}
