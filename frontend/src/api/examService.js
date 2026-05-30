import api from "./client"

// ─────────────────────────────────────────────────────────────────────────────
// CANDIDATE
// ─────────────────────────────────────────────────────────────────────────────

/** Fetch all exams assigned to the current candidate */
export const getMyExams = () =>
  api.get("/sessions/my-exams").then(r => r.data)

/** Start or resume an exam session. Returns questions + time_remaining */
export const startExamSession = (examId) =>
  api.post(`/sessions/${examId}/start`).then(r => r.data)

/** Autosave answers during exam. answers = {question_id: option_idx} */
export const saveAnswers = (sessionId, answers) =>
  api.patch(`/sessions/${sessionId}/answers`, { answers }).then(r => r.data)

/** Final submit */
export const submitSession = (sessionId) =>
  api.post(`/sessions/${sessionId}/submit`).then(r => r.data)

/** Get current session state (for page reload recovery) */
export const getSession = (sessionId) =>
  api.get(`/sessions/${sessionId}`).then(r => r.data)

/** Log a proctoring violation */
export const logViolation = (sessionId, type, message) =>
  api.post(`/sessions/${sessionId}/violations`, { type, message }).then(r => r.data)


// ─────────────────────────────────────────────────────────────────────────────
// EXAMINER — EXAMS CRUD
// ─────────────────────────────────────────────────────────────────────────────

/** Get all exams created by the examiner */
export const getExams = () =>
  api.get("/exams/").then(r => r.data)

/** Get single exam with questions */
export const getExam = (examId) =>
  api.get(`/exams/${examId}`).then(r => r.data)

/** Create a new exam */
export const createExam = (payload) =>
  api.post("/exams/", payload).then(r => r.data)

/** Update an exam */
export const updateExam = (examId, payload) =>
  api.patch(`/exams/${examId}`, payload).then(r => r.data)

/** Delete an exam */
export const deleteExam = (examId) =>
  api.delete(`/exams/${examId}`)

/** Save questions for an exam (replaces existing) */
export const saveQuestions = (examId, questions) =>
  api.post(`/exams/${examId}/questions`, questions).then(r => r.data)

/** Assign candidates to an exam */
export const assignCandidates = (examId, candidateIds) =>
  api.post(`/exams/${examId}/assign`, { candidate_ids: candidateIds }).then(r => r.data)

/** Get live sessions for an active exam */
export const getLiveSessions = (examId) =>
  api.get(`/exams/${examId}/live-sessions`).then(r => r.data)

/** Get results for a specific exam */
export const getExamResults = (examId) =>
  api.get(`/exams/${examId}/results`).then(r => r.data)

/** Get all results across all exams */
export const getAllResults = () =>
  api.get("/exams/results/all").then(r => r.data)


// ─────────────────────────────────────────────────────────────────────────────
// EXAMINER — DASHBOARD
// ─────────────────────────────────────────────────────────────────────────────

/** Dashboard header stats */
export const getExaminerStats = () =>
  api.get("/examiner/stats").then(r => r.data)

/** All candidates assigned to this examiner's exams */
export const getCandidates = () =>
  api.get("/examiner/candidates").then(r => r.data)

/** All registered candidates available for assignment */
export const getCandidateOptions = () =>
  api.get("/examiner/candidate-options").then(r => r.data)

/** Active flags across all live sessions */
export const getActiveFlags = () =>
  api.get("/examiner/flags").then(r => r.data)


// ─────────────────────────────────────────────────────────────────────────────
// ADMIN
// ─────────────────────────────────────────────────────────────────────────────

export const getAdminStats = () =>
  api.get("/admin/stats").then(r => r.data)

export const getAdminUsers = () =>
  api.get("/admin/users").then(r => r.data)

export const setAdminUserActive = (userId, isActive) =>
  api.patch(`/admin/users/${userId}/active`, { is_active: isActive }).then(r => r.data)

export const getAdminExams = () =>
  api.get("/admin/exams").then(r => r.data)

export const getAdminReports = () =>
  api.get("/admin/reports").then(r => r.data)
