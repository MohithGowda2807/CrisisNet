import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import Navbar from './components/Navbar'
import Landing from './pages/Landing'
import Simulate from './pages/Simulate'
import Benchmark from './pages/Benchmark'
import About from './pages/About'
import { AuthProvider } from './context/AuthContext'
import Auth from './pages/Auth'
import PublicDashboard from './pages/PublicDashboard'
import GovtDashboard from './pages/GovtDashboard'
import './index.css'

function App() {
  return (
    <AuthProvider>
      <Router>
        <Navbar />
        <main>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/public" element={<PublicDashboard />} />
            <Route path="/govt" element={<GovtDashboard />} />
            <Route path="/simulate" element={<Simulate />} />
            <Route path="/benchmark" element={<Benchmark />} />
            <Route path="/about" element={<About />} />
          </Routes>
        </main>
      </Router>
    </AuthProvider>
  )
}

export default App
