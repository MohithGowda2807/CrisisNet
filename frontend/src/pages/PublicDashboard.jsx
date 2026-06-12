import { useState, useEffect, useContext } from 'react'
import { AuthContext } from '../context/AuthContext'
import { API_BASE_URL } from '../utils/api'
import axios from 'axios'
import Icon from '../components/Icon'
import Footer from '../components/Footer'
import './PublicDashboard.css'

export default function PublicDashboard() {
  const { user } = useContext(AuthContext)
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [sosMode, setSosMode] = useState(false)
  const [formData, setFormData] = useState({
    lat: 12.9716,
    lng: 77.5946,
    address: '',
    description: '',
  })
  const [submitting, setSubmitting] = useState(false)
  const [submitSuccess, setSubmitSuccess] = useState(false)
  const [submitError, setSubmitError] = useState('')

  const fetchRequests = async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/saas/my-requests`)
      setRequests(res.data)
    } catch (err) {
      console.error('Failed to load requests:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchRequests()
    const interval = setInterval(fetchRequests, 10000)
    return () => clearInterval(interval)
  }, [])

  const handleSubmitSOS = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    setSubmitError('')
    setSubmitSuccess(false)

    try {
      await axios.post(`${API_BASE_URL}/saas/sos`, formData)
      setSubmitSuccess(true)
      setSosMode(false)
      setFormData({ lat: 12.9716, lng: 77.5946, address: '', description: '' })
      fetchRequests()
      // Auto-clear success after 5s
      setTimeout(() => setSubmitSuccess(false), 5000)
    } catch (err) {
      const detail = err.response?.data?.detail || err.message || 'Failed to submit SOS'
      setSubmitError(typeof detail === 'string' ? detail : JSON.stringify(detail))
    } finally {
      setSubmitting(false)
    }
  }

  const getStatusBadge = (status) => {
    if (status === 'pending')
      return <span className="status-badge status-pending">🟡 Pending</span>
    if (status === 'dispatched')
      return <span className="status-badge status-dispatched">🚒 Rescue Dispatched</span>
    if (status === 'in_progress')
      return <span className="status-badge status-in_progress">🚧 Under Progress</span>
    if (status === 'resolved')
      return <span className="status-badge status-resolved">✅ Resolved</span>
  }

  return (
    <div className="dashboard-page">
      <div className="dashboard-container">

        {/* Header */}
        <div className="dashboard-header">
          <div className="dashboard-title-row">
            <div>
              <h2>Welcome, {user?.name} 👋</h2>
              <p className="dashboard-sub">Public Citizen Dashboard — Stay safe. Help is one tap away.</p>
            </div>
            <div className="dashboard-user-info">
              <span className="dashboard-email">✉ {user?.email}</span>
            </div>
          </div>
        </div>

        {/* Success banner */}
        {submitSuccess && (
          <div className="sos-success-banner">
            <Icon name="shield" size={18} />
            <div>
              <strong>SOS Submitted Successfully!</strong>
              <p>Your emergency request has been received. NDRF teams have been notified and are responding.</p>
            </div>
          </div>
        )}

        {/* SOS Button */}
        <div className="dashboard-actions">
          <button
            className={`btn-sos-main ${sosMode ? 'btn-sos-cancel' : ''}`}
            onClick={() => { setSosMode(!sosMode); setSubmitError('') }}
          >
            <Icon name="alert" size={22} />
            {sosMode ? 'Cancel SOS' : '🚨 Emergency SOS Request'}
          </button>
          {!sosMode && (
            <p className="sos-hint">Tap to send an emergency request to NDRF command center immediately.</p>
          )}
        </div>

        {/* SOS Form */}
        {sosMode && (
          <div className="sos-form-card">
            <div className="sos-form-header">
              <span className="sos-form-pulse" />
              <div>
                <h3>Submit Emergency Request</h3>
                <p>Your request will be transmitted instantly to all NDRF command staff with your full details.</p>
              </div>
            </div>

            {/* Pre-fill citizen info (read-only display) */}
            <div className="sos-citizen-preview">
              <div className="preview-row"><span>Name</span><strong>{user?.name}</strong></div>
              <div className="preview-row"><span>Email</span><strong>{user?.email}</strong></div>
              <div className="preview-row"><span>Phone</span><strong>{user?.phone || 'Not provided'}</strong></div>
            </div>

            {submitError && (
              <div className="sos-form-error">
                <Icon name="alert" size={14} />
                {submitError}
              </div>
            )}

            <form onSubmit={handleSubmitSOS}>
              <div className="form-group">
                <label>Current Address / Landmark <span className="req-star">*</span></label>
                <input
                  type="text"
                  required
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  placeholder="e.g. Near Koramangala Water Tank, Bengaluru"
                />
              </div>
              <div className="form-group">
                <label>Emergency Description <span className="req-star">*</span></label>
                <textarea
                  required
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Describe your situation — flooding, fire, trapped, medical emergency, etc."
                  rows={3}
                />
              </div>
              <div className="form-group form-group-row">
                <div>
                  <label>Latitude</label>
                  <input
                    type="number"
                    step="any"
                    value={formData.lat}
                    onChange={(e) => setFormData({ ...formData, lat: parseFloat(e.target.value) })}
                  />
                </div>
                <div>
                  <label>Longitude</label>
                  <input
                    type="number"
                    step="any"
                    value={formData.lng}
                    onChange={(e) => setFormData({ ...formData, lng: parseFloat(e.target.value) })}
                  />
                </div>
              </div>
              <button type="submit" className="btn-sos-submit" disabled={submitting}>
                {submitting ? (
                  <><span className="spinner" /> Transmitting to NDRF…</>
                ) : (
                  <><Icon name="alert" size={16} /> Send SOS Now</>
                )}
              </button>
            </form>
          </div>
        )}

        {/* Requests list */}
        <div className="requests-section">
          <div className="requests-section-header">
            <h3>Your Rescue Requests</h3>
            <span className="badge badge-blue">{requests.length} total</span>
          </div>

          {loading ? (
            <div className="requests-loading">
              <span className="spinner-dark" /> Loading your requests…
            </div>
          ) : requests.length === 0 ? (
            <div className="empty-state">
              <Icon name="shield" size={48} />
              <p>No active emergency requests. Stay safe!</p>
            </div>
          ) : (
            <div className="requests-list">
              {requests.map(req => (
                <div key={req.id} className={`request-card status-${req.status}`}>
                  <div className="req-header">
                    <span className="req-id">#{req.id}</span>
                    <span className="req-date">
                      {req.created_at ? new Date(req.created_at).toLocaleString() : '—'}
                    </span>
                    {getStatusBadge(req.status)}
                  </div>
                  <div className="req-body">
                    <div className="req-detail-row">
                      <Icon name="map" size={13} />
                      <strong>Location:</strong> {req.address}
                    </div>
                    <div className="req-detail-row">
                      <Icon name="alert" size={13} />
                      <strong>Details:</strong> {req.description}
                    </div>
                  </div>
                  {req.status === 'dispatched' && (
                    <div className="req-dispatched-note">
                      🚒 NDRF team is on the way. Estimated arrival: ~12 minutes. Stay calm.
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      <Footer />
    </div>
  )
}
