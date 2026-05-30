import { useState, useEffect, useCallback, useRef } from "react"
import { useNavigate } from "react-router-dom"
import { motion, AnimatePresence } from "framer-motion"
import { useAuth } from "../context/AuthContext"
import {
  getExams, getExam, createExam, deleteExam, updateExam,
  saveQuestions, assignCandidates,
  getExaminerStats, getCandidates, getCandidateOptions, getActiveFlags,
  getAllResults, getLiveSessions,
} from "../api/examService"

const T = {
  navy:        "#1B2D4F", navyLight:   "#243D6B", navyFaint:  "#EEF1F7",
  ink:         "#1A1A1A", inkMid:      "#4A4A4A", inkLight:   "#7A7A7A",
  inkFaint:    "#ADADAD", rule:        "#E2DED8", ruleLight:  "#F0EDE8",
  parchment:   "#F8F7F4", white:       "#FFFFFF",
  amber:       "#D4760A", amberLight:  "#FDF3E3", amberBorder:"#EEC07A",
  green:       "#1A6641", greenLight:  "#E8F4EE", greenBorder:"#7ABFA0",
  red:         "#B83232", redLight:    "#FAE8E8", redBorder:  "#DFA0A0",
}

const Ic = ({ d, size=16, color="currentColor", sw=1.5, fill="none" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">{d}</svg>
)
const ShieldIcon  = (p) => <Ic {...p} d={<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>}/>
const LogOutIcon  = (p) => <Ic {...p} d={<><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></>}/>
const GridIcon    = (p) => <Ic {...p} d={<><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></>}/>
const FileTextIcon= (p) => <Ic {...p} d={<><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></>}/>
const UsersIcon   = (p) => <Ic {...p} d={<><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></>}/>
const AlertIcon   = (p) => <Ic {...p} d={<><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></>}/>
const CheckIcon   = (p) => <Ic {...p} d={<polyline points="20 6 9 17 4 12"/>} sw={2.5}/>
const ClockIcon   = (p) => <Ic {...p} d={<><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></>}/>
const PlusIcon    = (p) => <Ic {...p} d={<><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></>}/>
const EyeIcon     = (p) => <Ic {...p} d={<><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></>}/>
const EditIcon    = (p) => <Ic {...p} d={<><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></>}/>
const TrashIcon   = (p) => <Ic {...p} d={<><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></>}/>
const BarIcon     = (p) => <Ic {...p} d={<><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></>}/>
const ChevronRight= (p) => <Ic {...p} d={<polyline points="9 18 15 12 9 6"/>} sw={2}/>
const XIcon       = (p) => <Ic {...p} d={<><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></>} sw={2}/>
const SendIcon    = (p) => <Ic {...p} d={<><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></>}/>
const FlagIcon    = (p) => <Ic {...p} d={<><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></>}/>
const LockIcon    = (p) => <Ic {...p} d={<><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></>}/>
const AwardIcon   = (p) => <Ic {...p} d={<><circle cx="12" cy="8" r="7"/><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/></>}/>
const RefreshIcon = (p) => <Ic {...p} d={<><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></>}/>
const CalendarIcon= (p) => <Ic {...p} d={<><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></>}/>

const StatusBadge = ({ status }) => {
  const map = {
    active:      { label:"Active",      bg:T.greenLight,  color:T.green,  border:T.greenBorder },
    draft:       { label:"Draft",       bg:T.ruleLight,   color:T.inkMid, border:T.rule },
    scheduled:   { label:"Scheduled",   bg:T.navyFaint,   color:T.navy,   border:"#A8B8D0" },
    completed:   { label:"Completed",   bg:T.ruleLight,   color:T.inkMid, border:T.rule },
    low:         { label:"Low",         bg:T.greenLight,  color:T.green,  border:T.greenBorder },
    medium:      { label:"Medium",      bg:T.amberLight,  color:T.amber,  border:T.amberBorder },
    high:        { label:"High",        bg:T.redLight,    color:T.red,    border:T.redBorder },
  }
  const s = map[status] || map.draft
  return (
    <span style={{ display:"inline-flex", alignItems:"center", gap:5, padding:"3px 9px",
      background:s.bg, border:`1px solid ${s.border}`, borderRadius:3,
      fontFamily:"IBM Plex Sans", fontSize:11, fontWeight:500, color:s.color, letterSpacing:"0.04em" }}>
      <span style={{ width:5, height:5, borderRadius:"50%", background:s.color, flexShrink:0 }}/>
      {s.label}
    </span>
  )
}

const StatCard = ({ icon, label, value, sub, delay=0, accent=false, warn=false }) => (
  <motion.div initial={{ opacity:0, y:12 }} animate={{ opacity:1, y:0 }}
    transition={{ duration:0.45, delay, ease:[0.22,1,0.36,1] }}
    style={{ background:accent?T.navy:warn?T.amberLight:T.white,
      border:`1px solid ${accent?"transparent":warn?T.amberBorder:T.rule}`,
      borderRadius:4, padding:"22px 24px", display:"flex", flexDirection:"column", gap:14 }}>
    <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between" }}>
      <span style={{ fontFamily:"IBM Plex Sans", fontSize:11, fontWeight:500, letterSpacing:"0.09em",
        textTransform:"uppercase", color:accent?"rgba(255,255,255,0.55)":warn?T.amber:T.inkLight }}>{label}</span>
      <div style={{ color:accent?"rgba(255,255,255,0.45)":warn?T.amber:T.inkFaint }}>{icon}</div>
    </div>
    <div>
      <div style={{ fontFamily:"Fraunces, serif", fontSize:32, fontWeight:700, letterSpacing:"-0.03em",
        lineHeight:1, color:accent?T.white:warn?T.amber:T.ink }}>{value}</div>
      {sub && <div style={{ fontFamily:"IBM Plex Sans", fontSize:12, marginTop:5,
        color:accent?"rgba(255,255,255,0.45)":warn?T.amber:T.inkLight }}>{sub}</div>}
    </div>
  </motion.div>
)

// ── CREATE EXAM MODAL ─────────────────────────────────────────────────────────
const CreateExamModal = ({ onClose, onCreated }) => {
  const [form, setForm] = useState({ title:"", code:"", subject:"", duration_mins:"60", scheduled_at:"", scheduled_time:"", passing_score:"70", randomize:true })
  const [loading, setLoading] = useState(false)
  const [error, setError]     = useState("")
  const set = k => e => setForm(f => ({...f, [k]: e.target.value}))

  const inp = { width:"100%", padding:"9px 11px", fontFamily:"IBM Plex Sans", fontSize:13, color:T.ink,
    background:T.parchment, border:`1px solid ${T.rule}`, borderRadius:3, outline:"none", boxSizing:"border-box" }
  const lbl = { display:"block", fontFamily:"IBM Plex Sans", fontSize:10, fontWeight:500, color:T.inkLight,
    textTransform:"uppercase", letterSpacing:"0.09em", marginBottom:5 }

  const handleCreate = async () => {
    if (!form.title || !form.code || !form.subject) { setError("Title, code, and subject are required"); return }
    setLoading(true); setError("")
    try {
      let scheduled_at = null
      if (form.scheduled_at) {
        scheduled_at = new Date(`${form.scheduled_at}T${form.scheduled_time || "00:00"}`).toISOString()
      }
      const data = await createExam({
        title: form.title, code: form.code, subject: form.subject,
        duration_mins: parseInt(form.duration_mins),
        passing_score: parseInt(form.passing_score),
        randomize: form.randomize,
        scheduled_at,
        status: "draft",
      })
      onCreated(data)
      onClose()
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to create exam")
    } finally { setLoading(false) }
  }

  return (
    <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }}
      style={{ position:"fixed", inset:0, background:"rgba(10,18,32,0.55)", zIndex:200,
        display:"flex", alignItems:"center", justifyContent:"center", padding:24 }}>
      <motion.div initial={{ opacity:0, scale:0.97, y:12 }} animate={{ opacity:1, scale:1, y:0 }}
        exit={{ opacity:0, scale:0.97 }} transition={{ duration:0.25, ease:[0.22,1,0.36,1] }}
        style={{ background:T.white, border:`1px solid ${T.rule}`, borderRadius:4, width:"100%", maxWidth:560,
          overflow:"hidden", boxShadow:"0 24px 80px rgba(0,0,0,0.18)", maxHeight:"90vh", overflowY:"auto" }}>
        <div style={{ background:T.navy, padding:"16px 24px", display:"flex", alignItems:"center", justifyContent:"space-between", position:"sticky", top:0 }}>
          <div style={{ display:"flex", alignItems:"center", gap:10 }}>
            <FileTextIcon size={14} color="rgba(255,255,255,0.6)"/>
            <span style={{ fontFamily:"IBM Plex Sans", fontSize:11, fontWeight:500, color:"rgba(255,255,255,0.75)", textTransform:"uppercase", letterSpacing:"0.1em" }}>Create New Examination</span>
          </div>
          <button onClick={onClose} style={{ background:"none", border:"none", cursor:"pointer", display:"flex" }}>
            <XIcon size={16} color="rgba(255,255,255,0.6)"/>
          </button>
        </div>
        <div style={{ padding:"28px" }}>
          {error && (
            <div style={{ marginBottom:16, padding:"9px 12px", background:T.redLight, border:`1px solid ${T.redBorder}`, borderRadius:3,
              fontFamily:"IBM Plex Sans", fontSize:12, color:T.red }}>{error}</div>
          )}
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16, marginBottom:16 }}>
            <div style={{ gridColumn:"1/-1" }}>
              <label style={lbl}>Examination Title</label>
              <input value={form.title} onChange={set("title")} placeholder="e.g. Data Structures — Final Exam" style={inp}/>
            </div>
            <div>
              <label style={lbl}>Exam Code</label>
              <input value={form.code} onChange={set("code")} placeholder="e.g. CS-401" style={inp}/>
            </div>
            <div>
              <label style={lbl}>Subject</label>
              <input value={form.subject} onChange={set("subject")} placeholder="e.g. Computer Science" style={inp}/>
            </div>
            <div>
              <label style={lbl}>Duration (minutes)</label>
              <input type="number" value={form.duration_mins} onChange={set("duration_mins")} style={inp}/>
            </div>
            <div>
              <label style={lbl}>Passing Score (%)</label>
              <input type="number" value={form.passing_score} onChange={set("passing_score")} style={inp}/>
            </div>
            <div>
              <label style={lbl}>Scheduled Date</label>
              <input type="date" value={form.scheduled_at} onChange={set("scheduled_at")} style={inp}/>
            </div>
            <div>
              <label style={lbl}>Scheduled Time</label>
              <input type="time" value={form.scheduled_time} onChange={set("scheduled_time")} style={inp}/>
            </div>
            <div style={{ gridColumn:"1/-1" }}>
              <label style={lbl}>Randomize Questions</label>
              <select value={form.randomize?"yes":"no"} onChange={e => setForm(f => ({...f, randomize:e.target.value==="yes"}))} style={{...inp}}>
                <option value="yes">Yes — randomize per candidate</option>
                <option value="no">No — fixed order</option>
              </select>
            </div>
          </div>
          <div style={{ padding:"12px 14px", background:T.navyFaint, border:`1px solid #A8B8D0`, borderRadius:3, marginBottom:20 }}>
            <div style={{ display:"flex", alignItems:"center", gap:7, marginBottom:4 }}>
              <LockIcon size={12} color={T.navy}/>
              <span style={{ fontFamily:"IBM Plex Sans", fontSize:12, fontWeight:500, color:T.navy }}>AI proctoring enabled by default</span>
            </div>
          </div>
          <div style={{ display:"flex", gap:10 }}>
            <button onClick={onClose}
              style={{ flex:1, padding:"10px 0", background:"none", border:`1px solid ${T.rule}`, borderRadius:3, fontFamily:"IBM Plex Sans", fontSize:13, color:T.inkMid, cursor:"pointer" }}>Cancel</button>
            <button onClick={handleCreate} disabled={loading}
              style={{ flex:2, padding:"10px 0", background:T.navy, color:T.white, border:"none", borderRadius:3,
                fontFamily:"IBM Plex Sans", fontSize:13, fontWeight:600, cursor:"pointer",
                display:"flex", alignItems:"center", justifyContent:"center", gap:8, opacity:loading?0.7:1 }}>
              {loading ? "Creating…" : <><PlusIcon size={13} color="white"/> Create Examination</>}
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}

// ── CONFIGURE EXAM MODAL ─────────────────────────────────────────────────────
const ConfigureExamModal = ({ exam, onClose, onSaved }) => {
  const blankQuestion = () => ({ text:"", options:["", "", "", ""], correct_idx:0 })
  const [detail, setDetail] = useState(null)
  const [questions, setQuestions] = useState([blankQuestion()])
  const [candidates, setCandidates] = useState([])
  const [selectedIds, setSelectedIds] = useState([])
  const [status, setStatus] = useState(exam.status || "draft")
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  const inp = { width:"100%", padding:"8px 10px", fontFamily:"IBM Plex Sans", fontSize:12, color:T.ink,
    background:T.parchment, border:`1px solid ${T.rule}`, borderRadius:3, outline:"none", boxSizing:"border-box" }
  const lbl = { display:"block", fontFamily:"IBM Plex Sans", fontSize:10, fontWeight:500, color:T.inkLight,
    textTransform:"uppercase", letterSpacing:"0.09em", marginBottom:5 }

  useEffect(() => {
    let active = true
    const load = async () => {
      setLoading(true); setError("")
      try {
        const [examDetail, options] = await Promise.all([getExam(exam.id), getCandidateOptions()])
        if (!active) return
        setDetail(examDetail)
        setStatus(examDetail.status)
        setCandidates(options)
        setSelectedIds((examDetail.assigned_candidate_ids || []).map(String))
        setQuestions(examDetail.questions?.length ? examDetail.questions.map(q => ({
          text: q.text,
          options: [...q.options, "", "", "", ""].slice(0, 4),
          correct_idx: q.correct_idx ?? 0,
        })) : [blankQuestion()])
      } catch (err) {
        if (active) setError(err.response?.data?.detail || "Failed to load exam setup")
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => { active = false }
  }, [exam.id])

  const updateQuestion = (idx, patch) => {
    setQuestions(prev => prev.map((q, i) => i === idx ? { ...q, ...patch } : q))
  }
  const updateOption = (qIdx, optIdx, value) => {
    setQuestions(prev => prev.map((q, i) => i === qIdx
      ? { ...q, options: q.options.map((opt, j) => j === optIdx ? value : opt) }
      : q
    ))
  }
  const toggleCandidate = (id) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])
  }

  const handleSave = async () => {
    const cleaned = questions.map(q => ({
      text: q.text.trim(),
      options: q.options.map(o => o.trim()).filter(Boolean),
      correct_idx: Number(q.correct_idx) || 0,
    })).filter(q => q.text || q.options.length)

    if (cleaned.length === 0) { setError("Add at least one question"); return }
    const invalid = cleaned.find(q => q.options.length < 2 || q.correct_idx >= q.options.length)
    if (invalid) { setError("Each question needs at least two options and a valid answer"); return }

    setSaving(true); setError("")
    try {
      await saveQuestions(exam.id, cleaned)
      await assignCandidates(exam.id, selectedIds)
      const updated = await updateExam(exam.id, { status })
      onSaved(updated)
      onClose()
    } catch (err) {
      const detail = err.response?.data?.detail
      setError(typeof detail === "string" ? detail : detail?.[0]?.msg || err.message || "Failed to save exam setup")
    } finally {
      setSaving(false)
    }
  }

  return (
    <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }}
      style={{ position:"fixed", inset:0, background:"rgba(10,18,32,0.55)", zIndex:200,
        display:"flex", alignItems:"center", justifyContent:"center", padding:24 }}>
      <motion.div initial={{ opacity:0, scale:0.97, y:12 }} animate={{ opacity:1, scale:1, y:0 }}
        exit={{ opacity:0, scale:0.97 }} transition={{ duration:0.25, ease:[0.22,1,0.36,1] }}
        style={{ background:T.white, border:`1px solid ${T.rule}`, borderRadius:4, width:"100%", maxWidth:860,
          overflow:"hidden", boxShadow:"0 24px 80px rgba(0,0,0,0.18)", maxHeight:"90vh", overflowY:"auto" }}>
        <div style={{ background:T.navy, padding:"16px 24px", display:"flex", alignItems:"center", justifyContent:"space-between", position:"sticky", top:0, zIndex:1 }}>
          <div style={{ display:"flex", alignItems:"center", gap:10 }}>
            <FileTextIcon size={14} color="rgba(255,255,255,0.6)"/>
            <span style={{ fontFamily:"IBM Plex Sans", fontSize:11, fontWeight:500, color:"rgba(255,255,255,0.75)", textTransform:"uppercase", letterSpacing:"0.1em" }}>
              Configure {exam.code}
            </span>
          </div>
          <button onClick={onClose} style={{ background:"none", border:"none", cursor:"pointer", display:"flex" }}>
            <XIcon size={16} color="rgba(255,255,255,0.6)"/>
          </button>
        </div>
        <div style={{ padding:24 }}>
          {error && (
            <div style={{ marginBottom:16, padding:"9px 12px", background:T.redLight, border:`1px solid ${T.redBorder}`, borderRadius:3,
              fontFamily:"IBM Plex Sans", fontSize:12, color:T.red }}>{error}</div>
          )}
          {loading ? (
            <p style={{ fontFamily:"IBM Plex Sans", fontSize:13, color:T.inkLight }}>Loading exam setup...</p>
          ) : (
            <>
              <div style={{ display:"grid", gridTemplateColumns:"1fr 220px", gap:18, marginBottom:22 }}>
                <div>
                  <div style={{ fontFamily:"Fraunces, serif", fontSize:22, fontWeight:600, color:T.ink, letterSpacing:"-0.02em" }}>{detail?.title}</div>
                  <div style={{ fontFamily:"IBM Plex Sans", fontSize:12, color:T.inkLight, marginTop:4 }}>{detail?.subject} · {detail?.duration_mins} min</div>
                </div>
                <div>
                  <label style={lbl}>Exam Status</label>
                  <select value={status} onChange={e => setStatus(e.target.value)} style={inp}>
                    <option value="draft">Draft</option>
                    <option value="scheduled">Scheduled</option>
                    <option value="active">Active</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
              </div>

              <div style={{ display:"grid", gridTemplateColumns:"1.4fr 0.8fr", gap:20 }}>
                <div>
                  <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
                    <label style={{...lbl, marginBottom:0}}>Questions</label>
                    <button onClick={() => setQuestions(prev => [...prev, blankQuestion()])}
                      style={{ display:"flex", alignItems:"center", gap:5, padding:"6px 10px", background:T.navyFaint, color:T.navy,
                        border:`1px solid #A8B8D0`, borderRadius:3, fontFamily:"IBM Plex Sans", fontSize:12, cursor:"pointer" }}>
                      <PlusIcon size={12}/> Add Question
                    </button>
                  </div>
                  <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
                    {questions.map((q, qIdx) => (
                      <div key={qIdx} style={{ border:`1px solid ${T.rule}`, borderRadius:4, padding:14, background:T.parchment }}>
                        <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:10 }}>
                          <span style={{ fontFamily:"IBM Plex Mono", fontSize:11, color:T.inkLight }}>Q{qIdx + 1}</span>
                          <input value={q.text} onChange={e => updateQuestion(qIdx, { text:e.target.value })}
                            placeholder="Question text" style={{...inp, background:T.white}}/>
                          {questions.length > 1 && (
                            <button onClick={() => setQuestions(prev => prev.filter((_, i) => i !== qIdx))}
                              style={{ padding:"7px", background:T.redLight, color:T.red, border:`1px solid ${T.redBorder}`, borderRadius:3, cursor:"pointer", display:"flex" }}>
                              <TrashIcon size={12}/>
                            </button>
                          )}
                        </div>
                        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8 }}>
                          {q.options.map((opt, optIdx) => (
                            <label key={optIdx} style={{ display:"flex", alignItems:"center", gap:7 }}>
                              <input type="radio" name={`correct-${qIdx}`} checked={Number(q.correct_idx) === optIdx}
                                onChange={() => updateQuestion(qIdx, { correct_idx:optIdx })}/>
                              <input value={opt} onChange={e => updateOption(qIdx, optIdx, e.target.value)}
                                placeholder={`Option ${optIdx + 1}`} style={{...inp, background:T.white}}/>
                            </label>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <label style={lbl}>Assign Candidates</label>
                  <div style={{ border:`1px solid ${T.rule}`, borderRadius:4, maxHeight:410, overflowY:"auto", background:T.parchment }}>
                    {candidates.length === 0 ? (
                      <p style={{ padding:14, fontFamily:"IBM Plex Sans", fontSize:12, color:T.inkLight }}>No candidate accounts found.</p>
                    ) : candidates.map(c => (
                      <label key={c.id} style={{ display:"flex", alignItems:"center", gap:10, padding:"10px 12px", borderBottom:`1px solid ${T.ruleLight}`, cursor:"pointer" }}>
                        <input type="checkbox" checked={selectedIds.includes(c.id)} onChange={() => toggleCandidate(c.id)}/>
                        <span style={{ flex:1 }}>
                          <div style={{ fontFamily:"IBM Plex Sans", fontSize:12, fontWeight:500, color:T.ink }}>{c.name}</div>
                          <div style={{ fontFamily:"IBM Plex Mono", fontSize:10, color:T.inkLight, marginTop:1 }}>{c.email}</div>
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>

              <div style={{ display:"flex", gap:10, marginTop:22 }}>
                <button onClick={onClose}
                  style={{ flex:1, padding:"10px 0", background:"none", border:`1px solid ${T.rule}`, borderRadius:3, fontFamily:"IBM Plex Sans", fontSize:13, color:T.inkMid, cursor:"pointer" }}>Cancel</button>
                <button onClick={handleSave} disabled={saving}
                  style={{ flex:2, padding:"10px 0", background:T.navy, color:T.white, border:"none", borderRadius:3,
                    fontFamily:"IBM Plex Sans", fontSize:13, fontWeight:600, cursor:"pointer", opacity:saving?0.7:1 }}>
                  {saving ? "Saving..." : "Save Setup"}
                </button>
              </div>
            </>
          )}
        </div>
      </motion.div>
    </motion.div>
  )
}

// ── CANDIDATE DETAIL DRAWER ───────────────────────────────────────────────────
const CandidateDrawer = ({ candidate, onClose }) => {
  if (!candidate) return null
  const rC = candidate.risk_score >= 60 ? T.red : candidate.risk_score >= 30 ? T.amber : T.green
  const risk = candidate.risk_score >= 60 ? "high" : candidate.risk_score >= 30 ? "medium" : "low"

  return (
    <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }}
      style={{ position:"fixed", inset:0, background:"rgba(10,18,32,0.4)", zIndex:200, display:"flex", justifyContent:"flex-end" }}>
      <motion.div initial={{ x:360 }} animate={{ x:0 }} exit={{ x:360 }}
        transition={{ duration:0.3, ease:[0.22,1,0.36,1] }}
        style={{ width:380, background:T.white, height:"100vh", overflowY:"auto", borderLeft:`1px solid ${T.rule}`, boxShadow:"-8px 0 40px rgba(0,0,0,0.1)" }}>
        <div style={{ background:T.navy, padding:"16px 20px", display:"flex", alignItems:"center", justifyContent:"space-between" }}>
          <span style={{ fontFamily:"IBM Plex Sans", fontSize:11, fontWeight:500, color:"rgba(255,255,255,0.7)", textTransform:"uppercase", letterSpacing:"0.1em" }}>Candidate Detail</span>
          <button onClick={onClose} style={{ background:"none", border:"none", cursor:"pointer", display:"flex" }}>
            <XIcon size={16} color="rgba(255,255,255,0.6)"/>
          </button>
        </div>
        <div style={{ padding:20 }}>
          <div style={{ display:"flex", alignItems:"center", gap:14, marginBottom:24, paddingBottom:20, borderBottom:`1px solid ${T.rule}` }}>
            <div style={{ width:48, height:48, background:T.navy, borderRadius:"50%", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
              <span style={{ fontFamily:"Fraunces, serif", fontSize:20, fontWeight:700, color:T.white }}>{candidate.name[0]}</span>
            </div>
            <div>
              <div style={{ fontFamily:"Fraunces, serif", fontSize:18, fontWeight:600, color:T.ink, letterSpacing:"-0.02em" }}>{candidate.name}</div>
              <div style={{ fontFamily:"IBM Plex Mono", fontSize:11, color:T.inkLight, marginTop:2 }}>{candidate.exam_code} · In Progress</div>
            </div>
          </div>
          <div style={{ marginBottom:20 }}>
            <div style={{ fontFamily:"IBM Plex Sans", fontSize:10, fontWeight:500, color:T.inkLight, textTransform:"uppercase", letterSpacing:"0.09em", marginBottom:12 }}>Live Metrics</div>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8 }}>
              {[
                { l:"Elapsed",      v:candidate.elapsed,          warn:false },
                { l:"Progress",     v:`${candidate.progress}%`,   warn:false },
                { l:"Violations",   v:candidate.violation_count,  warn:candidate.violation_count > 3 },
                { l:"Risk Score",   v:`${Math.round(candidate.risk_score)}%`, warn:candidate.risk_score > 50 },
              ].map(m => (
                <div key={m.l} style={{ padding:"10px 12px", background:m.warn?T.amberLight:T.parchment, border:`1px solid ${m.warn?T.amberBorder:T.rule}`, borderRadius:3 }}>
                  <div style={{ fontFamily:"IBM Plex Sans", fontSize:9, fontWeight:500, color:T.inkLight, textTransform:"uppercase", letterSpacing:"0.07em", marginBottom:3 }}>{m.l}</div>
                  <div style={{ fontFamily:"IBM Plex Mono", fontSize:13, fontWeight:600, color:m.warn?T.amber:T.ink }}>{m.v}</div>
                </div>
              ))}
            </div>
          </div>
          <div style={{ marginBottom:20, padding:"14px", background:risk==="high"?T.redLight:risk==="medium"?T.amberLight:T.greenLight,
            border:`1px solid ${rC}33`, borderRadius:3 }}>
            <div style={{ display:"flex", justifyContent:"space-between", marginBottom:8 }}>
              <span style={{ fontFamily:"IBM Plex Sans", fontSize:12, fontWeight:500, color:rC }}>Risk Level</span>
              <span style={{ fontFamily:"IBM Plex Mono", fontSize:12, fontWeight:700, color:rC, textTransform:"uppercase" }}>{risk}</span>
            </div>
            <div style={{ height:4, background:"rgba(0,0,0,0.08)", borderRadius:2, overflow:"hidden" }}>
              <div style={{ height:"100%", background:rC, borderRadius:2, width:`${Math.min(candidate.risk_score,100)}%` }}/>
            </div>
          </div>
          <div style={{ fontFamily:"IBM Plex Sans", fontSize:10, fontWeight:500, color:T.inkLight, textTransform:"uppercase", letterSpacing:"0.09em", marginBottom:10 }}>Actions</div>
          <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
            <button style={{ padding:"10px 14px", background:T.navy, color:T.white, border:"none", borderRadius:3, fontFamily:"IBM Plex Sans", fontSize:13, fontWeight:500, cursor:"pointer", display:"flex", alignItems:"center", gap:8, justifyContent:"center" }}>
              <SendIcon size={13} color="white"/> Send Warning
            </button>
            <button style={{ padding:"10px 14px", background:T.amberLight, color:T.amber, border:`1px solid ${T.amberBorder}`, borderRadius:3, fontFamily:"IBM Plex Sans", fontSize:13, fontWeight:500, cursor:"pointer", display:"flex", alignItems:"center", gap:8, justifyContent:"center" }}>
              <FlagIcon size={13}/> Flag Session
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}

// ── MAIN ──────────────────────────────────────────────────────────────────────
export default function ExaminerDashboard() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const [activeTab, setActiveTab]       = useState("overview")
  const [showCreate, setShowCreate]     = useState(false)
  const [configExam, setConfigExam]      = useState(null)
  const [selectedCandidate, setSelected]= useState(null)
  const [liveFilter, setLiveFilter]     = useState("all")

  // Data
  const [exams, setExams]       = useState([])
  const [stats, setStats]       = useState(null)
  const [flags, setFlags]       = useState([])
  const [results, setResults]   = useState([])
  const [candidates, setCandidates] = useState([])
  const [liveSessions, setLive] = useState([])

  const [loading, setLoading]   = useState(true)
  const [error, setError]       = useState(null)
  const liveInterval = useRef(null)

  useEffect(() => {
    const link = document.createElement("link")
    link.rel = "stylesheet"
    link.href = "https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,300;0,9..144,600;0,9..144,700;1,9..144,300;1,9..144,400&family=IBM+Plex+Sans:wght@300;400;500;600&family=IBM+Plex+Mono:wght@400;500;600&display=swap"
    document.head.appendChild(link)
  }, [])

  const loadAll = useCallback(async () => {
    setLoading(true); setError(null)
    try {
      const examsData = await getExams()
      setExams(examsData)
      const statsData = await getExaminerStats()
      setStats(statsData)
      const flagsData = await getActiveFlags()
      setFlags(flagsData)
    } catch (err) {
      setError("Failed to load dashboard data. Check your connection and try again.")
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [])

  // Use a ref to prevent StrictMode double-invoke from firing duplicate requests
  const loadedRef = useRef(false)
  useEffect(() => {
    if (loadedRef.current) return
    loadedRef.current = true
    loadAll()
  }, [loadAll])

  // Load tab-specific data lazily
  useEffect(() => {
    if (activeTab === "results" && results.length === 0) {
      getAllResults().then(setResults).catch(console.error)
    }
    if (activeTab === "candidates" && candidates.length === 0) {
      getCandidates().then(setCandidates).catch(console.error)
    }
    if (activeTab === "live") {
      // Poll live sessions every 5s
      const loadLive = async () => {
        const activeExam = exams.find(e => e.status === "active")
        if (activeExam) {
          try { const data = await getLiveSessions(activeExam.id); setLive(data) } catch {}
        }
      }
      loadLive()
      liveInterval.current = setInterval(loadLive, 5000)
      return () => clearInterval(liveInterval.current)
    }
  }, [activeTab, exams])

  const handleLogout  = async () => { await logout(); navigate("/") }
  const handleCreated = (exam) => setExams(prev => [exam, ...prev])
  const handleConfigured = (exam) => {
    setExams(prev => prev.map(e => e.id === exam.id ? exam : e))
    loadAll()
  }
  const handleDelete  = async (examId) => {
    if (!confirm("Delete this exam? This cannot be undone.")) return
    try { await deleteExam(examId); setExams(prev => prev.filter(e => e.id !== examId)) }
    catch (err) { alert(err.response?.data?.detail || "Delete failed") }
  }

  const activeExams = exams.filter(e => e.status === "active")
  const highRisk    = liveSessions.filter(c => c.risk_score >= 60)
  const filteredLive = liveFilter === "all" ? liveSessions
    : liveSessions.filter(c => {
        const risk = c.risk_score >= 60 ? "high" : c.risk_score >= 30 ? "medium" : "low"
        return risk === liveFilter
      })

  const TABS = [
    { id:"overview",   label:"Overview",     icon:<GridIcon size={14}/> },
    { id:"exams",      label:"Examinations", icon:<FileTextIcon size={14}/> },
    { id:"live",       label:"Live Monitor", icon:<EyeIcon size={14}/> },
    { id:"results",    label:"Results",      icon:<BarIcon size={14}/> },
    { id:"candidates", label:"Candidates",   icon:<UsersIcon size={14}/> },
  ]

  if (loading) return (
    <div style={{ minHeight:"100vh", background:T.parchment, display:"flex", alignItems:"center", justifyContent:"center" }}>
      <div style={{ textAlign:"center" }}>
        <motion.div style={{ width:32, height:32, border:`2px solid ${T.rule}`, borderTop:`2px solid ${T.navy}`, borderRadius:"50%", margin:"0 auto 16px" }}
          animate={{ rotate:360 }} transition={{ duration:1, repeat:Infinity, ease:"linear" }}/>
        <p style={{ fontFamily:"IBM Plex Sans", fontSize:13, color:T.inkLight }}>Loading dashboard…</p>
      </div>
    </div>
  )

  return (
    <div style={{ minHeight:"100vh", background:T.parchment, color:T.ink, fontFamily:"IBM Plex Sans, sans-serif" }}>

      {/* NAVBAR */}
      <motion.nav initial={{ opacity:0 }} animate={{ opacity:1 }} transition={{ duration:0.3 }}
        style={{ background:T.white, borderBottom:`1px solid ${T.rule}`, position:"sticky", top:0, zIndex:50 }}>
        <div style={{ maxWidth:1280, margin:"0 auto", padding:"0 32px", display:"flex", alignItems:"center", justifyContent:"space-between", height:60 }}>
          <div style={{ display:"flex", alignItems:"center", gap:10 }}>
            <div style={{ width:32, height:32, background:T.navy, borderRadius:3, display:"flex", alignItems:"center", justifyContent:"center" }}>
              <ShieldIcon size={15} color="white"/>
            </div>
            <span style={{ fontFamily:"Fraunces, serif", fontSize:20, fontWeight:700, color:T.navy, letterSpacing:"-0.02em" }}>Proctify</span>
            <div style={{ width:1, height:18, background:T.rule, marginLeft:4 }}/>
            <span style={{ fontFamily:"IBM Plex Sans", fontSize:12, color:T.inkLight }}>Examiner Portal</span>
          </div>
          <div style={{ display:"flex", alignItems:"center", gap:4 }}>
            {TABS.map(tab => (
              <button key={tab.id} onClick={() => setActiveTab(tab.id)}
                style={{ display:"flex", alignItems:"center", gap:6, padding:"6px 14px",
                  background:activeTab===tab.id?T.navyFaint:"none",
                  color:activeTab===tab.id?T.navy:T.inkMid,
                  border:`1px solid ${activeTab===tab.id?"#A8B8D0":"transparent"}`,
                  borderRadius:3, fontFamily:"IBM Plex Sans", fontSize:13,
                  fontWeight:activeTab===tab.id?600:400, cursor:"pointer", transition:"all 0.15s", position:"relative" }}>
                {tab.icon}{tab.label}
                {tab.id==="live" && activeExams.length>0 && (
                  <span style={{ width:6,height:6,borderRadius:"50%",background:T.green,position:"absolute",top:4,right:4 }}/>
                )}
                {tab.id==="overview" && flags.length>0 && (
                  <span style={{ padding:"1px 5px",background:T.red,borderRadius:9,fontFamily:"IBM Plex Mono",fontSize:9,color:T.white,lineHeight:"14px" }}>{flags.length}</span>
                )}
              </button>
            ))}
          </div>
          <div style={{ display:"flex", alignItems:"center", gap:12 }}>
            <button onClick={() => setShowCreate(true)}
              style={{ display:"flex", alignItems:"center", gap:7, padding:"7px 16px",
                background:T.navy, color:T.white, border:"none", borderRadius:3,
                fontFamily:"IBM Plex Sans", fontSize:13, fontWeight:600, cursor:"pointer" }}>
              <PlusIcon size={13} color="white"/> New Exam
            </button>
            <div style={{ textAlign:"right" }}>
              <div style={{ fontFamily:"IBM Plex Sans", fontSize:13, fontWeight:500, color:T.ink }}>{user?.full_name || "Examiner"}</div>
              <div style={{ fontFamily:"IBM Plex Mono", fontSize:10, color:T.inkLight }}>{user?.email}</div>
            </div>
            <div style={{ width:34,height:34,background:T.navy,borderRadius:"50%",display:"flex",alignItems:"center",justifyContent:"center" }}>
              <span style={{ fontFamily:"Fraunces, serif",fontSize:14,fontWeight:700,color:T.white }}>{(user?.full_name||"E")[0].toUpperCase()}</span>
            </div>
            <button onClick={handleLogout}
              style={{ display:"flex",alignItems:"center",gap:6,padding:"6px 12px",background:"none",border:`1px solid ${T.rule}`,borderRadius:3,fontFamily:"IBM Plex Sans",fontSize:12,color:T.inkMid,cursor:"pointer",transition:"all 0.15s" }}
              onMouseEnter={e=>{e.currentTarget.style.borderColor=T.red;e.currentTarget.style.color=T.red}}
              onMouseLeave={e=>{e.currentTarget.style.borderColor=T.rule;e.currentTarget.style.color=T.inkMid}}>
              <LogOutIcon size={13}/> Sign Out
            </button>
          </div>
        </div>
      </motion.nav>

      <main style={{ maxWidth:1280, margin:"0 auto", padding:"40px 32px 64px" }}>
        {error && (
          <div style={{ marginBottom:20, padding:"12px 16px", background:T.redLight, border:`1px solid ${T.redBorder}`,
            borderRadius:4, display:"flex", alignItems:"center", justifyContent:"space-between" }}>
            <span style={{ fontFamily:"IBM Plex Sans", fontSize:13, color:T.red }}>{error}</span>
            <button onClick={() => loadAll()} style={{ padding:"5px 12px", background:T.red, color:"white", border:"none", borderRadius:3, cursor:"pointer", fontFamily:"IBM Plex Sans", fontSize:12, display:"flex", alignItems:"center", gap:5 }}>
              <RefreshIcon size={11} color="white"/> Retry
            </button>
          </div>
        )}

        {/* ═══ OVERVIEW ═══ */}
        {activeTab === "overview" && (
          <>
            <motion.div initial={{ opacity:0, y:10 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.4 }}
              style={{ marginBottom:36 }}>
              <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:6 }}>
                <div style={{ height:1,width:28,background:T.navy }}/>
                <span style={{ fontFamily:"IBM Plex Sans",fontSize:11,fontWeight:500,color:T.navy,textTransform:"uppercase",letterSpacing:"0.12em" }}>Examiner Dashboard</span>
              </div>
              <div style={{ display:"flex", alignItems:"flex-end", justifyContent:"space-between" }}>
                <h1 style={{ fontFamily:"Fraunces, serif",fontSize:"clamp(26px,3vw,36px)",fontWeight:600,color:T.ink,letterSpacing:"-0.03em",lineHeight:1.1 }}>
                  Good afternoon, <em style={{ fontStyle:"italic",color:T.navy }}>{(user?.full_name||"Examiner").split(" ")[0]}.</em>
                </h1>
                <span style={{ fontFamily:"IBM Plex Mono",fontSize:11,color:T.inkLight,letterSpacing:"0.04em" }}>
                  {new Date().toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"long"})}
                </span>
              </div>
            </motion.div>

            <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:14, marginBottom:28 }}>
              <StatCard icon={<FileTextIcon size={15}/>} label="Total Exams"    value={stats?.total_exams ?? "—"}    sub="Across all subjects"              delay={0}    accent/>
              <StatCard icon={<EyeIcon size={15}/>}      label="Active Now"     value={stats?.active_exams ?? "—"}   sub={`${stats?.live_sessions||0} in session`} delay={0.05}/>
              <StatCard icon={<AlertIcon size={15}/>}    label="Active Flags"   value={flags.length}                 sub="Require review"                   delay={0.1}  warn={flags.length>0}/>
              <StatCard icon={<AwardIcon size={15}/>}    label="Avg. Pass Rate" value={`${stats?.avg_pass_rate??0}%`} sub="Completed exams"                 delay={0.15}/>
            </div>

            {highRisk.length > 0 && (
              <motion.div initial={{ opacity:0,y:8 }} animate={{ opacity:1,y:0 }} transition={{ duration:0.4,delay:0.2 }}
                style={{ marginBottom:28,padding:"14px 20px",background:T.redLight,border:`1px solid ${T.redBorder}`,borderRadius:4,display:"flex",alignItems:"center",gap:12 }}>
                <motion.div animate={{ scale:[1,1.15,1] }} transition={{ duration:1.8,repeat:Infinity }}>
                  <AlertIcon size={16} color={T.red}/>
                </motion.div>
                <span style={{ fontFamily:"IBM Plex Sans",fontSize:13,fontWeight:500,color:T.red,flex:1 }}>
                  {highRisk.length} candidate{highRisk.length>1?"s":""} flagged as high risk in active session
                </span>
                <button onClick={() => setActiveTab("live")}
                  style={{ display:"flex",alignItems:"center",gap:5,padding:"6px 14px",background:T.red,color:T.white,border:"none",borderRadius:3,fontFamily:"IBM Plex Sans",fontSize:12,fontWeight:600,cursor:"pointer" }}>
                  Monitor Live <ChevronRight size={12} color="white"/>
                </button>
              </motion.div>
            )}

            <div style={{ display:"grid", gridTemplateColumns:"1fr 360px", gap:20 }}>
              {/* Exams list */}
              <div>
                <div style={{ display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:16,paddingBottom:14,borderBottom:`1px solid ${T.rule}` }}>
                  <h2 style={{ fontFamily:"Fraunces, serif",fontSize:18,fontWeight:600,color:T.ink,letterSpacing:"-0.02em" }}>Active & Scheduled</h2>
                  <button onClick={() => setActiveTab("exams")} style={{ display:"flex",alignItems:"center",gap:4,fontFamily:"IBM Plex Sans",fontSize:12,color:T.navy,background:"none",border:"none",cursor:"pointer" }}>
                    All exams <ChevronRight size={12}/>
                  </button>
                </div>
                {exams.filter(e=>e.status!=="completed").length === 0 ? (
                  <div style={{ padding:"40px 24px",textAlign:"center",background:T.white,border:`1px solid ${T.rule}`,borderRadius:4 }}>
                    <p style={{ fontFamily:"IBM Plex Sans",fontSize:13,color:T.inkLight }}>No active exams. Create one to get started.</p>
                  </div>
                ) : exams.filter(e=>e.status!=="completed").map((exam,i) => (
                  <motion.div key={exam.id} initial={{ opacity:0,y:10 }} animate={{ opacity:1,y:0 }}
                    transition={{ duration:0.4,delay:0.1+i*0.06 }}
                    style={{ background:T.white,border:`1px solid ${T.rule}`,borderRadius:4,overflow:"hidden",marginBottom:12,boxShadow:"0 1px 3px rgba(0,0,0,0.04)",transition:"box-shadow 0.2s" }}
                    onMouseEnter={e=>e.currentTarget.style.boxShadow="0 4px 16px rgba(0,0,0,0.07)"}
                    onMouseLeave={e=>e.currentTarget.style.boxShadow="0 1px 3px rgba(0,0,0,0.04)"}>
                    <div style={{ height:3,background:exam.status==="active"?T.green:exam.status==="scheduled"?T.navy:T.ruleLight }}/>
                    <div style={{ padding:"18px 20px",display:"flex",alignItems:"center",gap:16 }}>
                      <div style={{ flex:1 }}>
                        <div style={{ display:"flex",alignItems:"center",gap:10,marginBottom:6 }}>
                          <span style={{ fontFamily:"IBM Plex Mono",fontSize:10,color:T.inkLight }}>{exam.code}</span>
                          <StatusBadge status={exam.status}/>
                        </div>
                        <div style={{ fontFamily:"Fraunces, serif",fontSize:16,fontWeight:600,color:T.ink,letterSpacing:"-0.02em",marginBottom:8 }}>{exam.title}</div>
                        <div style={{ display:"flex",gap:16 }}>
                          {[{icon:<UsersIcon size={11}/>,l:`${exam.candidate_count} candidates`},{icon:<ClockIcon size={11}/>,l:`${exam.duration_mins} min`},{icon:<FileTextIcon size={11}/>,l:`${exam.question_count} questions`}].map((m,j) => (
                            <div key={j} style={{ display:"flex",alignItems:"center",gap:4 }}>
                              <span style={{ color:T.inkFaint }}>{m.icon}</span>
                              <span style={{ fontFamily:"IBM Plex Sans",fontSize:11,color:T.inkMid }}>{m.l}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div style={{ display:"flex",gap:8,flexShrink:0 }}>
                        {exam.status==="active" && (
                          <button onClick={()=>setActiveTab("live")}
                            style={{ display:"flex",alignItems:"center",gap:6,padding:"7px 14px",background:T.greenLight,color:T.green,border:`1px solid ${T.greenBorder}`,borderRadius:3,fontFamily:"IBM Plex Sans",fontSize:12,fontWeight:600,cursor:"pointer" }}>
                            <EyeIcon size={12}/> Monitor
                          </button>
                        )}
                        <button onClick={()=>handleDelete(exam.id)}
                          style={{ display:"flex",alignItems:"center",gap:6,padding:"7px 10px",background:T.redLight,color:T.red,border:`1px solid ${T.redBorder}`,borderRadius:3,cursor:"pointer" }}>
                          <TrashIcon size={12}/>
                        </button>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>

              {/* Flags feed */}
              <div>
                <div style={{ marginBottom:16,paddingBottom:14,borderBottom:`1px solid ${T.rule}` }}>
                  <h2 style={{ fontFamily:"Fraunces, serif",fontSize:18,fontWeight:600,color:T.ink,letterSpacing:"-0.02em" }}>Active Flags</h2>
                </div>
                {flags.length === 0 ? (
                  <p style={{ fontFamily:"IBM Plex Sans",fontSize:13,color:T.inkLight }}>No active flags.</p>
                ) : flags.map((flag,i) => (
                  <motion.div key={flag.id} initial={{ opacity:0,x:8 }} animate={{ opacity:1,x:0 }}
                    transition={{ duration:0.4,delay:0.1+i*0.06 }}
                    style={{ display:"flex",gap:12,padding:"14px 0",borderBottom:i<flags.length-1?`1px solid ${T.ruleLight}`:"none" }}>
                    <div style={{ width:28,height:28,borderRadius:"50%",flexShrink:0,marginTop:1,
                      background:flag.severity==="high"?T.redLight:T.amberLight,
                      border:`1px solid ${flag.severity==="high"?T.redBorder:T.amberBorder}`,
                      display:"flex",alignItems:"center",justifyContent:"center" }}>
                      <FlagIcon size={12} color={flag.severity==="high"?T.red:T.amber}/>
                    </div>
                    <div style={{ flex:1 }}>
                      <div style={{ fontFamily:"IBM Plex Sans",fontSize:13,fontWeight:500,color:T.ink,marginBottom:2 }}>{flag.candidate}</div>
                      <div style={{ fontFamily:"IBM Plex Sans",fontSize:12,color:T.inkMid,marginBottom:3 }}>{flag.reason}</div>
                      <span style={{ fontFamily:"IBM Plex Mono",fontSize:10,color:T.inkFaint }}>{flag.time}</span>
                    </div>
                    <StatusBadge status={flag.severity}/>
                  </motion.div>
                ))}
              </div>
            </div>
          </>
        )}

        {/* ═══ EXAMINATIONS ═══ */}
        {activeTab === "exams" && (
          <>
            <motion.div initial={{ opacity:0,y:10 }} animate={{ opacity:1,y:0 }} transition={{ duration:0.4 }}
              style={{ display:"flex",alignItems:"flex-end",justifyContent:"space-between",marginBottom:32 }}>
              <div>
                <div style={{ display:"flex",alignItems:"center",gap:12,marginBottom:6 }}>
                  <div style={{ height:1,width:28,background:T.navy }}/><span style={{ fontFamily:"IBM Plex Sans",fontSize:11,fontWeight:500,color:T.navy,textTransform:"uppercase",letterSpacing:"0.12em" }}>Examinations</span>
                </div>
                <h1 style={{ fontFamily:"Fraunces, serif",fontSize:"clamp(24px,3vw,34px)",fontWeight:600,color:T.ink,letterSpacing:"-0.03em" }}>All Examinations</h1>
              </div>
              <button onClick={()=>setShowCreate(true)}
                style={{ display:"flex",alignItems:"center",gap:7,padding:"9px 20px",background:T.navy,color:T.white,border:"none",borderRadius:3,fontFamily:"IBM Plex Sans",fontSize:13,fontWeight:600,cursor:"pointer" }}>
                <PlusIcon size={13} color="white"/> Create Examination
              </button>
            </motion.div>
            <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} transition={{ duration:0.4 }}
              style={{ background:T.white,border:`1px solid ${T.rule}`,borderRadius:4,overflow:"hidden" }}>
              <div style={{ display:"grid",gridTemplateColumns:"100px 1fr 120px 90px 100px 80px 140px",padding:"12px 24px",background:T.parchment,borderBottom:`1px solid ${T.rule}` }}>
                {["Code","Title","Subject","Duration","Candidates","Status","Actions"].map(h => (
                  <span key={h} style={{ fontFamily:"IBM Plex Sans",fontSize:11,fontWeight:500,color:T.inkLight,textTransform:"uppercase",letterSpacing:"0.08em" }}>{h}</span>
                ))}
              </div>
              {exams.length === 0 ? (
                <div style={{ padding:"48px 24px",textAlign:"center" }}>
                  <p style={{ fontFamily:"IBM Plex Sans",fontSize:14,color:T.inkLight }}>No exams yet. Create your first one.</p>
                </div>
              ) : exams.map((exam,i) => (
                <motion.div key={exam.id} initial={{ opacity:0 }} animate={{ opacity:1 }} transition={{ delay:0.04*i }}
                  style={{ display:"grid",gridTemplateColumns:"100px 1fr 120px 90px 100px 80px 140px",padding:"16px 24px",borderBottom:i<exams.length-1?`1px solid ${T.ruleLight}`:"none",alignItems:"center",transition:"background 0.15s" }}
                  onMouseEnter={e=>e.currentTarget.style.background=T.parchment}
                  onMouseLeave={e=>e.currentTarget.style.background="transparent"}>
                  <span style={{ fontFamily:"IBM Plex Mono",fontSize:11,color:T.inkLight }}>{exam.code}</span>
                  <div>
                    <div style={{ fontFamily:"IBM Plex Sans",fontSize:14,fontWeight:500,color:T.ink }}>{exam.title}</div>
                    <div style={{ fontFamily:"IBM Plex Sans",fontSize:11,color:T.inkLight,marginTop:2 }}>{exam.scheduled_at ? new Date(exam.scheduled_at).toLocaleDateString() : "Not scheduled"}</div>
                  </div>
                  <span style={{ fontFamily:"IBM Plex Sans",fontSize:12,color:T.inkMid }}>{exam.subject}</span>
                  <span style={{ fontFamily:"IBM Plex Mono",fontSize:12,color:T.inkMid }}>{exam.duration_mins} min</span>
                  <div style={{ display:"flex",alignItems:"center",gap:5 }}>
                    <UsersIcon size={12} color={T.inkFaint}/>
                    <span style={{ fontFamily:"IBM Plex Sans",fontSize:13,color:T.ink }}>{exam.candidate_count}</span>
                  </div>
                  <StatusBadge status={exam.status}/>
                  <div style={{ display:"flex",gap:6 }}>
                    <button onClick={()=>setConfigExam(exam)} style={{ padding:"5px 10px",background:T.navyFaint,border:`1px solid #A8B8D0`,borderRadius:3,fontFamily:"IBM Plex Sans",fontSize:11,color:T.navy,cursor:"pointer",display:"flex",alignItems:"center",gap:4 }}>
                      <EyeIcon size={11}/> View
                    </button>
                    <button onClick={()=>handleDelete(exam.id)} style={{ padding:"5px 8px",background:T.redLight,border:`1px solid ${T.redBorder}`,borderRadius:3,cursor:"pointer",display:"flex",alignItems:"center",color:T.red }}>
                      <TrashIcon size={11}/>
                    </button>
                  </div>
                </motion.div>
              ))}
            </motion.div>
          </>
        )}

        {/* ═══ LIVE MONITOR ═══ */}
        {activeTab === "live" && (
          <>
            <motion.div initial={{ opacity:0,y:10 }} animate={{ opacity:1,y:0 }} transition={{ duration:0.4 }} style={{ marginBottom:28 }}>
              <div style={{ display:"flex",alignItems:"center",gap:12,marginBottom:6 }}>
                <div style={{ height:1,width:28,background:T.navy }}/><span style={{ fontFamily:"IBM Plex Sans",fontSize:11,fontWeight:500,color:T.navy,textTransform:"uppercase",letterSpacing:"0.12em" }}>Live Monitoring</span>
              </div>
              <div style={{ display:"flex",alignItems:"flex-end",justifyContent:"space-between" }}>
                <h1 style={{ fontFamily:"Fraunces, serif",fontSize:"clamp(24px,3vw,34px)",fontWeight:600,color:T.ink,letterSpacing:"-0.03em" }}>
                  {exams.find(e=>e.status==="active")?.title || "No Active Exam"}
                </h1>
                <div style={{ display:"flex",alignItems:"center",gap:8 }}>
                  <motion.div style={{ width:8,height:8,borderRadius:"50%",background:T.green }}
                    animate={{ scale:[1,1.3,1] }} transition={{ duration:2,repeat:Infinity }}/>
                  <span style={{ fontFamily:"IBM Plex Mono",fontSize:11,color:T.green,letterSpacing:"0.06em" }}>
                    {liveSessions.length} CANDIDATES LIVE
                  </span>
                </div>
              </div>
            </motion.div>
            <div style={{ display:"flex",gap:8,marginBottom:20 }}>
              {[["all","All"],["low","Low Risk"],["medium","Medium Risk"],["high","High Risk"]].map(([val,label]) => (
                <button key={val} onClick={()=>setLiveFilter(val)}
                  style={{ padding:"6px 14px",borderRadius:3,fontFamily:"IBM Plex Sans",fontSize:12,fontWeight:liveFilter===val?600:400,cursor:"pointer",
                    background:liveFilter===val?(val==="high"?T.redLight:val==="medium"?T.amberLight:val==="low"?T.greenLight:T.navyFaint):T.white,
                    color:liveFilter===val?(val==="high"?T.red:val==="medium"?T.amber:val==="low"?T.green:T.navy):T.inkMid,
                    border:`1px solid ${liveFilter===val?(val==="high"?T.redBorder:val==="medium"?T.amberBorder:val==="low"?T.greenBorder:"#A8B8D0"):T.rule}`,
                    transition:"all 0.15s" }}>
                  {label}
                </button>
              ))}
            </div>
            {filteredLive.length === 0 ? (
              <div style={{ padding:"60px 24px",textAlign:"center",background:T.white,border:`1px solid ${T.rule}`,borderRadius:4 }}>
                <p style={{ fontFamily:"IBM Plex Sans",fontSize:14,color:T.inkLight }}>
                  {liveSessions.length === 0 ? "No active sessions right now." : "No sessions match this filter."}
                </p>
              </div>
            ) : (
              <div style={{ display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:14 }}>
                {filteredLive.map((c,i) => {
                  const riskLevel = c.risk_score>=60?"high":c.risk_score>=30?"medium":"low"
                  const rC = riskLevel==="high"?T.red:riskLevel==="medium"?T.amber:T.green
                  return (
                    <motion.div key={c.session_id} initial={{ opacity:0,y:12 }} animate={{ opacity:1,y:0 }}
                      transition={{ duration:0.4,delay:i*0.06 }} onClick={() => setSelected(c)}
                      style={{ background:T.white,border:`1px solid ${riskLevel==="high"?T.redBorder:riskLevel==="medium"?T.amberBorder:T.rule}`,borderRadius:4,overflow:"hidden",cursor:"pointer",transition:"box-shadow 0.2s" }}
                      onMouseEnter={e=>e.currentTarget.style.boxShadow="0 4px 16px rgba(0,0,0,0.08)"}
                      onMouseLeave={e=>e.currentTarget.style.boxShadow="none"}>
                      <div style={{ height:3,background:rC }}/>
                      <div style={{ padding:"16px 18px" }}>
                        <div style={{ display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:14 }}>
                          <div style={{ display:"flex",alignItems:"center",gap:10 }}>
                            <div style={{ width:32,height:32,background:T.navy,borderRadius:"50%",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0 }}>
                              <span style={{ fontFamily:"Fraunces, serif",fontSize:13,fontWeight:700,color:T.white }}>{c.name[0]}</span>
                            </div>
                            <div>
                              <div style={{ fontFamily:"IBM Plex Sans",fontSize:13,fontWeight:500,color:T.ink }}>{c.name}</div>
                              <div style={{ fontFamily:"IBM Plex Mono",fontSize:9,color:T.inkLight,marginTop:1 }}>{c.exam_code}</div>
                            </div>
                          </div>
                          <StatusBadge status={riskLevel}/>
                        </div>
                        <div style={{ marginBottom:12 }}>
                          <div style={{ display:"flex",justifyContent:"space-between",marginBottom:5 }}>
                            <span style={{ fontFamily:"IBM Plex Sans",fontSize:10,color:T.inkLight }}>Progress</span>
                            <span style={{ fontFamily:"IBM Plex Mono",fontSize:10,fontWeight:600,color:T.ink }}>{c.progress}%</span>
                          </div>
                          <div style={{ height:3,background:T.ruleLight,borderRadius:2,overflow:"hidden" }}>
                            <div style={{ height:"100%",width:`${c.progress}%`,background:T.navy,borderRadius:2 }}/>
                          </div>
                        </div>
                        <div style={{ display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:6 }}>
                          {[
                            { l:"Elapsed",    v:c.elapsed,           warn:false },
                            { l:"Violations", v:c.violation_count,   warn:c.violation_count>3 },
                            { l:"Risk",       v:`${Math.round(c.risk_score)}%`, warn:c.risk_score>50 },
                          ].map(m => (
                            <div key={m.l} style={{ padding:"6px 8px",background:m.warn?T.amberLight:T.parchment,borderRadius:3,border:`1px solid ${m.warn?T.amberBorder:T.ruleLight}` }}>
                              <div style={{ fontFamily:"IBM Plex Sans",fontSize:8,color:T.inkLight,textTransform:"uppercase",letterSpacing:"0.06em",marginBottom:2 }}>{m.l}</div>
                              <div style={{ fontFamily:"IBM Plex Mono",fontSize:11,fontWeight:600,color:m.warn?T.amber:T.ink }}>{m.v}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </motion.div>
                  )
                })}
              </div>
            )}
          </>
        )}

        {/* ═══ RESULTS ═══ */}
        {activeTab === "results" && (
          <>
            <motion.div initial={{ opacity:0,y:10 }} animate={{ opacity:1,y:0 }} transition={{ duration:0.4 }} style={{ marginBottom:32 }}>
              <div style={{ display:"flex",alignItems:"center",gap:12,marginBottom:6 }}>
                <div style={{ height:1,width:28,background:T.navy }}/><span style={{ fontFamily:"IBM Plex Sans",fontSize:11,fontWeight:500,color:T.navy,textTransform:"uppercase",letterSpacing:"0.12em" }}>Results</span>
              </div>
              <h1 style={{ fontFamily:"Fraunces, serif",fontSize:"clamp(24px,3vw,34px)",fontWeight:600,color:T.ink,letterSpacing:"-0.03em" }}>Candidate Results</h1>
            </motion.div>
            <div style={{ display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:14,marginBottom:28 }}>
              <StatCard icon={<UsersIcon size={15}/>} label="Total Submitted" value={results.length} sub="Across completed exams" delay={0} accent/>
              <StatCard icon={<CheckIcon size={15}/>}  label="Passed"  value={results.filter(r=>(r.score||0)>=70).length} sub="Above 70% threshold" delay={0.05}/>
              <StatCard icon={<BarIcon size={15}/>}    label="Avg. Score" value={results.length?`${Math.round(results.reduce((a,r)=>a+(r.score||0),0)/results.length)}%`:"—"} sub="All candidates" delay={0.1}/>
            </div>
            <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} transition={{ duration:0.4,delay:0.15 }}
              style={{ background:T.white,border:`1px solid ${T.rule}`,borderRadius:4,overflow:"hidden" }}>
              <div style={{ display:"grid",gridTemplateColumns:"1fr 100px 90px 80px 60px 80px",padding:"12px 24px",background:T.parchment,borderBottom:`1px solid ${T.rule}` }}>
                {["Candidate","Exam","Score","Grade","Flags","Status"].map(h => (
                  <span key={h} style={{ fontFamily:"IBM Plex Sans",fontSize:11,fontWeight:500,color:T.inkLight,textTransform:"uppercase",letterSpacing:"0.08em" }}>{h}</span>
                ))}
              </div>
              {results.length === 0 ? (
                <div style={{ padding:"48px 24px",textAlign:"center" }}>
                  <p style={{ fontFamily:"IBM Plex Sans",fontSize:14,color:T.inkLight }}>No results yet.</p>
                </div>
              ) : results.map((r,i) => (
                <motion.div key={r.session_id} initial={{ opacity:0 }} animate={{ opacity:1 }} transition={{ delay:0.04*i }}
                  style={{ display:"grid",gridTemplateColumns:"1fr 100px 90px 80px 60px 80px",padding:"15px 24px",borderBottom:i<results.length-1?`1px solid ${T.ruleLight}`:"none",alignItems:"center",transition:"background 0.15s" }}
                  onMouseEnter={e=>e.currentTarget.style.background=T.parchment}
                  onMouseLeave={e=>e.currentTarget.style.background="transparent"}>
                  <div style={{ display:"flex",alignItems:"center",gap:10 }}>
                    <div style={{ width:28,height:28,background:T.navy,borderRadius:"50%",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0 }}>
                      <span style={{ fontFamily:"Fraunces, serif",fontSize:11,fontWeight:700,color:T.white }}>{r.candidate[0]}</span>
                    </div>
                    <span style={{ fontFamily:"IBM Plex Sans",fontSize:13,fontWeight:500,color:T.ink }}>{r.candidate}</span>
                  </div>
                  <span style={{ fontFamily:"IBM Plex Mono",fontSize:11,color:T.inkLight }}>{r.code}</span>
                  <span style={{ fontFamily:"Fraunces, serif",fontSize:18,fontWeight:700,letterSpacing:"-0.02em",
                    color:r.score==null?T.inkFaint:(r.score>=70?T.green:r.score>=50?T.amber:T.red) }}>{r.score!=null?`${r.score}%`:"—"}</span>
                  <span style={{ fontFamily:"IBM Plex Mono",fontSize:13,fontWeight:600,color:T.navy }}>{r.grade||"—"}</span>
                  <div style={{ display:"flex",alignItems:"center",gap:4 }}>
                    {r.flags>0&&<FlagIcon size={11} color={r.flags>=3?T.red:T.amber}/>}
                    <span style={{ fontFamily:"IBM Plex Mono",fontSize:12,color:r.flags>=3?T.red:r.flags>0?T.amber:T.inkFaint }}>{r.flags}</span>
                  </div>
                  <StatusBadge status={r.status==="completed"?"completed":r.status}/>
                </motion.div>
              ))}
            </motion.div>
          </>
        )}

        {/* ═══ CANDIDATES ═══ */}
        {activeTab === "candidates" && (
          <>
            <motion.div initial={{ opacity:0,y:10 }} animate={{ opacity:1,y:0 }} transition={{ duration:0.4 }} style={{ marginBottom:32 }}>
              <div style={{ display:"flex",alignItems:"center",gap:12,marginBottom:6 }}>
                <div style={{ height:1,width:28,background:T.navy }}/><span style={{ fontFamily:"IBM Plex Sans",fontSize:11,fontWeight:500,color:T.navy,textTransform:"uppercase",letterSpacing:"0.12em" }}>Candidates</span>
              </div>
              <h1 style={{ fontFamily:"Fraunces, serif",fontSize:"clamp(24px,3vw,34px)",fontWeight:600,color:T.ink,letterSpacing:"-0.03em" }}>Registered Candidates</h1>
            </motion.div>
            {candidates.length === 0 ? (
              <div style={{ padding:"60px 24px",textAlign:"center",background:T.white,border:`1px solid ${T.rule}`,borderRadius:4 }}>
                <p style={{ fontFamily:"IBM Plex Sans",fontSize:14,color:T.inkLight }}>No candidates assigned to your exams yet.</p>
              </div>
            ) : (
              <div style={{ display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:14 }}>
                {candidates.map((c,i) => (
                  <motion.div key={c.id} initial={{ opacity:0,y:12 }} animate={{ opacity:1,y:0 }}
                    transition={{ duration:0.4,delay:i*0.06 }}
                    style={{ background:T.white,border:`1px solid ${T.rule}`,borderRadius:4,padding:"22px",boxShadow:"0 1px 3px rgba(0,0,0,0.04)",transition:"box-shadow 0.2s" }}
                    onMouseEnter={e=>e.currentTarget.style.boxShadow="0 4px 16px rgba(0,0,0,0.07)"}
                    onMouseLeave={e=>e.currentTarget.style.boxShadow="0 1px 3px rgba(0,0,0,0.04)"}>
                    <div style={{ display:"flex",alignItems:"center",gap:12,marginBottom:18,paddingBottom:16,borderBottom:`1px solid ${T.ruleLight}` }}>
                      <div style={{ width:40,height:40,background:T.navy,borderRadius:"50%",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0 }}>
                        <span style={{ fontFamily:"Fraunces, serif",fontSize:16,fontWeight:700,color:T.white }}>{c.name[0]}</span>
                      </div>
                      <div>
                        <div style={{ fontFamily:"Fraunces, serif",fontSize:15,fontWeight:600,color:T.ink,letterSpacing:"-0.01em" }}>{c.name}</div>
                        <div style={{ fontFamily:"IBM Plex Mono",fontSize:10,color:T.inkLight,marginTop:2 }}>{c.email}</div>
                      </div>
                    </div>
                    <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8 }}>
                      {[
                        { l:"Avg Score", v:c.avg_score!=null?`${c.avg_score}%`:"—", c:c.avg_score>=70?T.green:c.avg_score>=50?T.amber:T.navy },
                        { l:"Exams",     v:c.exams,    c:T.navy },
                        { l:"Flags",     v:c.flags,    c:c.flags>=3?T.red:c.flags>0?T.amber:T.inkFaint },
                      ].map(m => (
                        <div key={m.l} style={{ padding:"8px 10px",background:T.parchment,border:`1px solid ${T.rule}`,borderRadius:3,textAlign:"center" }}>
                          <div style={{ fontFamily:"IBM Plex Sans",fontSize:9,color:T.inkLight,textTransform:"uppercase",letterSpacing:"0.07em",marginBottom:3 }}>{m.l}</div>
                          <div style={{ fontFamily:"Fraunces, serif",fontSize:16,fontWeight:700,color:m.c,letterSpacing:"-0.02em" }}>{m.v}</div>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </>
        )}
      </main>

      <AnimatePresence>
        {showCreate && <CreateExamModal onClose={()=>setShowCreate(false)} onCreated={handleCreated}/>}
      </AnimatePresence>
      <AnimatePresence>
        {configExam && <ConfigureExamModal exam={configExam} onClose={()=>setConfigExam(null)} onSaved={handleConfigured}/>}
      </AnimatePresence>
      <AnimatePresence>
        {selectedCandidate && <CandidateDrawer candidate={selectedCandidate} onClose={()=>setSelected(null)}/>}
      </AnimatePresence>
    </div>
  )
}
