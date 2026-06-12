import { Link } from 'react-router-dom'
import Icon from './Icon'
import './Footer.css'

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-brand">
            <div className="footer-logo">
              <Icon name="globe" size={20} />
              <span className="footer-title">CrisisNet</span>
            </div>
            <p className="footer-desc">
              Real-time crisis response optimization platform. Models epidemic
              spread and disaster logistics on actual city road networks.
            </p>
          </div>

          <div className="footer-col">
            <h4 className="footer-heading">Platform</h4>
            <Link to="/">Overview</Link>
            <Link to="/simulate">Simulation</Link>
            <Link to="/benchmark">Benchmarks</Link>
            <Link to="/about">About</Link>
          </div>

          <div className="footer-col">
            <h4 className="footer-heading">Capabilities</h4>
            <span>Epidemic Modeling</span>
            <span>Relief Routing</span>
            <span>Resource Optimization</span>
            <span>Performance Analytics</span>
          </div>

          <div className="footer-col">
            <h4 className="footer-heading">Resources</h4>
            <a href="https://github.com/MohithGowda2807/CrisisNet" target="_blank" rel="noopener noreferrer">
              Source Code
            </a>
            <a href="http://localhost:8000/docs" target="_blank" rel="noopener noreferrer">
              API Reference
            </a>
          </div>
        </div>

        <div className="footer-bottom">
          <p>Built by Mohith S D Gowda — RV College of Engineering, Bangalore</p>
        </div>
      </div>
    </footer>
  )
}
