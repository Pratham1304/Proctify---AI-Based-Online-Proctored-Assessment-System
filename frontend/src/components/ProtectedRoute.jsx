import { Navigate, useLocation } from "react-router-dom"
import { useAuth } from "../context/AuthContext"

// ── Spinner shown while auth state is loading ─────────────────────────────────
function AuthLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center"
      style={{ background: "#050d1a" }}>
      <div className="flex flex-col items-center gap-4">
        <div className="w-10 h-10 border-2 border-cyan-400/20 border-t-cyan-400 rounded-full animate-spin" />
        <p className="text-xs font-mono uppercase tracking-widest text-white/30">Verifying session...</p>
      </div>
    </div>
  )
}

// ── Require any logged-in user ────────────────────────────────────────────────
export function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <AuthLoader />
  if (!user)   return <Navigate to="/" state={{ from: location }} replace />

  return children
}

// ── Require candidate role ────────────────────────────────────────────────────
export function CandidateRoute({ children }) {
  const { user, loading, isCandidate } = useAuth()
  const location = useLocation()

  if (loading)     return <AuthLoader />
  if (!user)       return <Navigate to="/" state={{ from: location }} replace />
  if (!isCandidate) return <Navigate to="/examiner/dashboard" replace />

  return children
}

// ── Require examiner or admin role ────────────────────────────────────────────
export function ExaminerRoute({ children }) {
  const { user, loading, isExaminer } = useAuth()
  const location = useLocation()

  if (loading)     return <AuthLoader />
  if (!user)       return <Navigate to="/" state={{ from: location }} replace />
  if (!isExaminer) return <Navigate to="/dashboard" replace />

  return children
}

// ── Require admin role ───────────────────────────────────────────────────────
export function AdminRoute({ children }) {
  const { user, loading, isAdmin } = useAuth()
  const location = useLocation()

  if (loading)  return <AuthLoader />
  if (!user)    return <Navigate to="/" state={{ from: location }} replace />
  if (!isAdmin) return <Navigate to={user.role === "candidate" ? "/dashboard" : "/examiner/dashboard"} replace />

  return children
}
