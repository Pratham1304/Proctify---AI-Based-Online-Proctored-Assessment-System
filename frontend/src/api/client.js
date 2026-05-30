import axios from "axios"

const api = axios.create({
  baseURL: "http://localhost:8000/api",
  headers: { "Content-Type": "application/json" },
  timeout: 30000,
})

// ── REQUEST: attach access token ──────────────────────────────────────────────
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("access_token")
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// ── RESPONSE: auto-refresh on 401 ────────────────────────────────────────────
let isRefreshing = false
let failedQueue  = []

const processQueue = (error, token = null) => {
  failedQueue.forEach(prom => error ? prom.reject(error) : prom.resolve(token))
  failedQueue = []
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config

    // If 401 and not already retried and not the refresh endpoint itself
    if (error.response?.status === 401 && !original._retry && !original.url?.includes("/auth/refresh")) {
      if (isRefreshing) {
        // Queue this request until refresh completes
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject })
        }).then(token => {
          original.headers.Authorization = `Bearer ${token}`
          return api(original)
        })
      }

      original._retry = true
      isRefreshing    = true

      const refreshToken = localStorage.getItem("refresh_token")

      if (!refreshToken) {
        // No refresh token — force logout
        localStorage.clear()
        window.location.href = "/"
        return Promise.reject(error)
      }

      try {
        const res = await axios.post("http://localhost:8000/api/auth/refresh", {  // ← add /v1
          refresh_token: refreshToken,
        })

        const { access_token, refresh_token } = res.data
        localStorage.setItem("access_token",  access_token)
        localStorage.setItem("refresh_token", refresh_token)

        api.defaults.headers.common.Authorization = `Bearer ${access_token}`
        processQueue(null, access_token)

        original.headers.Authorization = `Bearer ${access_token}`
        return api(original)
      } catch (refreshError) {
        processQueue(refreshError, null)
        localStorage.clear()
        window.location.href = "/"
        return Promise.reject(refreshError)
      } finally {
        isRefreshing = false
      }
    }

    return Promise.reject(error)
  }
)

export default api
