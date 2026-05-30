import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { motion, AnimatePresence } from "framer-motion"
import { useAuth } from "../context/AuthContext"

// ── DESIGN TOKENS ─────────────────────────────────────────────────────────────
const T = {
  navy:      "#1B2D4F",
  navyLight: "#243D6B",
  ink:       "#1A1A1A",
  inkMid:    "#4A4A4A",
  inkLight:  "#7A7A7A",
  rule:      "#E2DED8",
  ruleLight: "#F0EDE8",
  parchment: "#F8F7F4",
  white:     "#FFFFFF",
  amber:     "#D4760A",
  amberLight:"#FDF3E3",
  green:     "#1A6641",
  greenLight:"#E8F4EE",
  red:       "#B83232",
  redLight:  "#FAE8E8",
}

// ── ICONS ─────────────────────────────────────────────────────────────────────
const ShieldIcon = ({ size = 16, color = "currentColor" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
  </svg>
)
const CheckIcon = ({ size = 14, color = "currentColor" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12" />
  </svg>
)
const EyeIcon = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" />
  </svg>
)
const EyeOffIcon = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" /><line x1="1" y1="1" x2="23" y2="23" />
  </svg>
)
const LockIcon = ({ size = 12 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </svg>
)
const CameraIcon = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>
  </svg>
)
const ClockIcon = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
  </svg>
)
const BarIcon = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>
  </svg>
)
const LayersIcon = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>
  </svg>
)
const UsersIcon = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>
    <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>
  </svg>
)
const FileIcon = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>
  </svg>
)
const BuildingIcon = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <rect x="4" y="2" width="16" height="20" rx="2" ry="2"/><line x1="8" y1="6" x2="16" y2="6"/><line x1="8" y1="10" x2="16" y2="10"/><line x1="8" y1="14" x2="16" y2="14"/>
  </svg>
)
const GraduationIcon = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17v5l10-5 10 5v-5"/><path d="M2 12v5"/>
  </svg>
)
const BriefcaseIcon = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>
  </svg>
)
const BadgeIcon = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="8" r="4"/><path d="M5.5 14.5L8 17l-2.5 2.5L8 22l4-4 4 4 2.5-2.5L16 17l2.5-2.5L16 12l-4 4-4-4-2.5 2.5z"/>
  </svg>
)

// ── FEATURES ──────────────────────────────────────────────────────────────────
const features = [
  { Icon: CameraIcon,  num: "01", title: "AI Proctoring",      desc: "Real-time face detection, presence verification, and automated snapshot capture at randomized intervals." },
  { Icon: ClockIcon,   num: "02", title: "Server‑Controlled Timer", desc: "Exam timers run entirely server‑side, persisting across browser refreshes and auto‑submitting on timeout." },
  { Icon: BarIcon,     num: "03", title: "Suspicion Scoring",  desc: "Composite risk score derived from tab switches, face anomalies, window blur events, and keystroke analysis." },
  { Icon: LayersIcon,  num: "04", title: "Question Randomization",  desc: "Unique question sets drawn from configurable banks. Order and selection vary per candidate." },
  { Icon: UsersIcon,   num: "05", title: "Live Admin Dashboard",    desc: "Real‑time oversight of active sessions with risk levels, flag queues, and instant intervention." },
  { Icon: FileIcon,    num: "06", title: "Audit Logs",     desc: "Every candidate action is timestamped and stored. Full session replay available for post‑exam review." },
]

// ── USE CASES ─────────────────────────────────────────────────────────────────
const useCases = [
  { Icon: GraduationIcon, title: "Educational Institutions", desc: "Universities and colleges conducting secure, scalable examinations." },
  { Icon: BadgeIcon,      title: "Certification Bodies",     desc: "Professional certifications requiring tamper‑proof, proctored assessments." },
  { Icon: BriefcaseIcon,  title: "Corporate Training",       desc: "Internal certification and skills evaluation for employees." },
  { Icon: UsersIcon,      title: "Recruitment",              desc: "Pre‑employment screening and technical assessments for candidates." },
]

// ── PROCTORING PREVIEW ────────────────────────────────────────────────────────
const ProctoringPreview = () => {
  const events = [
    { time: "14:23:01", event: "Session started", type: "ok" },
    { time: "14:31:44", event: "Tab switch detected", type: "warn" },
    { time: "14:38:22", event: "Face confirmed in frame", type: "ok" },
    { time: "14:41:09", event: "Window blur event", type: "warn" },
    { time: "14:52:17", event: "Snapshot captured", type: "ok" },
  ]
  return (
    <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      style={{ background: T.white, border: `1px solid ${T.rule}`, borderRadius: 4, overflow: "hidden", boxShadow: "0 1px 3px rgba(0,0,0,0.05), 0 8px 32px rgba(0,0,0,0.04)" }}>

      {/* Header */}
      <div style={{ background: T.navy, padding: "12px 18px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <ShieldIcon size={14} color="rgba(255,255,255,0.6)" />
          <span style={{ fontFamily: "IBM Plex Sans", fontSize: 11, fontWeight: 500, color: "rgba(255,255,255,0.7)", letterSpacing: "0.08em", textTransform: "uppercase" }}>Proctoring Monitor</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <motion.div style={{ width: 6, height: 6, borderRadius: "50%", background: "#4ADE80" }}
            animate={{ opacity: [1, 0.3, 1] }} transition={{ duration: 2.5, repeat: Infinity }} />
          <span style={{ fontFamily: "IBM Plex Mono", fontSize: 10, color: "#4ADE80", letterSpacing: "0.08em" }}>LIVE</span>
        </div>
      </div>

      <div style={{ padding: 18 }}>
        {/* Camera */}
        <div style={{ background: "#0D1B2A", borderRadius: 3, aspectRatio: "16/9", marginBottom: 14, position: "relative", overflow: "hidden", border: "1px solid rgba(255,255,255,0.04)" }}>
          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <motion.div animate={{ x: [0, 5, -4, 0], y: [0, -3, 3, 0] }} transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
              style={{ width: 64, height: 86, border: "1.5px solid rgba(74,222,128,0.7)", borderRadius: 2, position: "relative" }}>
              {[[{top:-2,left:-2},{borderTop:"2px solid #4ADE80",borderLeft:"2px solid #4ADE80"}],[{top:-2,right:-2},{borderTop:"2px solid #4ADE80",borderRight:"2px solid #4ADE80"}],[{bottom:-2,left:-2},{borderBottom:"2px solid #4ADE80",borderLeft:"2px solid #4ADE80"}],[{bottom:-2,right:-2},{borderBottom:"2px solid #4ADE80",borderRight:"2px solid #4ADE80"}]].map(([pos,border],i) => (
                <div key={i} style={{ position:"absolute", width:10, height:10, ...pos, ...border }} />
              ))}
              <div style={{ position:"absolute", bottom:-18, left:"50%", transform:"translateX(-50%)", whiteSpace:"nowrap", fontFamily:"IBM Plex Mono", fontSize:8, color:"#4ADE80", letterSpacing:"0.1em" }}>FACE DETECTED</div>
            </motion.div>
          </div>
          <motion.div style={{ position:"absolute", left:0, right:0, height:1, background:"linear-gradient(90deg, transparent, rgba(74,222,128,0.25), transparent)", pointerEvents:"none" }}
            animate={{ top:["0%","100%"] }} transition={{ duration:4, repeat:Infinity, ease:"linear" }} />
        </div>

        {/* Metrics */}
        <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:8, marginBottom:14 }}>
          {[{label:"Face",value:"Detected",color:T.green,bg:T.greenLight},{label:"Tab Switches",value:"02",color:T.amber,bg:T.amberLight},{label:"Risk",value:"Low",color:T.green,bg:T.greenLight}].map(m => (
            <div key={m.label} style={{ background:m.bg, borderRadius:3, padding:"7px 9px", border:`1px solid ${m.color}22` }}>
              <div style={{ fontFamily:"IBM Plex Sans", fontSize:9, fontWeight:500, color:T.inkLight, textTransform:"uppercase", letterSpacing:"0.07em", marginBottom:2 }}>{m.label}</div>
              <div style={{ fontFamily:"IBM Plex Mono", fontSize:12, fontWeight:600, color:m.color }}>{m.value}</div>
            </div>
          ))}
        </div>

        {/* Score bar */}
        <div style={{ marginBottom:14 }}>
          <div style={{ display:"flex", justifyContent:"space-between", marginBottom:5 }}>
            <span style={{ fontFamily:"IBM Plex Sans", fontSize:10, fontWeight:500, color:T.inkLight, textTransform:"uppercase", letterSpacing:"0.07em" }}>Suspicion Score</span>
            <span style={{ fontFamily:"IBM Plex Mono", fontSize:11, fontWeight:600, color:T.green }}>12%</span>
          </div>
          <div style={{ height:4, background:T.ruleLight, borderRadius:2, overflow:"hidden" }}>
            <motion.div style={{ height:"100%", background:T.green, borderRadius:2 }}
              initial={{ width:"0%" }} whileInView={{ width:"12%" }} viewport={{ once:true }} transition={{ duration:1, ease:"easeOut", delay:0.3 }} />
          </div>
        </div>

        {/* Event log */}
        <div style={{ borderTop:`1px solid ${T.ruleLight}`, paddingTop:12 }}>
          <div style={{ fontFamily:"IBM Plex Sans", fontSize:10, fontWeight:500, color:T.inkLight, textTransform:"uppercase", letterSpacing:"0.07em", marginBottom:8 }}>Session Events</div>
          {events.map((e,i) => (
            <motion.div key={i} initial={{ opacity:0, x:-6 }} whileInView={{ opacity:1, x:0 }} viewport={{ once:true }} transition={{ delay:i*0.06 }}
              style={{ display:"flex", alignItems:"center", gap:8, marginBottom:5 }}>
              <div style={{ width:5, height:5, borderRadius:"50%", flexShrink:0, background:e.type==="ok"?T.green:T.amber }} />
              <span style={{ fontFamily:"IBM Plex Mono", fontSize:9, color:T.inkLight, flexShrink:0 }}>{e.time}</span>
              <span style={{ fontFamily:"IBM Plex Sans", fontSize:10, color:T.inkMid }}>{e.event}</span>
            </motion.div>
          ))}
        </div>
      </div>
    </motion.div>
  )
}

// ── AUTH CARD ─────────────────────────────────────────────────────────────────
const AuthCard = () => {
  const { login, register } = useAuth()
  const navigate = useNavigate()
  const [mode, setMode] = useState("login")
  const [role, setRole] = useState("candidate")
  const [showPwd, setShowPwd] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [form, setForm] = useState({ email:"", full_name:"", password:"" })
  const set = k => e => { setForm(f => ({...f,[k]:e.target.value})); setError("") }

  const handleSubmit = async () => {
    setError(""); setLoading(true)
    try {
      let user
      if (mode === "login") { user = await login(form.email, form.password) }
      else {
        if (!form.full_name.trim()) { setError("Full name is required"); setLoading(false); return }
        user = await register(form.email, form.full_name, form.password, role)
      }
      navigate(
        user.role === "admin"
          ? "/admin/dashboard"
          : user.role === "candidate"
            ? "/dashboard"
            : "/examiner/dashboard"
      )
    } catch (err) {
      setError(err.response?.data?.detail || "Authentication failed. Please check your credentials.")
    } finally { setLoading(false) }
  }

  const inp = { width:"100%", padding:"10px 12px", fontFamily:"IBM Plex Sans", fontSize:14, color:T.ink, background:T.white, border:`1px solid ${T.rule}`, borderRadius:3, outline:"none", boxSizing:"border-box", transition:"border-color 0.15s" }
  const lbl = { display:"block", fontFamily:"IBM Plex Sans", fontSize:11, fontWeight:500, color:T.inkLight, textTransform:"uppercase", letterSpacing:"0.08em", marginBottom:5 }

  return (
    <motion.div initial={{ opacity:0, y:16 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.5, delay:0.2, ease:[0.22,1,0.36,1] }}
      style={{ background:T.white, border:`1px solid ${T.rule}`, borderRadius:4, overflow:"hidden", boxShadow:"0 1px 3px rgba(0,0,0,0.05), 0 12px 40px rgba(0,0,0,0.06)" }}>

      <div style={{ background:T.navy, padding:"14px 24px", display:"flex", alignItems:"center", gap:10 }}>
        <ShieldIcon size={14} color="rgba(255,255,255,0.6)" />
        <span style={{ fontFamily:"IBM Plex Sans", fontSize:11, fontWeight:500, color:"rgba(255,255,255,0.75)", letterSpacing:"0.1em", textTransform:"uppercase" }}>Secure Portal Access</span>
      </div>

      <div style={{ padding:"26px 26px 22px" }}>
        {/* Tabs */}
        <div style={{ display:"flex", marginBottom:22, borderBottom:`1px solid ${T.rule}` }}>
          {["login","register"].map(m => (
            <button key={m} onClick={() => { setMode(m); setError("") }}
              style={{ flex:1, padding:"9px 0", fontFamily:"IBM Plex Sans", fontSize:13, fontWeight:500, cursor:"pointer", background:"none", border:"none", borderBottom:mode===m?`2px solid ${T.navy}`:"2px solid transparent", color:mode===m?T.navy:T.inkLight, transition:"all 0.15s", marginBottom:-1, letterSpacing:"0.01em" }}>
              {m === "login" ? "Sign In" : "Create Account"}
            </button>
          ))}
        </div>

        {/* Role */}
        <div style={{ marginBottom:18 }}>
          <label style={lbl}>Account Type</label>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:6 }}>
            {["candidate","examiner"].map(r => (
              <button key={r} onClick={() => setRole(r)}
                style={{ padding:"8px 10px", fontFamily:"IBM Plex Sans", fontSize:13, fontWeight:role===r?600:400, cursor:"pointer", background:role===r?T.navy:T.parchment, color:role===r?T.white:T.inkMid, border:`1px solid ${role===r?T.navy:T.rule}`, borderRadius:3, transition:"all 0.15s", display:"flex", alignItems:"center", justifyContent:"center", gap:6 }}>
                {role===r && <CheckIcon size={12} color="white" />}
                {r.charAt(0).toUpperCase()+r.slice(1)}
              </button>
            ))}
          </div>
        </div>

        <AnimatePresence>
          {mode==="register" && (
            <motion.div initial={{ opacity:0, height:0 }} animate={{ opacity:1, height:"auto" }} exit={{ opacity:0, height:0 }} transition={{ duration:0.2 }} style={{ marginBottom:14, overflow:"hidden" }}>
              <label style={lbl}>Full Name</label>
              <input type="text" value={form.full_name} onChange={set("full_name")} onKeyDown={e=>e.key==="Enter"&&handleSubmit()} placeholder="Your full name" style={inp} />
            </motion.div>
          )}
        </AnimatePresence>

        <div style={{ marginBottom:14 }}>
          <label style={lbl}>Email Address</label>
          <input type="email" value={form.email} onChange={set("email")} onKeyDown={e=>e.key==="Enter"&&handleSubmit()} placeholder="you@organization.com" style={inp} />
        </div>

        <div style={{ marginBottom:18 }}>
          <label style={lbl}>Password</label>
          <div style={{ position:"relative" }}>
            <input type={showPwd?"text":"password"} value={form.password} onChange={set("password")} onKeyDown={e=>e.key==="Enter"&&handleSubmit()} placeholder="Minimum 8 characters" style={{...inp, paddingRight:40}} />
            <button onClick={() => setShowPwd(!showPwd)} style={{ position:"absolute", right:11, top:"50%", transform:"translateY(-50%)", background:"none", border:"none", cursor:"pointer", color:T.inkLight, padding:0, display:"flex" }}>
              {showPwd ? <EyeOffIcon size={15}/> : <EyeIcon size={15}/>}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {error && (
            <motion.div initial={{ opacity:0, y:-6 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0 }}
              style={{ marginBottom:14, padding:"9px 12px", background:T.redLight, border:`1px solid ${T.red}33`, borderRadius:3, fontFamily:"IBM Plex Sans", fontSize:12, color:T.red }}>
              {error}
            </motion.div>
          )}
        </AnimatePresence>

        <button onClick={handleSubmit} disabled={loading}
          style={{ width:"100%", padding:"11px 0", background:loading?T.navyLight:T.navy, color:T.white, fontFamily:"IBM Plex Sans", fontSize:14, fontWeight:600, border:"none", borderRadius:3, cursor:loading?"default":"pointer", letterSpacing:"0.02em", transition:"background 0.15s", display:"flex", alignItems:"center", justifyContent:"center", gap:8 }}>
          {loading ? (
            <>
              <motion.div style={{ width:13, height:13, border:"2px solid rgba(255,255,255,0.3)", borderTopColor:"white", borderRadius:"50%" }} animate={{ rotate:360 }} transition={{ duration:0.8, repeat:Infinity, ease:"linear" }} />
              {mode==="login" ? "Authenticating..." : "Creating Account..."}
            </>
          ) : mode==="login" ? "Sign In to Portal" : "Create Account"}
        </button>

        <div style={{ display:"flex", alignItems:"center", justifyContent:"center", gap:5, marginTop:12 }}>
          <LockIcon size={11} />
          <span style={{ fontFamily:"IBM Plex Sans", fontSize:11, color:T.inkLight }}>256-bit TLS · JWT authenticated sessions</span>
        </div>
      </div>
    </motion.div>
  )
}

// ── LANDING PAGE ──────────────────────────────────────────────────────────────
export default function Landing() {
  useEffect(() => {
    const link = document.createElement("link")
    link.rel = "stylesheet"
    link.href = "https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,300;0,9..144,600;0,9..144,700;1,9..144,300;1,9..144,400&family=IBM+Plex+Sans:wght@300;400;500;600&family=IBM+Plex+Mono:wght@400;500;600&display=swap"
    document.head.appendChild(link)
  }, [])

  return (
    <div style={{ minHeight:"100vh", background:T.parchment, color:T.ink, fontFamily:"IBM Plex Sans, sans-serif" }}>

      {/* ── NAV ── */}
      <motion.nav initial={{ opacity:0 }} animate={{ opacity:1 }} transition={{ duration:0.4 }}
        style={{ borderBottom:`1px solid ${T.rule}`, background:T.white, position:"sticky", top:0, zIndex:50 }}>
        <div style={{ maxWidth:1200, margin:"0 auto", padding:"0 32px", display:"flex", alignItems:"center", justifyContent:"space-between", height:60 }}>
          <div style={{ display:"flex", alignItems:"center", gap:10 }}>
            <div style={{ width:32, height:32, background:T.navy, borderRadius:3, display:"flex", alignItems:"center", justifyContent:"center" }}>
              <ShieldIcon size={15} color="white" />
            </div>
            <span style={{ fontFamily:"Fraunces, serif", fontSize:20, fontWeight:700, color:T.navy, letterSpacing:"-0.02em" }}>Proctify</span>
          </div>
          <div style={{ display:"flex", alignItems:"center", gap:28 }}>
            {["Platform","Use Cases","Security","Support"].map(l => (
              <a key={l} href="#" style={{ fontFamily:"IBM Plex Sans", fontSize:13, color:T.inkMid, textDecoration:"none" }}>{l}</a>
            ))}
          </div>
        </div>
      </motion.nav>

      {/* ── HERO ── */}
      <section style={{ maxWidth:1200, margin:"0 auto", padding:"72px 32px 64px", display:"grid", gridTemplateColumns:"1fr 420px", gap:64, alignItems:"start" }}>
        <motion.div initial={{ opacity:0, y:20 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.6, ease:[0.22,1,0.36,1] }}>
          <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:28 }}>
            <div style={{ height:1, width:32, background:T.navy }} />
            <span style={{ fontFamily:"IBM Plex Sans", fontSize:11, fontWeight:500, color:T.navy, textTransform:"uppercase", letterSpacing:"0.12em" }}>AI-Powered Examination Platform</span>
          </div>
          <h1 style={{ fontFamily:"Fraunces, serif", fontSize:"clamp(38px,4.5vw,60px)", fontWeight:700, lineHeight:1.08, letterSpacing:"-0.03em", color:T.ink, marginBottom:22, maxWidth:540 }}>
            Examinations conducted{" "}
            <em style={{ fontStyle:"italic", color:T.navy }}>with integrity.</em>
          </h1>
          <p style={{ fontFamily:"IBM Plex Sans", fontSize:16, lineHeight:1.7, color:T.inkMid, maxWidth:460, marginBottom:40 }}>
            Proctify is an assessment platform for universities, certification bodies, corporations, and recruiters — AI‑monitored, server‑controlled, and built for high‑stakes evaluation.
          </p>
          <div style={{ display:"flex", gap:0, borderTop:`1px solid ${T.rule}`, paddingTop:32 }}>
            {[{value:"99.8%",label:"Detection accuracy"},{value:"ISO 27001",label:"Security standard"},{value:"Zero‑restart",label:"Server‑side timer"}].map((s,i) => (
              <div key={s.label} style={{ paddingRight:36, marginRight:36, borderRight:i<2?`1px solid ${T.rule}`:"none" }}>
                <div style={{ fontFamily:"Fraunces, serif", fontSize:24, fontWeight:600, color:T.navy, letterSpacing:"-0.03em", lineHeight:1 }}>{s.value}</div>
                <div style={{ fontFamily:"IBM Plex Sans", fontSize:11, color:T.inkLight, marginTop:3 }}>{s.label}</div>
              </div>
            ))}
          </div>
        </motion.div>
        <AuthCard />
      </section>

      {/* ── USE CASES ── */}
      <section style={{ borderTop:`1px solid ${T.rule}`, background:T.white }}>
        <div style={{ maxWidth:1200, margin:"0 auto", padding:"64px 32px" }}>
          <div style={{ display:"flex", alignItems:"flex-end", justifyContent:"space-between", marginBottom:48, paddingBottom:32, borderBottom:`1px solid ${T.rule}` }}>
            <div>
              <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:14 }}>
                <div style={{ height:1, width:32, background:T.navy }} />
                <span style={{ fontFamily:"IBM Plex Sans", fontSize:11, fontWeight:500, color:T.navy, textTransform:"uppercase", letterSpacing:"0.12em" }}>Who we serve</span>
              </div>
              <h2 style={{ fontFamily:"Fraunces, serif", fontSize:"clamp(26px,3vw,38px)", fontWeight:600, color:T.ink, letterSpacing:"-0.03em", lineHeight:1.1 }}>Trusted across sectors</h2>
            </div>
            <p style={{ fontFamily:"IBM Plex Sans", fontSize:14, color:T.inkMid, lineHeight:1.6, maxWidth:300, textAlign:"right" }}>
              From academic institutions to corporate hiring, Proctify adapts to your assessment needs.
            </p>
          </div>
          <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:20 }}>
            {useCases.map(({Icon,title,desc},i) => (
              <motion.div key={title} initial={{ opacity:0, y:14 }} whileInView={{ opacity:1, y:0 }} viewport={{ once:true }} transition={{ duration:0.5, delay:i*0.05 }}
                style={{ padding:"24px 20px", background:T.parchment, borderRadius:4, border:`1px solid ${T.rule}` }}>
                <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:12 }}>
                  <Icon size={20} color={T.navy} />
                </div>
                <h3 style={{ fontFamily:"Fraunces, serif", fontSize:16, fontWeight:600, color:T.ink, marginBottom:6 }}>{title}</h3>
                <p style={{ fontFamily:"IBM Plex Sans", fontSize:13, lineHeight:1.5, color:T.inkMid }}>{desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── FEATURES ── */}
      <section style={{ borderTop:`1px solid ${T.rule}` }}>
        <div style={{ maxWidth:1200, margin:"0 auto", padding:"64px 32px" }}>
          <div style={{ display:"flex", alignItems:"flex-end", justifyContent:"space-between", marginBottom:48, paddingBottom:32, borderBottom:`1px solid ${T.rule}` }}>
            <div>
              <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:14 }}>
                <div style={{ height:1, width:32, background:T.navy }} />
                <span style={{ fontFamily:"IBM Plex Sans", fontSize:11, fontWeight:500, color:T.navy, textTransform:"uppercase", letterSpacing:"0.12em" }}>Platform Capabilities</span>
              </div>
              <h2 style={{ fontFamily:"Fraunces, serif", fontSize:"clamp(26px,3vw,38px)", fontWeight:600, color:T.ink, letterSpacing:"-0.03em", lineHeight:1.1 }}>Built for high‑stakes assessments</h2>
            </div>
            <p style={{ fontFamily:"IBM Plex Sans", fontSize:14, color:T.inkMid, lineHeight:1.6, maxWidth:300, textAlign:"right" }}>
              Every feature is designed around one principle: ensuring exam integrity for every candidate, every session.
            </p>
          </div>
          <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)" }}>
            {features.map(({Icon,num,title,desc},i) => (
              <motion.div key={title} initial={{ opacity:0, y:14 }} whileInView={{ opacity:1, y:0 }} viewport={{ once:true }} transition={{ duration:0.5, delay:i*0.07 }}
                style={{ padding:"32px 28px", borderRight:i%3<2?`1px solid ${T.rule}`:"none", borderBottom:i<3?`1px solid ${T.rule}`:"none" }}>
                <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:18 }}>
                  <span style={{ fontFamily:"IBM Plex Mono", fontSize:10, color:T.inkLight, letterSpacing:"0.05em" }}>{num}</span>
                  <div style={{ width:1, height:12, background:T.rule }} />
                  <Icon size={15} color={T.navy} />
                </div>
                <h3 style={{ fontFamily:"Fraunces, serif", fontSize:17, fontWeight:600, color:T.ink, letterSpacing:"-0.02em", marginBottom:9, lineHeight:1.2 }}>{title}</h3>
                <p style={{ fontFamily:"IBM Plex Sans", fontSize:13, lineHeight:1.65, color:T.inkMid }}>{desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── TRANSPARENCY ── */}
      <section style={{ borderTop:`1px solid ${T.rule}` }}>
        <div style={{ maxWidth:1200, margin:"0 auto", padding:"72px 32px", display:"grid", gridTemplateColumns:"1fr 400px", gap:72, alignItems:"center" }}>
          <motion.div initial={{ opacity:0, x:-16 }} whileInView={{ opacity:1, x:0 }} viewport={{ once:true }} transition={{ duration:0.6 }}>
            <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:22 }}>
              <div style={{ height:1, width:32, background:T.navy }} />
              <span style={{ fontFamily:"IBM Plex Sans", fontSize:11, fontWeight:500, color:T.navy, textTransform:"uppercase", letterSpacing:"0.12em" }}>Transparent Monitoring</span>
            </div>
            <h2 style={{ fontFamily:"Fraunces, serif", fontSize:"clamp(26px,3vw,38px)", fontWeight:600, color:T.ink, letterSpacing:"-0.03em", lineHeight:1.1, marginBottom:18, maxWidth:400 }}>
              The candidate sees exactly what we see
            </h2>
            <p style={{ fontFamily:"IBM Plex Sans", fontSize:15, lineHeight:1.7, color:T.inkMid, marginBottom:14, maxWidth:420 }}>
              Proctify operates with full transparency. Candidates see their camera status, face detection result, tab switch count, and risk level in real time — no hidden surveillance.
            </p>
            <div style={{ marginTop:28, display:"flex", flexDirection:"column", gap:10 }}>
              {["Candidate‑visible proctoring panel","Full session event log with timestamps","Examiner review tools post‑exam","Automated flagging with human override"].map(item => (
                <div key={item} style={{ display:"flex", alignItems:"center", gap:10 }}>
                  <div style={{ width:18, height:18, background:T.greenLight, border:`1px solid ${T.green}33`, borderRadius:2, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
                    <CheckIcon size={11} color={T.green} />
                  </div>
                  <span style={{ fontFamily:"IBM Plex Sans", fontSize:13, color:T.inkMid }}>{item}</span>
                </div>
              ))}
            </div>
          </motion.div>
          <ProctoringPreview />
        </div>
      </section>

      {/* ── CTA BANNER ── */}
      <section style={{ borderTop:`1px solid ${T.rule}` }}>
        <div style={{ maxWidth:1200, margin:"0 auto", padding:"40px 32px" }}>
          <div style={{ display:"flex", alignItems:"center", gap:24, padding:"28px 36px", background:T.navy, borderRadius:4 }}>
            <div style={{ flexShrink:0 }}>
              <div style={{ fontFamily:"Fraunces, serif", fontSize:13, fontStyle:"italic", color:"rgba(255,255,255,0.45)", marginBottom:3 }}>Ready to get started?</div>
              <div style={{ fontFamily:"Fraunces, serif", fontSize:22, fontWeight:600, color:T.white, letterSpacing:"-0.02em" }}>Deploy for your organization today</div>
            </div>
            <div style={{ flex:1, height:1, background:"rgba(255,255,255,0.1)" }} />
            <button style={{ flexShrink:0, padding:"9px 22px", background:"rgba(255,255,255,0.1)", border:"1px solid rgba(255,255,255,0.2)", borderRadius:3, color:T.white, fontFamily:"IBM Plex Sans", fontSize:13, fontWeight:500, cursor:"pointer" }}>
              Request Demo
            </button>
            <button style={{ flexShrink:0, padding:"9px 22px", background:T.white, border:"none", borderRadius:3, color:T.navy, fontFamily:"IBM Plex Sans", fontSize:13, fontWeight:600, cursor:"pointer" }}>
              View Documentation
            </button>
          </div>
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer style={{ borderTop:`1px solid ${T.rule}`, background:T.white }}>
        <div style={{ maxWidth:1200, margin:"0 auto", padding:"24px 32px", display:"flex", alignItems:"center", justifyContent:"space-between" }}>
          <div style={{ display:"flex", alignItems:"center", gap:8 }}>
            <span style={{ fontFamily:"Fraunces, serif", fontSize:15, fontWeight:700, color:T.navy }}>Proctify</span>
            <span style={{ fontFamily:"IBM Plex Sans", fontSize:12, color:T.inkLight }}>© 2025. All rights reserved.</span>
          </div>
          <div style={{ display:"flex", gap:22 }}>
            {["Privacy Policy","Terms of Service","Security","Support"].map(l => (
              <a key={l} href="#" style={{ fontFamily:"IBM Plex Sans", fontSize:12, color:T.inkLight, textDecoration:"none" }}>{l}</a>
            ))}
          </div>
        </div>
      </footer>
    </div>
  )
}
