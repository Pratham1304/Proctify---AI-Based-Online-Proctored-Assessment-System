import { createContext, useContext, useState, useEffect, useCallback } from "react"
import api from "../api/client"

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser]       = useState(null)
  const [loading, setLoading] = useState(true) // true on first load while we verify token

  // ── On app load: restore user from localStorage ───────────────────────────
  useEffect(() => {
    const token = localStorage.getItem("access_token")
    const saved = localStorage.getItem("user")

    if (token && saved) {
      try {
        setUser(JSON.parse(saved))
        // Silently verify token is still valid
        api.get("/auth/me")
          .then(res => setUser(res.data))
          .catch(() => clearAuth())
          .finally(() => setLoading(false))
      } catch {
        clearAuth()
        setLoading(false)
      }
    } else {
      setLoading(false)
    }
  }, [])

  const clearAuth = () => {
    localStorage.removeItem("access_token")
    localStorage.removeItem("refresh_token")
    localStorage.removeItem("user")
    setUser(null)
  }

  const saveAuth = (data) => {
    localStorage.setItem("access_token",  data.access_token)
    localStorage.setItem("refresh_token", data.refresh_token)
    localStorage.setItem("user", JSON.stringify(data.user))
    setUser(data.user)
  }

 const login = useCallback(async (email, password) => {
  // Step 1: get tokens
  const res = await api.post("/auth/login", { email, password })
  localStorage.setItem("access_token", res.data.access_token)
  localStorage.setItem("refresh_token", res.data.refresh_token)
  
  // Step 2: fetch user profile
  const meRes = await api.get("/auth/me")
  const user = meRes.data
  localStorage.setItem("user", JSON.stringify(user))
  setUser(user)
  return user
}, [])

const register = useCallback(async (email, full_name, password, role = "candidate") => {
  // Step 1: create account
  await api.post("/auth/register", { email, full_name, password, role })
  
  // Step 2: login to get tokens + user
  return login(email, password)
}, [login])

  // ── LOGOUT ────────────────────────────────────────────────────────────────
  const logout = useCallback(async () => {
    try { await api.post("/auth/logout") } catch {}
    clearAuth()
  }, [])

  // ── HELPERS ───────────────────────────────────────────────────────────────
  const isCandidate = user?.role === "candidate"
  const isExaminer  = user?.role === "examiner" || user?.role === "admin"
  const isAdmin     = user?.role === "admin"

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, isCandidate, isExaminer, isAdmin }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>")
  return ctx
}
