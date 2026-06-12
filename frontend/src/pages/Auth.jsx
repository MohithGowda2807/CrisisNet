import { useState, useContext } from 'react'
import { useNavigate } from 'react-router-dom'
import { AuthContext } from '../context/AuthContext'
import Icon from '../components/Icon'
import Footer from '../components/Footer'
import './Auth.css'

// Indian phone: optional +91 prefix, then 10 digits starting with 6-9
const INDIAN_PHONE_RE = /^(?:\+91[-\s]?|91[-\s]?)?[6-9]\d{9}$/

function validateForm(formData, isLogin) {
  const errors = {}

  if (!formData.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
    errors.email = 'Enter a valid email address.'
  }

  if (!formData.password || formData.password.length < 6) {
    errors.password = 'Password must be at least 6 characters.'
  }

  if (!isLogin) {
    if (!formData.name || formData.name.trim().length < 2) {
      errors.name = 'Enter your full name (at least 2 characters).'
    }

    if (!formData.phone || !INDIAN_PHONE_RE.test(formData.phone.trim())) {
      errors.phone = 'Enter a valid 10-digit Indian phone number (e.g. 9876543210 or +919876543210).'
    }
  }

  return errors
}

function extractErrorMessage(err) {
  if (!err.response) {
    return 'Cannot connect to server. Please check that the backend is running.'
  }
  const detail = err.response?.data?.detail
  if (!detail) return `Server error (${err.response.status}). Please try again.`
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) return detail.map(d => d.msg || JSON.stringify(d)).join(', ')
  return JSON.stringify(detail)
}

export default function Auth() {
  const [isLogin, setIsLogin] = useState(true)
  const [formData, setFormData] = useState({
    email: '', password: '', name: '', phone: '', role: 'public'
  })
  const [fieldErrors, setFieldErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [loading, setLoading] = useState(false)
  const { login, register } = useContext(AuthContext)
  const navigate = useNavigate()

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value })
    // Clear specific field error on change
    if (fieldErrors[e.target.name]) {
      setFieldErrors({ ...fieldErrors, [e.target.name]: '' })
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setServerError('')

    // Client-side validation
    const errors = validateForm(formData, isLogin)
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      return
    }
    setFieldErrors({})
    setLoading(true)

    try {
      let user
      if (isLogin) {
        user = await login(formData.email, formData.password)
      } else {
        user = await register(formData)
      }

      if (user.role === 'govt') {
        navigate('/govt')
      } else {
        navigate('/public')
      }
    } catch (err) {
      setServerError(extractErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  const switchMode = () => {
    setIsLogin(!isLogin)
    setFieldErrors({})
    setServerError('')
  }

  return (
    <div className="auth-page">
      <div className="auth-container">
        <div className="auth-header">
          <div className="auth-icon">
            <Icon name={isLogin ? 'shield' : 'users'} size={32} />
          </div>
          <h2>{isLogin ? 'Welcome Back' : 'Create Account'}</h2>
          <p>{isLogin ? 'Sign in to access your dashboard' : 'Join CrisisNet to request or provide help'}</p>
        </div>

        {serverError && (
          <div className="auth-error">
            <Icon name="alert" size={16} />
            <span>{serverError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form" noValidate>
          {!isLogin && (
            <>
              <div className="form-group">
                <label>Full Name *</label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="e.g. Mohit Kumar"
                  className={fieldErrors.name ? 'input-error' : ''}
                />
                {fieldErrors.name && <span className="field-error">{fieldErrors.name}</span>}
              </div>

              <div className="form-group">
                <label>Indian Mobile Number *</label>
                <input
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  placeholder="e.g. 9876543210"
                  className={fieldErrors.phone ? 'input-error' : ''}
                />
                {fieldErrors.phone && <span className="field-error">{fieldErrors.phone}</span>}
              </div>

              <div className="form-group">
                <label>Account Type *</label>
                <select name="role" value={formData.role} onChange={handleChange}>
                  <option value="public">🧑‍🤝‍🧑 Citizen (Request Help)</option>
                  <option value="govt">🛡️ Government / NDRF (Provide Help)</option>
                </select>
              </div>
            </>
          )}

          <div className="form-group">
            <label>Email Address *</label>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="you@example.com"
              className={fieldErrors.email ? 'input-error' : ''}
            />
            {fieldErrors.email && <span className="field-error">{fieldErrors.email}</span>}
          </div>

          <div className="form-group">
            <label>Password *</label>
            <input
              type="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              placeholder="At least 6 characters"
              className={fieldErrors.password ? 'input-error' : ''}
            />
            {fieldErrors.password && <span className="field-error">{fieldErrors.password}</span>}
          </div>

          <button type="submit" className="btn btn-primary auth-submit" disabled={loading}>
            {loading ? 'Processing...' : (isLogin ? 'Sign In' : 'Create Account')}
          </button>
        </form>

        <div className="auth-toggle">
          {isLogin ? "Don't have an account? " : 'Already have an account? '}
          <button type="button" className="btn-link" onClick={switchMode}>
            {isLogin ? 'Sign Up' : 'Log In'}
          </button>
        </div>
      </div>
      <Footer />
    </div>
  )
}
