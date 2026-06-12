import { useState, useEffect, useContext } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AuthContext } from '../context/AuthContext'
import Icon from './Icon'
import './Navbar.css'

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const { user, logout } = useContext(AuthContext)

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20)
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  useEffect(() => {
    setMobileOpen(false)
  }, [location])

  const navLinks = [
    { path: '/', label: 'Overview' },
    { path: '/simulate', label: 'Simulation' },
    { path: '/benchmark', label: 'Benchmarks' },
    { path: '/about', label: 'About' },
  ]
  
  if (user?.role === 'public') {
    navLinks.push({ path: '/public', label: 'Dashboard' })
  } else if (user?.role === 'govt') {
    navLinks.push({ path: '/govt', label: 'Command Center' })
  }

  return (
    <header className={`navbar ${scrolled ? 'navbar-scrolled' : ''}`}>
      <div className="navbar-inner container">
        <Link to="/" className="navbar-brand">
          <div className="navbar-logo-icon">
            <Icon name="globe" size={20} />
          </div>
          <span className="navbar-title">CrisisNet</span>
        </Link>

        <nav className={`navbar-nav ${mobileOpen ? 'navbar-nav-open' : ''}`}>
          {navLinks.map((link) => (
            <Link
              key={link.path}
              to={link.path}
              className={`navbar-link ${location.pathname === link.path ? 'navbar-link-active' : ''}`}
            >
              {link.label}
            </Link>
          ))}
          {user ? (
            <div className="navbar-user-actions">
              <span className="navbar-username">{user.name}</span>
              <button 
                onClick={() => { logout(); navigate('/'); }} 
                className="btn btn-sm btn-secondary"
              >
                Logout
              </button>
            </div>
          ) : (
            <Link to="/auth" className="btn btn-sm btn-primary navbar-cta">
              <Icon name="shield" size={15} />
              Login / Register
            </Link>
          )}
        </nav>

        <button
          className="navbar-toggle"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label="Toggle navigation"
        >
          <span className={`hamburger ${mobileOpen ? 'hamburger-active' : ''}`}>
            <span></span>
            <span></span>
            <span></span>
          </span>
        </button>
      </div>
    </header>
  )
}
