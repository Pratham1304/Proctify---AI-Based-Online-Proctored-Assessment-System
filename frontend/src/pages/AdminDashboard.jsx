import { useEffect, useMemo, useState, useCallback } from "react"
import { useNavigate } from "react-router-dom"
import { motion } from "framer-motion"
import { useAuth } from "../context/AuthContext"
import {
  getAdminStats,
  getAdminUsers,
  setAdminUserActive,
  getAdminExams,
  getAdminReports,
} from "../api/examService"

const T = {
  navy: "#1B2D4F", navyLight: "#243D6B", navyFaint: "#EEF1F7",
  ink: "#1A1A1A", inkMid: "#4A4A4A", inkLight: "#7A7A7A", inkFaint: "#ADADAD",
  rule: "#E2DED8", ruleLight: "#F0EDE8", parchment: "#F8F7F4", white: "#FFFFFF",
  amber: "#D4760A", amberLight: "#FDF3E3", amberBorder: "#EEC07A",
  green: "#1A6641", greenLight: "#E8F4EE", greenBorder: "#7ABFA0",
  red: "#B83232", redLight: "#FAE8E8", redBorder: "#DFA0A0",
}

const Ic = ({ d, size=16, color="currentColor", sw=1.5, fill="none" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke={color}
    strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">{d}</svg>
)
const ShieldIcon = (p) => <Ic {...p} d={<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>}/>
const UsersIcon = (p) => <Ic {...p} d={<><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></>}/>
const FileTextIcon = (p) => <Ic {...p} d={<><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></>}/>
const BarIcon = (p) => <Ic {...p} d={<><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></>}/>
const AlertIcon = (p) => <Ic {...p} d={<><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></>}/>
const EyeIcon = (p) => <Ic {...p} d={<><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></>}/>
const LogOutIcon = (p) => <Ic {...p} d={<><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></>}/>
const RefreshIcon = (p) => <Ic {...p} d={<><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></>}/>
const SearchIcon = (p) => <Ic {...p} d={<><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></>}/>

const StatusBadge = ({ status }) => {
  const key = String(status || "").toLowerCase()
  const map = {
    active: { label:"Active", bg:T.greenLight, color:T.green, border:T.greenBorder },
    completed: { label:"Completed", bg:T.ruleLight, color:T.inkMid, border:T.rule },
    scheduled: { label:"Scheduled", bg:T.navyFaint, color:T.navy, border:"#A8B8D0" },
    draft: { label:"Draft", bg:T.ruleLight, color:T.inkMid, border:T.rule },
    in_progress: { label:"In Progress", bg:T.amberLight, color:T.amber, border:T.amberBorder },
    terminated: { label:"Terminated", bg:T.redLight, color:T.red, border:T.redBorder },
    missed: { label:"Missed", bg:T.redLight, color:T.red, border:T.redBorder },
    candidate: { label:"Candidate", bg:T.navyFaint, color:T.navy, border:"#A8B8D0" },
    examiner: { label:"Examiner", bg:T.greenLight, color:T.green, border:T.greenBorder },
    admin: { label:"Admin", bg:T.amberLight, color:T.amber, border:T.amberBorder },
  }
  const s = map[key] || { label: status || "Unknown", bg:T.ruleLight, color:T.inkMid, border:T.rule }
  return (
    <span style={{ display:"inline-flex", alignItems:"center", gap:5, padding:"3px 9px",
      background:s.bg, border:`1px solid ${s.border}`, borderRadius:3,
      fontFamily:"IBM Plex Sans", fontSize:11, fontWeight:500, color:s.color, letterSpacing:"0.04em", whiteSpace:"nowrap" }}>
      <span style={{ width:5, height:5, borderRadius:"50%", background:s.color, flexShrink:0 }}/>
      {s.label}
    </span>
  )
}

const StatCard = ({ icon, label, value, sub, accent=false, warn=false, delay=0 }) => (
  <motion.div initial={{ opacity:0, y:12 }} animate={{ opacity:1, y:0 }}
    transition={{ duration:0.4, delay }}
    style={{ background:accent?T.navy:warn?T.amberLight:T.white,
      border:`1px solid ${accent?"transparent":warn?T.amberBorder:T.rule}`, borderRadius:4,
      padding:"20px 22px", display:"flex", flexDirection:"column", gap:12 }}>
    <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between" }}>
      <span style={{ fontFamily:"IBM Plex Sans", fontSize:11, fontWeight:600, color:accent?"rgba(255,255,255,0.58)":warn?T.amber:T.inkLight, textTransform:"uppercase", letterSpacing:"0.09em" }}>{label}</span>
      <span style={{ color:accent?"rgba(255,255,255,0.5)":warn?T.amber:T.inkFaint }}>{icon}</span>
    </div>
    <div>
      <div style={{ fontFamily:"Fraunces, serif", fontSize:31, fontWeight:700, lineHeight:1, color:accent?T.white:warn?T.amber:T.ink }}>{value ?? 0}</div>
      {sub && <div style={{ fontFamily:"IBM Plex Sans", fontSize:12, color:accent?"rgba(255,255,255,0.48)":warn?T.amber:T.inkLight, marginTop:5 }}>{sub}</div>}
    </div>
  </motion.div>
)

const Shell = ({ children, activeTab, setActiveTab }) => {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const nav = [
    { id:"overview", label:"Overview", icon:<BarIcon size={14}/> },
    { id:"users", label:"Users", icon:<UsersIcon size={14}/> },
    { id:"exams", label:"Exams", icon:<FileTextIcon size={14}/> },
    { id:"reports", label:"Reports", icon:<EyeIcon size={14}/> },
  ]

  const handleLogout = async () => {
    await logout()
    navigate("/")
  }

  return (
    <div style={{ minHeight:"100vh", background:T.parchment, display:"flex", fontFamily:"IBM Plex Sans, sans-serif" }}>
      <aside style={{ width:248, background:T.navy, color:T.white, display:"flex", flexDirection:"column", position:"fixed", inset:"0 auto 0 0" }}>
        <div style={{ padding:"26px 24px", borderBottom:"1px solid rgba(255,255,255,0.08)" }}>
          <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:18 }}>
            <ShieldIcon size={22} color="white"/>
            <div>
              <div style={{ fontFamily:"Fraunces, serif", fontSize:22, fontWeight:700, letterSpacing:"-0.02em" }}>Proctify</div>
              <div style={{ fontFamily:"IBM Plex Mono", fontSize:10, color:"rgba(255,255,255,0.45)", letterSpacing:"0.1em" }}>ADMIN CONTROL</div>
            </div>
          </div>
          <div style={{ padding:"10px 12px", background:"rgba(255,255,255,0.06)", borderRadius:4 }}>
            <div style={{ fontSize:13, fontWeight:600 }}>{user?.full_name || "Admin"}</div>
            <div style={{ fontFamily:"IBM Plex Mono", fontSize:10, color:"rgba(255,255,255,0.45)", marginTop:2 }}>{user?.email}</div>
          </div>
        </div>
        <nav style={{ padding:"18px 12px", flex:1 }}>
          {nav.map(item => (
            <button key={item.id} onClick={() => setActiveTab(item.id)}
              style={{ width:"100%", display:"flex", alignItems:"center", gap:11, padding:"11px 12px", marginBottom:4,
                background:activeTab===item.id?"rgba(255,255,255,0.1)":"transparent",
                color:activeTab===item.id?T.white:"rgba(255,255,255,0.58)", border:"none", borderRadius:3,
                cursor:"pointer", fontFamily:"IBM Plex Sans", fontSize:13, fontWeight:activeTab===item.id?600:400, textAlign:"left" }}>
              {item.icon}{item.label}
            </button>
          ))}
        </nav>
        <div style={{ padding:12, borderTop:"1px solid rgba(255,255,255,0.08)" }}>
          <button onClick={handleLogout} style={{ width:"100%", display:"flex", alignItems:"center", gap:10,
            padding:"11px 12px", background:"transparent", color:"rgba(255,255,255,0.55)", border:"none",
            borderRadius:3, cursor:"pointer", fontSize:13 }}>
            <LogOutIcon size={14}/> Sign Out
          </button>
        </div>
      </aside>
      <main style={{ marginLeft:248, flex:1, minHeight:"100vh" }}>{children}</main>
    </div>
  )
}

const Toolbar = ({ title, subtitle, onRefresh, search, setSearch }) => (
  <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:16, marginBottom:24 }}>
    <div>
      <h1 style={{ fontFamily:"Fraunces, serif", fontSize:30, fontWeight:700, color:T.ink, margin:0, letterSpacing:"-0.03em" }}>{title}</h1>
      <p style={{ fontSize:13, color:T.inkLight, marginTop:5 }}>{subtitle}</p>
    </div>
    <div style={{ display:"flex", gap:10, alignItems:"center" }}>
      {setSearch && (
        <label style={{ display:"flex", alignItems:"center", gap:8, background:T.white, border:`1px solid ${T.rule}`, borderRadius:3, padding:"9px 11px", minWidth:260 }}>
          <SearchIcon size={14} color={T.inkLight}/>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search"
            style={{ border:"none", outline:"none", background:"transparent", fontFamily:"IBM Plex Sans", fontSize:13, color:T.ink, width:"100%" }}/>
        </label>
      )}
      <button onClick={onRefresh}
        style={{ display:"flex", alignItems:"center", gap:7, padding:"10px 14px", background:T.navy, color:T.white,
          border:"none", borderRadius:3, cursor:"pointer", fontSize:13, fontWeight:600 }}>
        <RefreshIcon size={13} color="white"/> Refresh
      </button>
    </div>
  </div>
)

const Table = ({ columns, rows, empty }) => (
  <div style={{ background:T.white, border:`1px solid ${T.rule}`, borderRadius:4, overflow:"hidden" }}>
    <div style={{ overflowX:"auto" }}>
      <table style={{ width:"100%", borderCollapse:"collapse", minWidth:900 }}>
        <thead>
          <tr style={{ background:T.ruleLight }}>
            {columns.map(col => (
              <th key={col.key} style={{ padding:"12px 14px", textAlign:"left", fontFamily:"IBM Plex Sans",
                fontSize:10, fontWeight:700, color:T.inkLight, textTransform:"uppercase", letterSpacing:"0.08em",
                borderBottom:`1px solid ${T.rule}` }}>{col.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr><td colSpan={columns.length} style={{ padding:"28px 14px", color:T.inkLight, fontSize:13 }}>{empty}</td></tr>
          ) : rows.map((row, i) => (
            <tr key={row.id || row.session_id || i} style={{ borderBottom:i===rows.length-1?"none":`1px solid ${T.ruleLight}` }}>
              {columns.map(col => (
                <td key={col.key} style={{ padding:"13px 14px", fontSize:13, color:T.inkMid, verticalAlign:"middle" }}>
                  {col.render ? col.render(row) : row[col.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
)

const formatDate = (value) => {
  if (!value) return "-"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "-"
  return date.toLocaleString([], { month:"short", day:"2-digit", hour:"2-digit", minute:"2-digit" })
}

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState("overview")
  const [stats, setStats] = useState(null)
  const [users, setUsers] = useState([])
  const [exams, setExams] = useState([])
  const [reports, setReports] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [search, setSearch] = useState("")

  useEffect(() => {
    const link = document.createElement("link")
    link.rel = "stylesheet"
    link.href = "https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=IBM+Plex+Sans:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500;600&display=swap"
    document.head.appendChild(link)
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const [statsData, usersData, examsData, reportsData] = await Promise.all([
        getAdminStats(),
        getAdminUsers(),
        getAdminExams(),
        getAdminReports(),
      ])
      setStats(statsData)
      setUsers(usersData)
      setExams(examsData)
      setReports(reportsData)
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to load admin data")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const filteredUsers = useMemo(() => {
    const q = search.toLowerCase()
    return users.filter(u => [u.name, u.email, u.role].some(v => String(v || "").toLowerCase().includes(q)))
  }, [users, search])

  const filteredExams = useMemo(() => {
    const q = search.toLowerCase()
    return exams.filter(e => [e.code, e.title, e.subject, e.examiner, e.status].some(v => String(v || "").toLowerCase().includes(q)))
  }, [exams, search])

  const filteredReports = useMemo(() => {
    const q = search.toLowerCase()
    return reports.filter(r => [r.candidate, r.candidate_email, r.exam, r.code, r.examiner, r.status].some(v => String(v || "").toLowerCase().includes(q)))
  }, [reports, search])

  const toggleUser = async (user) => {
    const next = !user.is_active
    setUsers(prev => prev.map(u => u.id === user.id ? { ...u, is_active: next } : u))
    try {
      await setAdminUserActive(user.id, next)
    } catch {
      setUsers(prev => prev.map(u => u.id === user.id ? { ...u, is_active: !next } : u))
    }
  }

  const pageStyle = { padding:"30px 34px 48px" }

  return (
    <Shell activeTab={activeTab} setActiveTab={(tab) => { setSearch(""); setActiveTab(tab) }}>
      <div style={pageStyle}>
        {error && (
          <div style={{ marginBottom:18, padding:"12px 14px", background:T.redLight, border:`1px solid ${T.redBorder}`, borderRadius:3, color:T.red, fontSize:13 }}>
            {error}
          </div>
        )}

        {activeTab === "overview" && (
          <>
            <Toolbar title="Admin Dashboard" subtitle="Platform-wide health, usage, and proctoring risk." onRefresh={load}/>
            {loading ? <div style={{ color:T.inkLight }}>Loading admin overview...</div> : (
              <>
                <div style={{ display:"grid", gridTemplateColumns:"repeat(4, minmax(0, 1fr))", gap:14, marginBottom:24 }}>
                  <StatCard icon={<UsersIcon size={16}/>} label="Total Users" value={stats?.total_users} sub={`${stats?.candidates || 0} candidates`} accent/>
                  <StatCard icon={<FileTextIcon size={16}/>} label="Total Exams" value={stats?.total_exams} sub={`${stats?.examiners || 0} examiners`}/>
                  <StatCard icon={<EyeIcon size={16}/>} label="Live Sessions" value={stats?.live_sessions} sub={`${stats?.completed_sessions || 0} completed`}/>
                  <StatCard icon={<AlertIcon size={16}/>} label="High Risk" value={stats?.high_risk_sessions} sub={`${stats?.total_violations || 0} violations`} warn/>
                </div>
                <div style={{ display:"grid", gridTemplateColumns:"1.2fr 1fr", gap:16 }}>
                  <Table
                    empty="No recent sessions."
                    columns={[
                      { key:"candidate", label:"Candidate" },
                      { key:"exam", label:"Exam", render:r => `${r.code} - ${r.exam}` },
                      { key:"status", label:"Status", render:r => <StatusBadge status={r.status}/> },
                      { key:"score", label:"Score", render:r => r.score == null ? "-" : `${r.score}%` },
                      { key:"risk_score", label:"Risk", render:r => `${Math.round(r.risk_score || 0)}%` },
                    ]}
                    rows={reports.slice(0, 8)}
                  />
                  <div style={{ background:T.white, border:`1px solid ${T.rule}`, borderRadius:4, padding:22 }}>
                    <div style={{ fontFamily:"IBM Plex Sans", fontSize:11, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.09em", color:T.inkLight, marginBottom:18 }}>Platform Mix</div>
                    {[
                      ["Candidates", stats?.candidates || 0, T.navy],
                      ["Examiners", stats?.examiners || 0, T.green],
                      ["Admins", stats?.admins || 0, T.amber],
                      ["Average Score", `${stats?.avg_score || 0}%`, T.inkMid],
                    ].map(([label, value, color]) => (
                      <div key={label} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"12px 0", borderBottom:`1px solid ${T.ruleLight}` }}>
                        <span style={{ color:T.inkMid, fontSize:13 }}>{label}</span>
                        <span style={{ color, fontFamily:"IBM Plex Mono", fontWeight:600 }}>{value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </>
        )}

        {activeTab === "users" && (
          <>
            <Toolbar title="User Management" subtitle="Review users and control account access." onRefresh={load} search={search} setSearch={setSearch}/>
            <Table
              empty="No users found."
              columns={[
                { key:"name", label:"User", render:u => <div><div style={{ color:T.ink, fontWeight:600 }}>{u.name}</div><div style={{ fontFamily:"IBM Plex Mono", fontSize:11, color:T.inkLight }}>{u.email}</div></div> },
                { key:"role", label:"Role", render:u => <StatusBadge status={u.role}/> },
                { key:"is_active", label:"Access", render:u => <StatusBadge status={u.is_active ? "active" : "terminated"}/> },
                { key:"sessions", label:"Sessions" },
                { key:"exams_created", label:"Exams Created" },
                { key:"created_at", label:"Created", render:u => formatDate(u.created_at) },
                { key:"action", label:"Action", render:u => (
                  <button onClick={() => toggleUser(u)}
                    style={{ padding:"7px 12px", background:u.is_active?T.redLight:T.greenLight,
                      color:u.is_active?T.red:T.green, border:`1px solid ${u.is_active?T.redBorder:T.greenBorder}`,
                      borderRadius:3, cursor:"pointer", fontSize:12, fontWeight:600 }}>
                    {u.is_active ? "Deactivate" : "Activate"}
                  </button>
                ) },
              ]}
              rows={filteredUsers}
            />
          </>
        )}

        {activeTab === "exams" && (
          <>
            <Toolbar title="Exam Oversight" subtitle="All exams across examiners, assignments, attempts, and flags." onRefresh={load} search={search} setSearch={setSearch}/>
            <Table
              empty="No exams found."
              columns={[
                { key:"title", label:"Exam", render:e => <div><div style={{ color:T.ink, fontWeight:600 }}>{e.title}</div><div style={{ fontFamily:"IBM Plex Mono", fontSize:11, color:T.inkLight }}>{e.code} / {e.subject}</div></div> },
                { key:"status", label:"Status", render:e => <StatusBadge status={e.status}/> },
                { key:"examiner", label:"Examiner", render:e => <div><div>{e.examiner}</div><div style={{ fontFamily:"IBM Plex Mono", fontSize:11, color:T.inkLight }}>{e.examiner_email}</div></div> },
                { key:"candidate_count", label:"Candidates" },
                { key:"session_count", label:"Attempts" },
                { key:"completed_count", label:"Completed" },
                { key:"violation_count", label:"Flags" },
                { key:"avg_score", label:"Avg Score", render:e => e.avg_score == null ? "-" : `${e.avg_score}%` },
              ]}
              rows={filteredExams}
            />
          </>
        )}

        {activeTab === "reports" && (
          <>
            <Toolbar title="Reports" subtitle="Recent session outcomes and proctoring risk across the platform." onRefresh={load} search={search} setSearch={setSearch}/>
            <Table
              empty="No report rows found."
              columns={[
                { key:"candidate", label:"Candidate", render:r => <div><div style={{ color:T.ink, fontWeight:600 }}>{r.candidate}</div><div style={{ fontFamily:"IBM Plex Mono", fontSize:11, color:T.inkLight }}>{r.candidate_email}</div></div> },
                { key:"exam", label:"Exam", render:r => <div><div>{r.exam}</div><div style={{ fontFamily:"IBM Plex Mono", fontSize:11, color:T.inkLight }}>{r.code}</div></div> },
                { key:"examiner", label:"Examiner" },
                { key:"status", label:"Status", render:r => <StatusBadge status={r.status}/> },
                { key:"score", label:"Score", render:r => r.score == null ? "-" : `${r.score}% ${r.grade || ""}` },
                { key:"answered", label:"Answered", render:r => `${r.answered}/${r.total_questions}` },
                { key:"violations", label:"Flags" },
                { key:"risk_score", label:"Risk", render:r => `${Math.round(r.risk_score || 0)}%` },
                { key:"submitted_at", label:"Submitted", render:r => formatDate(r.submitted_at) },
              ]}
              rows={filteredReports}
            />
          </>
        )}
      </div>
    </Shell>
  )
}
