import { Navigate, Route, Routes, NavLink, useLocation } from 'react-router-dom'
import MapPage from './pages/MapPage'
import IncidentsPage from './pages/IncidentsPage'
import ChatbotPage from './pages/ChatbotPage'
import AnalyticsPage from './pages/AnalyticsPage'
import { useIncidentStore } from './store/incidentStore'
import { HeroHighlight } from './components/HeroHighlight'
import { 
  AlertTriangle, 
  Globe, 
  ClipboardList, 
  Bot, 
  BarChart3,
  Home,
  Users,
  Megaphone
} from 'lucide-react'
import SheltersPage from './pages/SheltersPage'
import VolunteersPage from './pages/VolunteersPage'
import AlertsPage from './pages/AlertsPage'
import BroadcastCenter from './pages/BroadcastCenter'
import ShelterOperatorPortal from './pages/ShelterOperatorPortal'
import LoginPage from './pages/LoginPage'
import { AuthProvider, useAuth } from './context/AuthContext'

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="min-h-screen flex items-center justify-center bg-slate-900 text-white">Loading Auth...</div>
  if (!user) return <Navigate to="/login" replace />
  return <>{children}</>
}

function Sidebar() {
  const highSeverityCount = useIncidentStore((s) => s.highSeverityCount)

  const linkBase =
    'flex items-center px-4 py-3 mb-2 rounded-lg text-sm font-medium transition-all duration-200 gap-3'
  const inactive = 'text-slate-400 hover:bg-slate-800 hover:text-white'
  const active = 'bg-blue-600 text-white shadow-md'

  return (
    <div className="w-64 bg-slate-900 text-white flex flex-col min-h-screen shadow-2xl z-10">
      <div className="px-6 py-6 border-b border-slate-800">
        <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
          <AlertTriangle className="text-red-500 w-6 h-6" /> CrisisAI
        </h1>
        <div className="text-xs text-slate-400 mt-1 tracking-wider uppercase font-semibold">
          Authority Dashboard
        </div>
      </div>

      <nav className="flex-1 px-4 py-6 overflow-y-auto">
        <NavLink
          to="/map"
          className={({ isActive }) => `${linkBase} ${isActive ? active : inactive}`}
        >
          <Globe className="w-5 h-5" /> Live Map
        </NavLink>

        <NavLink
          to="/incidents"
          className={({ isActive }) => `${linkBase} ${isActive ? active : inactive}`}
        >
          <ClipboardList className="w-5 h-5" /> Incidents Table
          {highSeverityCount > 0 && (
            <span className="ml-auto inline-flex items-center justify-center rounded-full bg-red-500 text-white text-[10px] font-bold px-2 py-0.5 animate-pulse">
              {highSeverityCount}
            </span>
          )}
        </NavLink>

        <NavLink
          to="/chatbot"
          className={({ isActive }) => `${linkBase} ${isActive ? active : inactive}`}
        >
          <Bot className="w-5 h-5" /> AI Chatbot
        </NavLink>

        <NavLink
          to="/shelters"
          className={({ isActive }) => `${linkBase} ${isActive ? active : inactive}`}
        >
          <Home className="w-5 h-5" /> Shelters
        </NavLink>

        <NavLink
          to="/volunteers"
          className={({ isActive }) => `${linkBase} ${isActive ? active : inactive}`}
        >
          <Users className="w-5 h-5" /> Volunteers
        </NavLink>

        <NavLink
          to="/alerts"
          className={({ isActive }) => `${linkBase} ${isActive ? active : inactive}`}
        >
          <Megaphone className="w-5 h-5" /> Alerts
        </NavLink>

        <NavLink
          to="/broadcast"
          className={({ isActive }) => `${linkBase} ${isActive ? active : inactive}`}
        >
          <Users className="w-5 h-5" /> Dispatch Tasks
        </NavLink>

        <NavLink
          to="/analytics"
          className={({ isActive }) => `${linkBase} ${isActive ? active : inactive}`}
        >
          <BarChart3 className="w-5 h-5" /> Analytics
        </NavLink>
      </nav>

      <div className="px-6 py-4 text-xs text-slate-500 border-t border-slate-800 bg-slate-950">
        Google Solution Challenge 2026
      </div>
    </div>
  )
}

export default function App() {
  const location = useLocation()
  const isOperatorPortal = location.pathname.startsWith('/operator')
  const isLoginPage = location.pathname === '/login'

  return (
    <AuthProvider>
      <div className="flex min-h-screen bg-white font-sans text-slate-900 overflow-hidden">
        {!isOperatorPortal && !isLoginPage && <Sidebar />}
        <HeroHighlight
          containerClassName="flex-1 h-screen overflow-y-auto !justify-start !items-start"
          className="w-full h-full"
        >
          <main className="w-full h-full">
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/operator/:id" element={<ShelterOperatorPortal />} />
              <Route path="/map" element={<ProtectedRoute><MapPage /></ProtectedRoute>} />
              <Route path="/incidents" element={<ProtectedRoute><IncidentsPage /></ProtectedRoute>} />
              <Route path="/chatbot" element={<ProtectedRoute><ChatbotPage /></ProtectedRoute>} />
              <Route path="/analytics" element={<ProtectedRoute><AnalyticsPage /></ProtectedRoute>} />
              <Route path="/shelters" element={<ProtectedRoute><SheltersPage /></ProtectedRoute>} />
              <Route path="/volunteers" element={<ProtectedRoute><VolunteersPage /></ProtectedRoute>} />
              <Route path="/alerts" element={<ProtectedRoute><AlertsPage /></ProtectedRoute>} />
              <Route path="/broadcast" element={<ProtectedRoute><BroadcastCenter /></ProtectedRoute>} />
              <Route path="/" element={<Navigate to="/map" replace />} />
            </Routes>
          </main>
        </HeroHighlight>
      </div>
    </AuthProvider>
  )
}