import { useState, useEffect, useCallback } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { motion, AnimatePresence } from "framer-motion"
import { useAuth } from "../context/AuthContext"
import { getMyExams } from "../api/examService"

// ── DESIGN TOKENS ─────────────────────────────────────────────────────────────
const T = {
  navy:        "#1B2D4F", navyLight: "#243D6B", navyFaint: "#EEF1F7",
  ink:         "#1A1A1A", inkMid:    "#4A4A4A", inkLight:  "#7A7A7A",
  inkFaint:    "#ADADAD", rule:      "#E2DED8", ruleLight: "#F0EDE8",
  parchment:   "#F8F7F4", white:     "#FFFFFF",
  amber:       "#D4760A", amberLight:"#FDF3E3", amberBorder:"#EEC07A",
  green:       "#1A6641", greenLight:"#E8F4EE", greenBorder:"#7ABFA0",
  red:         "#B83232", redLight:  "#FAE8E8", redBorder:  "#DFA0A0",
}

// ── ICONS ──────────────────────────────────────────────────────────────────────
const Icon = ({ path, size=16, color="currentColor", sw=1.5, fill="none", extra }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke={color}
    strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
    {path}{extra}
  </svg>
)
const ShieldIcon   = (p) => <Icon {...p} path={<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>}/>
const LogOutIcon   = (p) => <Icon {...p} path={<><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></>}/>
const ClockIcon    = (p) => <Icon {...p} path={<><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></>}/>
const CheckIcon    = (p) => <Icon {...p} path={<polyline points="20 6 9 17 4 12"/>} sw={2.5}/>
const AlertIcon    = (p) => <Icon {...p} path={<><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></>}/>
const FileTextIcon = (p) => <Icon {...p} path={<><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></>}/>
const CalendarIcon = (p) => <Icon {...p} path={<><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></>}/>
const ChevronRight = (p) => <Icon {...p} path={<polyline points="9 18 15 12 9 6"/>} sw={2}/>
const UserIcon     = (p) => <Icon {...p} path={<><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></>}/>
const GridIcon     = (p) => <Icon {...p} path={<><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></>}/>
const AwardIcon    = (p) => <Icon {...p} path={<><circle cx="12" cy="8" r="7"/><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/></>}/>
const InfoIcon     = (p) => <Icon {...p} path={<><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></>}/>
const PlayIcon     = (p) => <Icon {...p} path={<polygon points="5 3 19 12 5 21 5 3"/>} fill="currentColor" sw={0}/>
const LockClosedIcon=(p)=> <Icon {...p} path={<><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></>}/>
const StarIcon     = (p) => <Icon {...p} path={<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>}/>
const RefreshIcon  = (p) => <Icon {...p} path={<><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></>}/>

// ── STATUS BADGE ──────────────────────────────────────────────────────────────
const StatusBadge = ({ status }) => {
  const map = {
    available:   { label:"Available",   bg:T.greenLight, color:T.green,  border:T.greenBorder },
    upcoming:    { label:"Upcoming",    bg:T.navyFaint,  color:T.navy,   border:"#A8B8D0" },
    completed:   { label:"Completed",   bg:T.ruleLight,  color:T.inkMid, border:T.rule },
    missed:      { label:"Missed",      bg:T.redLight,   color:T.red,    border:T.redBorder },
    in_progress: { label:"In Progress", bg:T.amberLight, color:T.amber,  border:T.amberBorder },
  }
  const s = map[status] || map.upcoming
  return (
    <span style={{ display:"inline-flex", alignItems:"center", gap:5, padding:"3px 9px",
      background:s.bg, border:`1px solid ${s.border}`, borderRadius:3,
      fontFamily:"IBM Plex Sans", fontSize:11, fontWeight:500, color:s.color, letterSpacing:"0.04em" }}>
      <span style={{ width:5, height:5, borderRadius:"50%", background:s.color, flexShrink:0 }}/>
      {s.label}
    </span>
  )
}

// ── STAT CARD ─────────────────────────────────────────────────────────────────
const StatCard = ({ icon, label, value, sub, delay=0, accent=false }) => (
  <motion.div initial={{ opacity:0, y:12 }} animate={{ opacity:1, y:0 }}
    transition={{ duration:0.45, delay, ease:[0.22,1,0.36,1] }}
    style={{ background:accent?T.navy:T.white, border:`1px solid ${accent?"transparent":T.rule}`,
      borderRadius:4, padding:"22px 24px", display:"flex", flexDirection:"column", gap:14 }}>
    <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between" }}>
      <span style={{ fontFamily:"IBM Plex Sans", fontSize:11, fontWeight:500,
        color:accent?"rgba(255,255,255,0.55)":T.inkLight, textTransform:"uppercase", letterSpacing:"0.09em" }}>{label}</span>
      <div style={{ color:accent?"rgba(255,255,255,0.5)":T.inkFaint }}>{icon}</div>
    </div>
    <div>
      <div style={{ fontFamily:"Fraunces, serif", fontSize:32, fontWeight:700,
        color:accent?T.white:T.ink, letterSpacing:"-0.03em", lineHeight:1 }}>{value}</div>
      {sub && <div style={{ fontFamily:"IBM Plex Sans", fontSize:12,
        color:accent?"rgba(255,255,255,0.45)":T.inkLight, marginTop:5 }}>{sub}</div>}
    </div>
  </motion.div>
)

// ── EXAM CARD ─────────────────────────────────────────────────────────────────
const ExamCard = ({ exam, index, onStart, onViewReport }) => {
  const canStart   = exam.status === "available"
  const canResume  = exam.status === "in_progress"
  const isDone     = exam.status === "completed"
  return (
    <motion.div initial={{ opacity:0, y:14 }} animate={{ opacity:1, y:0 }}
      transition={{ duration:0.45, delay:0.1+index*0.06, ease:[0.22,1,0.36,1] }}
      style={{ background:T.white, border:`1px solid ${T.rule}`, borderRadius:4, overflow:"hidden",
        boxShadow:"0 1px 3px rgba(0,0,0,0.04)", transition:"box-shadow 0.2s,border-color 0.2s" }}
      onMouseEnter={e => { e.currentTarget.style.boxShadow="0 4px 16px rgba(0,0,0,0.07)"; e.currentTarget.style.borderColor="#C8C4BD" }}
      onMouseLeave={e => { e.currentTarget.style.boxShadow="0 1px 3px rgba(0,0,0,0.04)"; e.currentTarget.style.borderColor=T.rule }}>
      <div style={{ height:3, background:canStart||canResume?T.navy:isDone?"#C8C4BD":T.ruleLight }}/>
      <div style={{ padding:"22px 24px" }}>
        <div style={{ display:"flex", alignItems:"flex-start", justifyContent:"space-between", marginBottom:14, gap:12 }}>
          <div style={{ flex:1 }}>
            <div style={{ fontFamily:"IBM Plex Mono", fontSize:10, color:T.inkLight, letterSpacing:"0.07em", marginBottom:6 }}>{exam.code}</div>
            <h3 style={{ fontFamily:"Fraunces, serif", fontSize:17, fontWeight:600, color:T.ink, letterSpacing:"-0.02em", lineHeight:1.2 }}>{exam.title}</h3>
          </div>
          <StatusBadge status={exam.status}/>
        </div>
        <div style={{ display:"flex", gap:20, marginBottom:18, flexWrap:"wrap" }}>
          {[
            { icon:<ClockIcon size={12}/>, label:exam.duration },
            { icon:<FileTextIcon size={12}/>, label:`${exam.questions} questions` },
            { icon:<CalendarIcon size={12}/>, label:exam.scheduled_at },
          ].map((m,i) => (
            <div key={i} style={{ display:"flex", alignItems:"center", gap:5 }}>
              <span style={{ color:T.inkLight }}>{m.icon}</span>
              <span style={{ fontFamily:"IBM Plex Sans", fontSize:12, color:T.inkMid }}>{m.label}</span>
            </div>
          ))}
        </div>
        {isDone && exam.score != null && (
          <div style={{ marginBottom:16, padding:"10px 14px", background:T.parchment,
            borderRadius:3, border:`1px solid ${T.rule}`, display:"flex", alignItems:"center", justifyContent:"space-between" }}>
            <span style={{ fontFamily:"IBM Plex Sans", fontSize:12, color:T.inkMid }}>Final Score</span>
            <div style={{ display:"flex", alignItems:"center", gap:8 }}>
              <span style={{ fontFamily:"Fraunces, serif", fontSize:20, fontWeight:700, letterSpacing:"-0.03em",
                color:exam.score>=70?T.green:exam.score>=50?T.amber:T.red }}>{exam.score}%</span>
              {exam.grade && <span style={{ fontFamily:"IBM Plex Sans", fontSize:11, color:T.inkLight }}>{exam.grade}</span>}
            </div>
          </div>
        )}
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between" }}>
          <span style={{ fontFamily:"IBM Plex Sans", fontSize:12, color:T.inkLight }}>{exam.subject}</span>
          {canStart || canResume ? (
            <button onClick={() => onStart(exam)}
              style={{ display:"flex", alignItems:"center", gap:7, padding:"8px 18px",
                background:T.navy, color:T.white, border:"none", borderRadius:3, cursor:"pointer",
                fontFamily:"IBM Plex Sans", fontSize:13, fontWeight:600, transition:"background 0.15s" }}
              onMouseEnter={e => e.currentTarget.style.background=T.navyLight}
              onMouseLeave={e => e.currentTarget.style.background=T.navy}>
              <PlayIcon size={11} color="white"/> {canResume ? "Resume Exam" : "Begin Exam"}
            </button>
          ) : isDone ? (
            <button onClick={() => onViewReport(exam)}
              style={{ display:"flex", alignItems:"center", gap:6, padding:"8px 16px",
              background:T.parchment, color:T.inkMid, border:`1px solid ${T.rule}`, borderRadius:3, cursor:"pointer",
              fontFamily:"IBM Plex Sans", fontSize:13, fontWeight:500 }}>
              <FileTextIcon size={12}/> View Report
            </button>
          ) : (
            <div style={{ display:"flex", alignItems:"center", gap:5, color:T.inkLight }}>
              <LockClosedIcon size={12}/>
              <span style={{ fontFamily:"IBM Plex Sans", fontSize:12 }}>Not yet available</span>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  )
}

// ── START EXAM MODAL ──────────────────────────────────────────────────────────
const StartExamModal = ({ exam, onConfirm, onCancel }) => {
  const [checked, setChecked] = useState(false)
  return (
    <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }}
      style={{ position:"fixed", inset:0, background:"rgba(10,18,32,0.55)", zIndex:200,
        display:"flex", alignItems:"center", justifyContent:"center", padding:24 }}>
      <motion.div initial={{ opacity:0, scale:0.97, y:12 }} animate={{ opacity:1, scale:1, y:0 }}
        exit={{ opacity:0, scale:0.97 }} transition={{ duration:0.25, ease:[0.22,1,0.36,1] }}
        style={{ background:T.white, border:`1px solid ${T.rule}`, borderRadius:4, width:"100%",
          maxWidth:480, overflow:"hidden", boxShadow:"0 24px 80px rgba(0,0,0,0.18)" }}>
        <div style={{ background:T.navy, padding:"16px 24px", display:"flex", alignItems:"center", gap:10 }}>
          <ShieldIcon size={14} color="rgba(255,255,255,0.6)"/>
          <span style={{ fontFamily:"IBM Plex Sans", fontSize:11, fontWeight:500,
            color:"rgba(255,255,255,0.75)", textTransform:"uppercase", letterSpacing:"0.1em" }}>Pre-Exam Confirmation</span>
        </div>
        <div style={{ padding:"28px 28px 24px" }}>
          <h2 style={{ fontFamily:"Fraunces, serif", fontSize:22, fontWeight:600, color:T.ink,
            letterSpacing:"-0.02em", marginBottom:6, lineHeight:1.2 }}>{exam.title}</h2>
          <p style={{ fontFamily:"IBM Plex Sans", fontSize:13, color:T.inkMid, marginBottom:24 }}>
            Code: <span style={{ fontFamily:"IBM Plex Mono", color:T.navy }}>{exam.code}</span>
          </p>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8, marginBottom:24 }}>
            {[
              { label:"Duration",           value:exam.duration },
              { label:"Questions",          value:`${exam.questions} items` },
              { label:"Passing Score",      value:"70%" },
              { label:"Attempts Remaining", value:"1 of 1" },
            ].map(item => (
              <div key={item.label} style={{ padding:"11px 14px", background:T.parchment, border:`1px solid ${T.rule}`, borderRadius:3 }}>
                <div style={{ fontFamily:"IBM Plex Sans", fontSize:10, fontWeight:500, color:T.inkLight, textTransform:"uppercase", letterSpacing:"0.08em", marginBottom:3 }}>{item.label}</div>
                <div style={{ fontFamily:"IBM Plex Mono", fontSize:13, color:T.ink }}>{item.value}</div>
              </div>
            ))}
          </div>
          <div style={{ marginBottom:20, padding:"12px 14px", background:T.amberLight, border:`1px solid ${T.amberBorder}`, borderRadius:3 }}>
            <div style={{ display:"flex", alignItems:"center", gap:7, marginBottom:8 }}>
              <AlertIcon size={13} color={T.amber}/>
              <span style={{ fontFamily:"IBM Plex Sans", fontSize:12, fontWeight:600, color:T.amber }}>Proctoring is Active</span>
            </div>
            {["Camera and tab activity will be monitored.", "Switching tabs is logged as a violation.", "Exam auto-submits when the timer reaches zero.", "Ensure stable internet before proceeding."].map(w => (
              <div key={w} style={{ display:"flex", alignItems:"flex-start", gap:7, marginBottom:4 }}>
                <span style={{ color:T.amber, marginTop:1, flexShrink:0 }}>·</span>
                <span style={{ fontFamily:"IBM Plex Sans", fontSize:12, color:T.inkMid, lineHeight:1.5 }}>{w}</span>
              </div>
            ))}
          </div>
          <label style={{ display:"flex", alignItems:"flex-start", gap:10, cursor:"pointer", marginBottom:22 }}>
            <div onClick={() => setChecked(!checked)}
              style={{ width:16, height:16, border:`1.5px solid ${checked?T.navy:T.rule}`, borderRadius:2, flexShrink:0,
                background:checked?T.navy:"transparent", display:"flex", alignItems:"center", justifyContent:"center",
                marginTop:1, transition:"all 0.15s", cursor:"pointer" }}>
              {checked && <CheckIcon size={10} color="white"/>}
            </div>
            <span style={{ fontFamily:"IBM Plex Sans", fontSize:13, color:T.inkMid, lineHeight:1.5 }}>
              I understand the proctoring rules and confirm I am ready to begin.
            </span>
          </label>
          <div style={{ display:"flex", gap:10 }}>
            <button onClick={onCancel}
              style={{ flex:1, padding:"10px 0", background:"none", border:`1px solid ${T.rule}`, borderRadius:3,
                fontFamily:"IBM Plex Sans", fontSize:13, color:T.inkMid, cursor:"pointer" }}>Cancel</button>
            <button onClick={() => checked && onConfirm(exam)} disabled={!checked}
              style={{ flex:2, padding:"10px 0", background:checked?T.navy:T.ruleLight, color:checked?T.white:T.inkFaint,
                border:"none", borderRadius:3, fontFamily:"IBM Plex Sans", fontSize:13, fontWeight:600,
                cursor:checked?"pointer":"not-allowed", display:"flex", alignItems:"center", justifyContent:"center",
                gap:8, transition:"background 0.15s,color 0.15s" }}>
              <PlayIcon size={12} color={checked?"white":T.inkFaint}/> Start Exam Now
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}

// ── MAIN DASHBOARD ────────────────────────────────────────────────────────────
export default function CandidateDashboard() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  const initialTab = ["overview", "exams", "results", "profile"].includes(searchParams.get("tab"))
    ? searchParams.get("tab")
    : "overview"

  const [activeTab, setActiveTab]   = useState(initialTab)
  const [examModal, setExamModal]   = useState(null)
  const [exams, setExams]           = useState([])
  const [loading, setLoading]       = useState(true)
  const [error, setError]           = useState(null)

  useEffect(() => {
    const link = document.createElement("link")
    link.rel = "stylesheet"
    link.href = "https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,300;0,9..144,600;0,9..144,700;1,9..144,300;1,9..144,400&family=IBM+Plex+Sans:wght@300;400;500;600&family=IBM+Plex+Mono:wght@400;500;600&display=swap"
    document.head.appendChild(link)
  }, [])

  const loadExams = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await getMyExams()
      setExams(data)
    } catch (err) {
      setError("Failed to load exams. Please try again.")
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadExams() }, [loadExams])

  useEffect(() => {
    const tab = searchParams.get("tab")
    if (["overview", "exams", "results", "profile"].includes(tab) && tab !== activeTab) {
      setActiveTab(tab)
    }
  }, [searchParams, activeTab])

  const handleLogout  = async () => { await logout(); navigate("/") }
  const handleStart = (exam) => {
    if (exam.status === "in_progress") {
      navigate(`/exam/${exam.id}`)
      return
    }
    setExamModal(exam)
  }
  const handleConfirm = (exam) => {
    setExamModal(null)
    navigate(`/exam/${exam.id}`)
  }
  const handleTabChange = (tab) => {
    setActiveTab(tab)
    setSearchParams(tab === "overview" ? {} : { tab })
  }
  const handleViewReport = (exam) => {
    setActiveTab("results")
    setSearchParams({ tab: "results", exam: String(exam.id) })
  }

  const completedExams = exams.filter(e => e.status === "completed" && e.score != null)
  const availableExams = exams.filter(e => e.status === "available")
  const highlightedExamId = searchParams.get("exam")
  const selectedReport = completedExams.find(e => String(e.id) === highlightedExamId)
  const avgScore = completedExams.length
    ? Math.round(completedExams.reduce((a, e) => a + (e.score || 0), 0) / completedExams.length)
    : 0

  const TABS = [
    { id:"overview", label:"Overview",       icon:<GridIcon size={14}/> },
    { id:"exams",    label:"My Exams",       icon:<FileTextIcon size={14}/> },
    { id:"results",  label:"Results",        icon:<AwardIcon size={14}/> },
    { id:"profile",  label:"Profile",        icon:<UserIcon size={14}/> },
  ]

  // ── Loading skeleton ──────────────────────────────────────────────────────
  if (loading) return (
    <div style={{ minHeight:"100vh", background:T.parchment, display:"flex", alignItems:"center", justifyContent:"center" }}>
      <div style={{ textAlign:"center" }}>
        <motion.div style={{ width:32, height:32, border:`2px solid ${T.rule}`, borderTop:`2px solid ${T.navy}`, borderRadius:"50%", margin:"0 auto 16px" }}
          animate={{ rotate:360 }} transition={{ duration:1, repeat:Infinity, ease:"linear" }}/>
        <p style={{ fontFamily:"IBM Plex Sans", fontSize:13, color:T.inkLight }}>Loading your exams…</p>
      </div>
    </div>
  )

  return (
    <div style={{ minHeight:"100vh", background:T.parchment, color:T.ink, fontFamily:"IBM Plex Sans, sans-serif" }}>

      {/* ── NAVBAR ── */}
      <motion.nav initial={{ opacity:0 }} animate={{ opacity:1 }} transition={{ duration:0.3 }}
        style={{ background:T.white, borderBottom:`1px solid ${T.rule}`, position:"sticky", top:0, zIndex:50 }}>
        <div style={{ maxWidth:1200, margin:"0 auto", padding:"0 32px", display:"flex", alignItems:"center", justifyContent:"space-between", height:60 }}>
          <div style={{ display:"flex", alignItems:"center", gap:10 }}>
            <div style={{ width:32, height:32, background:T.navy, borderRadius:3, display:"flex", alignItems:"center", justifyContent:"center" }}>
              <ShieldIcon size={15} color="white"/>
            </div>
            <span style={{ fontFamily:"Fraunces, serif", fontSize:20, fontWeight:700, color:T.navy, letterSpacing:"-0.02em" }}>Proctify</span>
            <div style={{ width:1, height:18, background:T.rule, marginLeft:4 }}/>
            <span style={{ fontFamily:"IBM Plex Sans", fontSize:12, color:T.inkLight }}>Candidate Portal</span>
          </div>
          <div style={{ display:"flex", alignItems:"center", gap:4 }}>
            {TABS.map(tab => (
              <button key={tab.id} onClick={() => handleTabChange(tab.id)}
                style={{ display:"flex", alignItems:"center", gap:6, padding:"6px 14px",
                  background:activeTab===tab.id?T.navyFaint:"none",
                  color:activeTab===tab.id?T.navy:T.inkMid,
                  border:`1px solid ${activeTab===tab.id?"#A8B8D0":"transparent"}`,
                  borderRadius:3, fontFamily:"IBM Plex Sans", fontSize:13,
                  fontWeight:activeTab===tab.id?600:400, cursor:"pointer", transition:"all 0.15s" }}>
                {tab.icon}{tab.label}
              </button>
            ))}
          </div>
          <div style={{ display:"flex", alignItems:"center", gap:12 }}>
            <div style={{ textAlign:"right" }}>
              <div style={{ fontFamily:"IBM Plex Sans", fontSize:13, fontWeight:500, color:T.ink }}>{user?.full_name || "Candidate"}</div>
              <div style={{ fontFamily:"IBM Plex Mono", fontSize:10, color:T.inkLight, letterSpacing:"0.04em" }}>{user?.email}</div>
            </div>
            <div style={{ width:34, height:34, background:T.navy, borderRadius:"50%", display:"flex", alignItems:"center", justifyContent:"center" }}>
              <span style={{ fontFamily:"Fraunces, serif", fontSize:14, fontWeight:700, color:T.white }}>
                {(user?.full_name || "C")[0].toUpperCase()}
              </span>
            </div>
            <button onClick={handleLogout}
              style={{ display:"flex", alignItems:"center", gap:6, padding:"6px 12px",
                background:"none", border:`1px solid ${T.rule}`, borderRadius:3,
                fontFamily:"IBM Plex Sans", fontSize:12, color:T.inkMid, cursor:"pointer", transition:"all 0.15s" }}
              onMouseEnter={e => { e.currentTarget.style.borderColor=T.red; e.currentTarget.style.color=T.red }}
              onMouseLeave={e => { e.currentTarget.style.borderColor=T.rule; e.currentTarget.style.color=T.inkMid }}>
              <LogOutIcon size={13}/> Sign Out
            </button>
          </div>
        </div>
      </motion.nav>

      {/* ── MAIN ── */}
      <main style={{ maxWidth:1200, margin:"0 auto", padding:"40px 32px 64px" }}>

        {/* Error banner */}
        {error && (
          <motion.div initial={{ opacity:0, y:-8 }} animate={{ opacity:1, y:0 }}
            style={{ marginBottom:20, padding:"12px 16px", background:T.redLight, border:`1px solid ${T.redBorder}`,
              borderRadius:4, display:"flex", alignItems:"center", justifyContent:"space-between" }}>
            <span style={{ fontFamily:"IBM Plex Sans", fontSize:13, color:T.red }}>{error}</span>
            <button onClick={loadExams} style={{ display:"flex", alignItems:"center", gap:5, padding:"5px 12px",
              background:T.red, color:"white", border:"none", borderRadius:3, cursor:"pointer",
              fontFamily:"IBM Plex Sans", fontSize:12 }}>
              <RefreshIcon size={11} color="white"/> Retry
            </button>
          </motion.div>
        )}

        {/* ── OVERVIEW TAB ── */}
        {activeTab === "overview" && (
          <>
            <motion.div initial={{ opacity:0, y:10 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.4 }}
              style={{ marginBottom:36 }}>
              <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:6 }}>
                <div style={{ height:1, width:28, background:T.navy }}/>
                <span style={{ fontFamily:"IBM Plex Sans", fontSize:11, fontWeight:500, color:T.navy,
                  textTransform:"uppercase", letterSpacing:"0.12em" }}>Dashboard</span>
              </div>
              <div style={{ display:"flex", alignItems:"flex-end", justifyContent:"space-between" }}>
                <h1 style={{ fontFamily:"Fraunces, serif", fontSize:"clamp(26px,3vw,36px)", fontWeight:600,
                  color:T.ink, letterSpacing:"-0.03em", lineHeight:1.1 }}>
                  Welcome back, <em style={{ fontStyle:"italic", color:T.navy }}>{(user?.full_name || "Candidate").split(" ")[0]}.</em>
                </h1>
                <span style={{ fontFamily:"IBM Plex Mono", fontSize:11, color:T.inkLight, letterSpacing:"0.04em" }}>
                  {new Date().toLocaleDateString("en-IN", { weekday:"long", day:"numeric", month:"long" })}
                </span>
              </div>
            </motion.div>

            <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:14, marginBottom:36 }}>
              <StatCard icon={<FileTextIcon size={15}/>} label="Total Exams"  value={exams.length}        sub="Assigned to you"   delay={0}    accent/>
              <StatCard icon={<CheckIcon size={15}/>}    label="Completed"    value={completedExams.length} sub={`${availableExams.length} available now`} delay={0.05}/>
              <StatCard icon={<AwardIcon size={15}/>}    label="Avg. Score"   value={avgScore?`${avgScore}%`:"—"} sub="Across all attempts" delay={0.1}/>
              <StatCard icon={<AlertIcon size={15}/>}    label="Missed"       value={exams.filter(e=>e.status==="missed").length} sub="Exams not attempted" delay={0.15}/>
            </div>

            {availableExams.length > 0 && (
              <motion.div initial={{ opacity:0, y:8 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.4, delay:0.2 }}
                style={{ marginBottom:28, padding:"14px 20px", background:T.greenLight, border:`1px solid ${T.greenBorder}`,
                  borderRadius:4, display:"flex", alignItems:"center", gap:12 }}>
                <div style={{ display:"flex", alignItems:"center", gap:8, flex:1 }}>
                  <motion.div animate={{ scale:[1,1.2,1] }} transition={{ duration:2, repeat:Infinity }}>
                    <div style={{ width:8, height:8, borderRadius:"50%", background:T.green }}/>
                  </motion.div>
                  <span style={{ fontFamily:"IBM Plex Sans", fontSize:13, fontWeight:500, color:T.green }}>
                    {availableExams.length} exam{availableExams.length>1?"s":""} available to attempt right now
                  </span>
                </div>
                <button onClick={() => handleTabChange("exams")}
                  style={{ display:"flex", alignItems:"center", gap:5, padding:"6px 14px",
                    background:T.green, color:T.white, border:"none", borderRadius:3,
                    fontFamily:"IBM Plex Sans", fontSize:12, fontWeight:600, cursor:"pointer" }}>
                  View Exams <ChevronRight size={12} color="white"/>
                </button>
              </motion.div>
            )}

            {exams.length === 0 && !loading && (
              <div style={{ padding:"60px 24px", textAlign:"center", background:T.white,
                border:`1px solid ${T.rule}`, borderRadius:4 }}>
                <FileTextIcon size={32} color={T.inkFaint}/>
                <p style={{ fontFamily:"Fraunces, serif", fontSize:20, color:T.inkMid, marginTop:16 }}>No exams assigned yet</p>
                <p style={{ fontFamily:"IBM Plex Sans", fontSize:13, color:T.inkLight, marginTop:6 }}>Your examiner will assign exams to you shortly.</p>
              </div>
            )}

            {exams.length > 0 && (
              <div style={{ display:"grid", gridTemplateColumns:"1fr 340px", gap:20 }}>
                <div>
                  <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:16,
                    paddingBottom:14, borderBottom:`1px solid ${T.rule}` }}>
                    <h2 style={{ fontFamily:"Fraunces, serif", fontSize:18, fontWeight:600, color:T.ink, letterSpacing:"-0.02em" }}>
                      Upcoming & Available
                    </h2>
                    <button onClick={() => handleTabChange("exams")}
                      style={{ display:"flex", alignItems:"center", gap:4, fontFamily:"IBM Plex Sans", fontSize:12,
                        color:T.navy, background:"none", border:"none", cursor:"pointer" }}>
                      View all <ChevronRight size={12}/>
                    </button>
                  </div>
                  <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
                    {exams.filter(e => e.status==="available" || e.status==="upcoming" || e.status==="in_progress")
                      .map((exam,i) => <ExamCard key={exam.id} exam={exam} index={i} onStart={handleStart} onViewReport={handleViewReport}/>)}
                  </div>
                </div>

                {/* Activity sidebar */}
                <div>
                  <div style={{ marginBottom:16, paddingBottom:14, borderBottom:`1px solid ${T.rule}` }}>
                    <h2 style={{ fontFamily:"Fraunces, serif", fontSize:18, fontWeight:600, color:T.ink, letterSpacing:"-0.02em" }}>
                      Recent Activity
                    </h2>
                  </div>
                  <div style={{ display:"flex", flexDirection:"column", gap:0 }}>
                    {completedExams.slice(0, 4).map((exam, i) => (
                      <motion.div key={exam.id} initial={{ opacity:0, x:8 }} animate={{ opacity:1, x:0 }}
                        transition={{ duration:0.4, delay:0.1+i*0.06 }}
                        style={{ display:"flex", gap:12, padding:"14px 0",
                          borderBottom:i<3?`1px solid ${T.ruleLight}`:"none" }}>
                        <div style={{ width:28, height:28, borderRadius:"50%", flexShrink:0, marginTop:1,
                          background:(exam.score||0)>=70?T.greenLight:T.amberLight,
                          border:`1px solid ${(exam.score||0)>=70?T.greenBorder:T.amberBorder}`,
                          display:"flex", alignItems:"center", justifyContent:"center" }}>
                          {(exam.score||0)>=70?<CheckIcon size={12} color={T.green}/>:<AlertIcon size={12} color={T.amber}/>}
                        </div>
                        <div>
                          <p style={{ fontFamily:"IBM Plex Sans", fontSize:13, color:T.inkMid, lineHeight:1.5, marginBottom:3 }}>
                            {exam.title} — scored <strong style={{ color:(exam.score||0)>=70?T.green:T.amber }}>{exam.score}%</strong>
                          </p>
                          <span style={{ fontFamily:"IBM Plex Mono", fontSize:10, color:T.inkFaint, letterSpacing:"0.04em" }}>
                            {exam.grade} · {exam.scheduled_at}
                          </span>
                        </div>
                      </motion.div>
                    ))}
                    {completedExams.length === 0 && (
                      <p style={{ fontFamily:"IBM Plex Sans", fontSize:13, color:T.inkLight, paddingTop:8 }}>
                        No completed exams yet.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {/* ── EXAMS TAB ── */}
        {activeTab === "exams" && (
          <>
            <motion.div initial={{ opacity:0, y:10 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.4 }}
              style={{ marginBottom:32 }}>
              <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:6 }}>
                <div style={{ height:1, width:28, background:T.navy }}/>
                <span style={{ fontFamily:"IBM Plex Sans", fontSize:11, fontWeight:500, color:T.navy, textTransform:"uppercase", letterSpacing:"0.12em" }}>Examinations</span>
              </div>
              <h1 style={{ fontFamily:"Fraunces, serif", fontSize:"clamp(24px,3vw,34px)", fontWeight:600, color:T.ink, letterSpacing:"-0.03em" }}>My Exams</h1>
            </motion.div>
            {exams.length === 0 ? (
              <div style={{ padding:"60px 24px", textAlign:"center", background:T.white, border:`1px solid ${T.rule}`, borderRadius:4 }}>
                <p style={{ fontFamily:"IBM Plex Sans", fontSize:14, color:T.inkLight }}>No exams assigned yet.</p>
              </div>
            ) : (
              <div style={{ display:"grid", gridTemplateColumns:"repeat(2,1fr)", gap:14 }}>
                {exams.map((exam,i) => <ExamCard key={exam.id} exam={exam} index={i} onStart={handleStart} onViewReport={handleViewReport}/>)}
              </div>
            )}
          </>
        )}

        {/* ── RESULTS TAB ── */}
        {activeTab === "results" && (
          <>
            <motion.div initial={{ opacity:0, y:10 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.4 }}
              style={{ marginBottom:32 }}>
              <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:6 }}>
                <div style={{ height:1, width:28, background:T.navy }}/>
                <span style={{ fontFamily:"IBM Plex Sans", fontSize:11, fontWeight:500, color:T.navy, textTransform:"uppercase", letterSpacing:"0.12em" }}>Performance</span>
              </div>
              <h1 style={{ fontFamily:"Fraunces, serif", fontSize:"clamp(24px,3vw,34px)", fontWeight:600, color:T.ink, letterSpacing:"-0.03em" }}>Results & Scores</h1>
            </motion.div>
            {selectedReport && (
              <motion.div initial={{ opacity:0, y:8 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.35 }}
                style={{ marginBottom:22, background:T.white, border:`1px solid ${T.greenBorder}`, borderLeft:`5px solid ${T.green}`,
                  borderRadius:4, padding:"20px 24px", display:"grid", gridTemplateColumns:"1fr 130px 90px 110px", gap:18,
                  alignItems:"center", boxShadow:"0 4px 16px rgba(26,102,65,0.08)" }}>
                <div>
                  <div style={{ fontFamily:"IBM Plex Mono", fontSize:10, color:T.inkLight, letterSpacing:"0.08em", marginBottom:5 }}>
                    EXAM REPORT · {selectedReport.code}
                  </div>
                  <div style={{ fontFamily:"Fraunces, serif", fontSize:22, fontWeight:600, color:T.ink, letterSpacing:"-0.02em" }}>
                    {selectedReport.title}
                  </div>
                  <div style={{ fontFamily:"IBM Plex Sans", fontSize:13, color:T.inkMid, marginTop:4 }}>
                    {selectedReport.subject} · {selectedReport.questions} questions · {selectedReport.duration}
                  </div>
                </div>
                <div>
                  <div style={{ fontFamily:"IBM Plex Sans", fontSize:10, fontWeight:500, color:T.inkLight, textTransform:"uppercase", letterSpacing:"0.08em", marginBottom:5 }}>Score</div>
                  <div style={{ fontFamily:"Fraunces, serif", fontSize:32, fontWeight:700,
                    color:(selectedReport.score||0)>=70?T.green:(selectedReport.score||0)>=50?T.amber:T.red, lineHeight:1 }}>
                    {selectedReport.score}%
                  </div>
                </div>
                <div>
                  <div style={{ fontFamily:"IBM Plex Sans", fontSize:10, fontWeight:500, color:T.inkLight, textTransform:"uppercase", letterSpacing:"0.08em", marginBottom:5 }}>Grade</div>
                  <div style={{ fontFamily:"IBM Plex Mono", fontSize:20, fontWeight:700, color:T.navy }}>{selectedReport.grade || "—"}</div>
                </div>
                <StatusBadge status="completed"/>
              </motion.div>
            )}
            <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:14, marginBottom:32 }}>
              <StatCard icon={<AwardIcon size={15}/>} label="Average Score" value={`${avgScore}%`}  sub="Across all exams" delay={0} accent/>
              <StatCard icon={<CheckIcon size={15}/>}  label="Passed"       value={completedExams.filter(e=>(e.score||0)>=70).length} sub="Above 70% threshold" delay={0.05}/>
              <StatCard icon={<StarIcon size={15}/>}   label="Best Score"   value={completedExams.length?`${Math.max(...completedExams.map(e=>e.score||0))}%`:"—"} sub="Personal best" delay={0.1}/>
            </div>
            <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} transition={{ duration:0.4, delay:0.15 }}
              style={{ background:T.white, border:`1px solid ${T.rule}`, borderRadius:4, overflow:"hidden" }}>
              <div style={{ display:"grid", gridTemplateColumns:"90px 1fr 120px 100px 90px 100px",
                padding:"12px 24px", borderBottom:`1px solid ${T.rule}`, background:T.parchment }}>
                {["Code","Examination","Subject","Score","Grade","Status"].map(h => (
                  <span key={h} style={{ fontFamily:"IBM Plex Sans", fontSize:11, fontWeight:500, color:T.inkLight,
                    textTransform:"uppercase", letterSpacing:"0.08em" }}>{h}</span>
                ))}
              </div>
              {completedExams.length === 0 ? (
                <div style={{ padding:"48px 24px", textAlign:"center" }}>
                  <p style={{ fontFamily:"IBM Plex Sans", fontSize:14, color:T.inkLight }}>No completed exams yet.</p>
                </div>
              ) : completedExams.map((exam,i) => (
                <div key={exam.id}
                  style={{ display:"grid", gridTemplateColumns:"90px 1fr 120px 100px 90px 100px",
                    padding:"16px 24px", borderBottom:i<completedExams.length-1?`1px solid ${T.ruleLight}`:"none",
                    alignItems:"center", transition:"background 0.15s", cursor:"default",
                    background:String(exam.id)===highlightedExamId?T.greenLight:"transparent",
                    boxShadow:String(exam.id)===highlightedExamId?`inset 4px 0 0 ${T.green}`:"none" }}
                  onMouseEnter={e => e.currentTarget.style.background=T.parchment}
                  onMouseLeave={e => e.currentTarget.style.background=String(exam.id)===highlightedExamId?T.greenLight:"transparent"}>
                  <span style={{ fontFamily:"IBM Plex Mono", fontSize:11, color:T.inkLight }}>{exam.code}</span>
                  <span style={{ fontFamily:"IBM Plex Sans", fontSize:14, color:T.ink, fontWeight:500 }}>{exam.title}</span>
                  <span style={{ fontFamily:"IBM Plex Sans", fontSize:12, color:T.inkMid }}>{exam.subject}</span>
                  <span style={{ fontFamily:"Fraunces, serif", fontSize:18, fontWeight:700, letterSpacing:"-0.02em",
                    color:(exam.score||0)>=70?T.green:(exam.score||0)>=50?T.amber:T.red }}>{exam.score}%</span>
                  <span style={{ fontFamily:"IBM Plex Mono", fontSize:13, fontWeight:600, color:T.navy }}>{exam.grade}</span>
                  <StatusBadge status="completed"/>
                </div>
              ))}
            </motion.div>
          </>
        )}

        {/* ── PROFILE TAB ── */}
        {activeTab === "profile" && (
          <>
            <motion.div initial={{ opacity:0, y:10 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.4 }}
              style={{ marginBottom:32 }}>
              <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:6 }}>
                <div style={{ height:1, width:28, background:T.navy }}/>
                <span style={{ fontFamily:"IBM Plex Sans", fontSize:11, fontWeight:500, color:T.navy, textTransform:"uppercase", letterSpacing:"0.12em" }}>Account</span>
              </div>
              <h1 style={{ fontFamily:"Fraunces, serif", fontSize:"clamp(24px,3vw,34px)", fontWeight:600, color:T.ink, letterSpacing:"-0.03em" }}>Profile & Settings</h1>
            </motion.div>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:20 }}>
              <motion.div initial={{ opacity:0, y:12 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.4, delay:0.05 }}
                style={{ background:T.white, border:`1px solid ${T.rule}`, borderRadius:4, overflow:"hidden" }}>
                <div style={{ padding:"16px 24px", borderBottom:`1px solid ${T.rule}`, background:T.navy }}>
                  <span style={{ fontFamily:"IBM Plex Sans", fontSize:11, fontWeight:500, color:"rgba(255,255,255,0.7)", textTransform:"uppercase", letterSpacing:"0.1em" }}>Account Information</span>
                </div>
                <div style={{ padding:"24px" }}>
                  <div style={{ display:"flex", alignItems:"center", gap:16, marginBottom:28, paddingBottom:24, borderBottom:`1px solid ${T.ruleLight}` }}>
                    <div style={{ width:56, height:56, background:T.navy, borderRadius:"50%", display:"flex", alignItems:"center", justifyContent:"center" }}>
                      <span style={{ fontFamily:"Fraunces, serif", fontSize:24, fontWeight:700, color:T.white }}>
                        {(user?.full_name || "C")[0].toUpperCase()}
                      </span>
                    </div>
                    <div>
                      <div style={{ fontFamily:"Fraunces, serif", fontSize:20, fontWeight:600, color:T.ink, letterSpacing:"-0.02em" }}>{user?.full_name || "Candidate"}</div>
                      <div style={{ fontFamily:"IBM Plex Mono", fontSize:11, color:T.inkLight, letterSpacing:"0.04em", marginTop:3 }}>{user?.email}</div>
                    </div>
                  </div>
                  {[
                    { label:"Full Name",  value:user?.full_name || "—" },
                    { label:"Email",      value:user?.email     || "—" },
                    { label:"Role",       value:"Candidate" },
                    { label:"Account ID", value:user?.id ? `#${String(user.id).slice(0,8).toUpperCase()}` : "—" },
                    { label:"Status",     value:"Active" },
                  ].map(f => (
                    <div key={f.label} style={{ display:"flex", justifyContent:"space-between", alignItems:"center",
                      padding:"12px 0", borderBottom:`1px solid ${T.ruleLight}` }}>
                      <span style={{ fontFamily:"IBM Plex Sans", fontSize:12, fontWeight:500, color:T.inkLight, textTransform:"uppercase", letterSpacing:"0.07em" }}>{f.label}</span>
                      <span style={{ fontFamily:f.label==="Account ID"?"IBM Plex Mono":"IBM Plex Sans", fontSize:13, color:T.ink }}>{f.value}</span>
                    </div>
                  ))}
                </div>
              </motion.div>
              <motion.div initial={{ opacity:0, y:12 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.4, delay:0.1 }}
                style={{ background:T.white, border:`1px solid ${T.rule}`, borderRadius:4, overflow:"hidden" }}>
                <div style={{ padding:"16px 24px", borderBottom:`1px solid ${T.rule}`, background:T.navy }}>
                  <span style={{ fontFamily:"IBM Plex Sans", fontSize:11, fontWeight:500, color:"rgba(255,255,255,0.7)", textTransform:"uppercase", letterSpacing:"0.1em" }}>Exam Summary</span>
                </div>
                <div style={{ padding:"24px" }}>
                  {[
                    { label:"Total Assigned", value:exams.length },
                    { label:"Completed",      value:completedExams.length },
                    { label:"Available Now",  value:availableExams.length },
                    { label:"Missed",         value:exams.filter(e=>e.status==="missed").length },
                    { label:"Average Score",  value:avgScore?`${avgScore}%`:"—" },
                  ].map((f,i) => (
                    <div key={f.label} style={{ display:"flex", justifyContent:"space-between", alignItems:"center",
                      padding:"14px 0", borderBottom:i<4?`1px solid ${T.ruleLight}`:"none" }}>
                      <span style={{ fontFamily:"IBM Plex Sans", fontSize:13, color:T.inkMid }}>{f.label}</span>
                      <span style={{ fontFamily:"Fraunces, serif", fontSize:18, fontWeight:700, color:T.navy, letterSpacing:"-0.02em" }}>{f.value}</span>
                    </div>
                  ))}
                  <button onClick={handleLogout}
                    style={{ marginTop:24, width:"100%", padding:"10px 0", background:T.red, color:T.white, border:"none", borderRadius:3,
                      fontFamily:"IBM Plex Sans", fontSize:13, fontWeight:600, cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", gap:7 }}>
                    <LogOutIcon size={13} color="white"/> Sign Out
                  </button>
                </div>
              </motion.div>
            </div>
          </>
        )}
      </main>

      <AnimatePresence>
        {examModal && (
          <StartExamModal exam={examModal} onConfirm={handleConfirm} onCancel={() => setExamModal(null)}/>
        )}
      </AnimatePresence>
    </div>
  )
}
