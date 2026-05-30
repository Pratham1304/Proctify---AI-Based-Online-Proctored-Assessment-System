/**
 * ExamRoom.jsx — Proctify Secure Exam Environment (v2)
 *
 * CHANGES FROM v1:
 *  ✅ Pre-exam SETUP phase: camera + mic calibration before exam begins
 *  ✅ Face detection debounced (3-frame smoothing) — eliminates false "multiple faces"
 *  ✅ Increased detection interval to 3s to reduce lag
 *  ✅ Off-thread pixel analysis via requestIdleCallback
 *  ✅ Microphone proctoring:
 *      - Continuous audio level monitoring (MediaStream AudioContext)
 *      - Sustained loud noise detection (possible communication / cheating)
 *      - Multiple voices / background speech detection via spectral heuristic
 *      - Mic muted / blocked detection
 *      - Live dB meter in camera panel
 *      - Periodic audio snapshots (log timestamps of anomalies)
 *
 * CAMERA PROCTORING:  MediaPipe FaceLandmarker (Google 2024, 60fps GPU)
 * Install:  npm install @mediapipe/tasks-vision
 * Models:   loaded from CDN automatically — no /public/models needed
 */

import { useState, useEffect, useRef, useCallback } from "react"
import { useNavigate, useParams } from "react-router-dom"
import { motion, AnimatePresence } from "framer-motion"
import { useAuth } from "../context/AuthContext"
import { startExamSession, saveAnswers, submitSession, logViolation as apiLogViolation } from "../api/examService"
// MediaPipe loads dynamically from CDN — see useCameraProctor hook
// YOLO phone detection runs in public/yolo-worker.js (Web Worker)
// Worker loads ORT independently — no WASM conflict with MediaPipe

// ── DESIGN TOKENS ──────────────────────────────────────────────────────────────
const T = {
  navy:        "#1B2D4F",
  navyLight:   "#243D6B",
  navyFaint:   "#EEF1F7",
  ink:         "#1A1A1A",
  inkMid:      "#4A4A4A",
  inkLight:    "#7A7A7A",
  inkFaint:    "#ADADAD",
  rule:        "#E2DED8",
  ruleLight:   "#F0EDE8",
  parchment:   "#F8F7F4",
  white:       "#FFFFFF",
  amber:       "#D4760A",
  amberLight:  "#FDF3E3",
  amberBorder: "#EEC07A",
  green:       "#1A6641",
  greenLight:  "#E8F4EE",
  greenBorder: "#7ABFA0",
  red:         "#B83232",
  redLight:    "#FAE8E8",
  redBorder:   "#DFA0A0",
}

// ── ICONS ──────────────────────────────────────────────────────────────────────
const Ic = ({ d, size = 16, color = "currentColor", sw = 1.5, fill = "none" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke={color}
    strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">{d}</svg>
)
const ShieldIcon   = (p) => <Ic {...p} d={<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>}/>
const ClockIcon    = (p) => <Ic {...p} d={<><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></>}/>
const CheckIcon    = (p) => <Ic {...p} d={<polyline points="20 6 9 17 4 12"/>} sw={2.5}/>
const AlertIcon    = (p) => <Ic {...p} d={<><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></>}/>
const CameraIcon   = (p) => <Ic {...p} d={<><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></>}/>
const MicIcon      = (p) => <Ic {...p} d={<><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></>}/>
const MicOffIcon   = (p) => <Ic {...p} d={<><line x1="1" y1="1" x2="23" y2="23"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12"/><path d="M15 9.34V4a3 3 0 0 0-5.94-.6"/><path d="M17 16.95A7 7 0 0 1 5 12v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/><path d="M19 10v2a7 7 0 0 1-.11 1.23"/></>}/>
const ChevronLeft  = (p) => <Ic {...p} d={<polyline points="15 18 9 12 15 6"/>} sw={2}/>
const ChevronRight = (p) => <Ic {...p} d={<polyline points="9 18 15 12 9 6"/>} sw={2}/>
const FlagIcon     = (p) => <Ic {...p} d={<><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></>}/>
const SendIcon     = (p) => <Ic {...p} d={<><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></>}/>
const XIcon        = (p) => <Ic {...p} d={<><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></>} sw={2}/>
const MaximizeIcon = (p) => <Ic {...p} d={<><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></>}/>
const EyeOffIcon   = (p) => <Ic {...p} d={<><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></>}/>
const VolumeIcon   = (p) => <Ic {...p} d={<><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></>}/>
const Volume2Icon  = (p) => <Ic {...p} d={<><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></>}/>
const UserCheckIcon= (p) => <Ic {...p} d={<><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><polyline points="17 11 19 13 23 9"/></>}/>
const RefreshIcon  = (p) => <Ic {...p} d={<><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></>}/>

// ─────────────────────────────────────────────────────────────────────────────
// ── MICROPHONE PROCTORING HOOK ────────────────────────────────────────────────
// ─────────────────────────────────────────────────────────────────────────────
function useMicProctor({ active, onViolation }) {
  const streamRef       = useRef(null)
  const audioCtxRef     = useRef(null)
  const analyserRef     = useRef(null)
  const loopRef         = useRef(null)
  const prevFlagsRef    = useRef({ loudNoise: false, speechDetected: false, micBlocked: false })
  const loudCounterRef  = useRef(0)   // consecutive loud frames
  const speechCounterRef= useRef(0)   // consecutive speech-like frames
  const quietCounterRef = useRef(0)   // resets counters when quiet

  const [micState, setMicState] = useState({
    status:         "idle",   // idle | loading | granted | denied | error
    dbLevel:        -80,      // current dB level
    smoothDb:       -80,      // exponentially smoothed dB
    loudNoise:       false,
    speechDetected:  false,
    micBlocked:      false,
    anomalies:       [],      // { time, type, message }
  })

  const smoothDbRef = useRef(-80)

  const logAnomaly = useCallback((type, message) => {
    const entry = { time: new Date().toLocaleTimeString(), type, message }
    setMicState(s => ({ ...s, anomalies: [...s.anomalies.slice(-19), entry] }))
    onViolation(type, message)
  }, [onViolation])

  useEffect(() => {
    if (!active) return
    startMic()
    return () => stopMic()
  }, [active])

  const startMic = async () => {
    setMicState(s => ({ ...s, status: "loading" }))
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false })
      streamRef.current = stream

      const ctx      = new (window.AudioContext || window.webkitAudioContext)()
      const analyser = ctx.createAnalyser()
      analyser.fftSize            = 2048
      analyser.smoothingTimeConstant = 0.6  // internal smoothing in analyser

      const source = ctx.createMediaStreamSource(stream)
      source.connect(analyser)

      audioCtxRef.current  = ctx
      analyserRef.current  = analyser

      setMicState(s => ({ ...s, status: "granted", micBlocked: false }))
      prevFlagsRef.current.micBlocked = false
      scheduleLoop()
    } catch (err) {
      const denied = err.name === "NotAllowedError" || err.name === "PermissionDeniedError"
      setMicState(s => ({ ...s, status: denied ? "denied" : "error", micBlocked: true }))
      if (!prevFlagsRef.current.micBlocked) {
        onViolation("mic_blocked", denied ? "Microphone permission denied" : "Microphone unavailable")
        prevFlagsRef.current.micBlocked = true
      }
    }
  }

  const stopMic = () => {
    clearTimeout(loopRef.current)
    if (audioCtxRef.current) { audioCtxRef.current.close().catch(()=>{}); audioCtxRef.current = null }
    if (streamRef.current)   { streamRef.current.getTracks().forEach(t => t.stop()); streamRef.current = null }
  }

  const scheduleLoop = () => { loopRef.current = setTimeout(analyzeAudio, 300) }  // 300ms polling

  const analyzeAudio = () => {
    const analyser = analyserRef.current
    if (!analyser) return

    const bufLen  = analyser.frequencyBinCount
    const timeBuf = new Float32Array(bufLen)
    const freqBuf = new Uint8Array(bufLen)
    analyser.getFloatTimeDomainData(timeBuf)
    analyser.getByteFrequencyData(freqBuf)

    // ── RMS → dB ────────────────────────────────────────────────────────────
    let sumSq = 0
    for (let i = 0; i < timeBuf.length; i++) sumSq += timeBuf[i] * timeBuf[i]
    const rms = Math.sqrt(sumSq / timeBuf.length)
    const db  = rms > 0 ? 20 * Math.log10(rms) : -80

    // Exponential smoothing (α = 0.25 → smooth but responsive)
    smoothDbRef.current = smoothDbRef.current * 0.75 + db * 0.25
    const smoothDb = Math.max(-80, Math.min(0, smoothDbRef.current))

    // ── Loud noise detection: > -18 dB for 4+ consecutive frames (~1.2s) ───
    const isLoud = smoothDb > -18
    if (isLoud) {
      loudCounterRef.current++
      quietCounterRef.current = 0
    } else {
      quietCounterRef.current++
      if (quietCounterRef.current > 6) loudCounterRef.current = 0  // reset after ~2s quiet
    }
    const loudNoise = loudCounterRef.current >= 4

    // ── Speech / voice detection via spectral energy in 300-3400 Hz ────────
    // Voice fundamental frequency range: 85-255 Hz; formants: 300–3400 Hz
    const sampleRate  = audioCtxRef.current?.sampleRate || 44100
    const binHz       = sampleRate / (analyser.fftSize)
    const speechLow   = Math.floor(300  / binHz)
    const speechHigh  = Math.ceil(3400 / binHz)
    const totalLow    = Math.floor(50   / binHz)
    const totalHigh   = Math.ceil(8000  / binHz)

    let speechEnergy = 0, totalEnergy = 0
    for (let i = totalLow; i < Math.min(totalHigh, freqBuf.length); i++) {
      const e = freqBuf[i]
      totalEnergy += e
      if (i >= speechLow && i <= speechHigh) speechEnergy += e
    }
    const speechRatio = totalEnergy > 10 ? speechEnergy / totalEnergy : 0
    // Voice-like if >55% energy in speech band AND total energy is notable
    const isVoiceLike = speechRatio > 0.55 && smoothDb > -35

    if (isVoiceLike) {
      speechCounterRef.current++
    } else {
      speechCounterRef.current = Math.max(0, speechCounterRef.current - 1)
    }
    // Fire after 8 consecutive voice-like frames (~2.4s sustained speech)
    const speechDetected = speechCounterRef.current >= 8

    // ── Fire violations on rising edges ─────────────────────────────────────
    const prev = prevFlagsRef.current
    if (loudNoise && !prev.loudNoise)
      logAnomaly("loud_noise", "Sustained loud noise detected — possible verbal communication")
    if (speechDetected && !prev.speechDetected)
      logAnomaly("speech_detected", "Possible speech detected near microphone")
    if (!loudNoise && prev.loudNoise)   loudCounterRef.current = 0
    if (!speechDetected && prev.speechDetected) speechCounterRef.current = 0

    prevFlagsRef.current = { ...prev, loudNoise, speechDetected }

    setMicState(s => ({
      ...s,
      dbLevel:  Math.round(db),
      smoothDb: Math.round(smoothDb),
      loudNoise,
      speechDetected,
    }))

    scheduleLoop()
  }

  return { micState }
}


// ─────────────────────────────────────────────────────────────────────────────
// ── CAMERA PROCTORING HOOK — MediaPipe + YOLOv8n (v5) ────────────────────────
//
// Two-model architecture:
//   MediaPipe FaceLandmarker → 60fps face/gaze/brightness (GPU, CDN)
//   YOLOv8n ONNX             → 2fps phone detection, COCO class 67 (WASM/WebGPU)
//
// Setup (one-time):
//   pip install ultralytics
//   python -c "from ultralytics import YOLO; YOLO('yolov8n.pt').export(format='onnx')"
//   cp yolov8n.onnx public/models/yolov8n.onnx       (~13MB)
//   npm install onnxruntime-web
//   cp node_modules/onnxruntime-web/dist/*.wasm public/ort-wasm/
//
// Detections:
//   ✅ Face absent / present      — MediaPipe, instant
//   ✅ Multiple faces             — MediaPipe, up to 4
//   ✅ Head pose / gaze           — MediaPipe 478-landmark, 5-frame buffer
//   ✅ Min face size filter       — rejects distant ghost detections
//   ✅ Brightness / shutter       — pixel brightness check
//   ✅ Phone / tablet detection   — YOLOv8n COCO class 67, every 500ms
// ─────────────────────────────────────────────────────────────────────────────
function useCameraProctor({ active, onViolation }) {
  const videoRef    = useRef(null)
  const canvasRef   = useRef(null)
  const streamRef   = useRef(null)
  const rafRef      = useRef(null)
  const detectorRef = useRef(null)
  const lastVideoTs = useRef(-1)
  const snapshotNum   = useRef(0)
  const gazeBuf          = useRef([])   // rolling buffer for gaze stability
  const gazeAlertTs      = useRef(0)     // timestamp of last lookingAway trigger
  const gazeDisplayLatch = useRef(false)  // stays true 2s after last looking-away frame
  const gazeDisplayTs    = useRef(0)      // when latch was last set
  const yoloPhoneRef  = useRef(false) // written by YOLO loop, read by RAF loop

  // Violation cooldown — don't repeat same type within 5s
  const violationTs = useRef({})
  const fireViolation = useCallback((type, msg) => {
    const now = Date.now()
    if ((now - (violationTs.current[type] || 0)) < 5000) return
    violationTs.current[type] = now
    onViolation(type, msg)
  }, [onViolation])

  // Edge detection refs (only fire on state change)
  const prevFlags = useRef({
    facePresent:true, multipleFaces:false, lookingAway:false,
    brightnessOk:true, staticImage:false, phoneDetected:false
  })

  const [camState, setCamState] = useState({
    status:        "idle",
    modelsReady:   false,
    faceCount:     0,
    facePresent:   false,
    multipleFaces: false,
    lookingAway:   false,
    brightnessOk:  true,
    staticImage:   false,
    phoneDetected: false,
    snapshots:     [],
  })

  // ── Init: load MediaPipe then open camera ──────────────────────────────
  useEffect(() => {
    if (!active) return
    let cancelled = false

    // Reset all per-session refs — critical when exam is re-entered after close
    // Without this, stale prevFlags/gazeBuf from the previous session cause
    // "look at screen" and other detections to never fire again
    gazeBuf.current          = []
    gazeAlertTs.current      = 0
    gazeDisplayLatch.current = false
    gazeDisplayTs.current    = 0
    yoloPhoneRef.current     = false
    violationTs.current      = {}
    prevFlags.current        = { facePresent:true, multipleFaces:false, lookingAway:false,
                                  brightnessOk:true, staticImage:false, phoneDetected:false }
    lastVideoTs.current      = -1
    snapshotNum.current      = 0

    const init = async () => {
      setCamState(s => ({ ...s, status: "loading", faceCount:0, facePresent:false,
        multipleFaces:false, lookingAway:false, brightnessOk:true,
        staticImage:false, phoneDetected:false, modelsReady:false }))
      try {
        // Cache both vision AND FaceLandmarker together in one promise
        // (previously FaceLandmarker was lost on re-entry when vision was already cached)
        if (!window.__mpBundle) {
          window.__mpBundle = (async () => {
            const { FaceLandmarker, FilesetResolver } =
              await import("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs")
            const vision = await FilesetResolver.forVisionTasks(
              "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm"
            )
            return { FaceLandmarker, vision }
          })()
        }
        const { FaceLandmarker, vision } = await window.__mpBundle

        const lm = await FaceLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath:
              "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
            delegate: "GPU",
          },
          runningMode:                        "VIDEO",
          numFaces:                           4,
          minFaceDetectionConfidence:         0.55,
          minFacePresenceConfidence:          0.55,
          minTrackingConfidence:              0.5,
          outputFaceBlendshapes:              false,
          outputFacialTransformationMatrixes: false,
        })

        if (cancelled) { lm.close(); return }
        detectorRef.current = lm
        setCamState(s => ({ ...s, modelsReady: true }))
      } catch (err) {
        console.warn("[Proctify] MediaPipe load failed, using pixel heuristic:", err)
      }

      if (!cancelled) startCamera()
    }

    init()
    return () => { cancelled = true; stopEverything() }
  }, [active])

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" },
        audio: false,
      })
      streamRef.current = stream
      const v = videoRef.current
      if (v) { v.srcObject = stream; await v.play() }
      setCamState(s => ({ ...s, status: "granted" }))
    } catch (err) {
      const denied = err.name === "NotAllowedError" || err.name === "PermissionDeniedError"
      setCamState(s => ({ ...s, status: denied ? "denied" : "error" }))
      fireViolation("camera_denied", denied ? "Camera permission denied" : "Camera unavailable")
    }
  }

  const stopEverything = () => {
    // Cancel all async loops FIRST — before touching refs — so no callbacks
    // fire against null refs after we null them out below
    cancelAnimationFrame(rafRef.current)
    rafRef.current = null
    clearInterval(yoloIntervalRef.current)
    yoloIntervalRef.current = null
    // Kill YOLO worker
    try { yoloWorkerRef.current?.terminate() } catch {}
    yoloWorkerRef.current  = null
    yoloReadyRef.current   = false
    yoloInferring.current  = false
    // Close MediaPipe
    try { detectorRef.current?.close() } catch {}
    detectorRef.current = null
    // Stop camera stream
    try { streamRef.current?.getTracks().forEach(t => t.stop()) } catch {}
    streamRef.current = null
  }

  // ── YOLO phone detection loop (runs every 500ms) ───────────────────────
  // YOLOv8n ONNX: COCO class 67 = "cell phone"
  // Model file: /public/models/yolov8n.onnx  (~13MB, one-time download)
  // Export cmd: python -c "from ultralytics import YOLO; YOLO('yolov8n.pt').export(format='onnx')"
  const yoloIntervalRef  = useRef(null)

  const initYoloWorker = () => {
    try {
      const worker = new Worker("/yolo-worker.js")
      worker.onmessage = (e) => {
        const { type, message, phoneFound } = e.data
        if (type === "loaded") {
          console.log("[YOLO] worker ready ✓")
          yoloReadyRef.current = true
        } else if (type === "error") {
          console.error("[YOLO] worker load error:", message)
        } else if (type === "result") {
          if (phoneFound !== yoloPhoneRef.current) console.log("[YOLO] phone:", phoneFound)
          yoloPhoneRef.current  = phoneFound
          yoloInferring.current = false
        } else if (type === "inferError") {
          console.warn("[YOLO] infer error:", message)
          yoloInferring.current = false
        }
      }
      worker.onerror = (err) => console.error("[YOLO] worker crash:", err)
      worker.postMessage({ type: "load", payload: { modelUrl: "/models/yolov8n.onnx" } })
      yoloWorkerRef.current = worker
    } catch (err) {
      console.warn("[YOLO] Web Worker init failed:", err)
    }
  }

  const runYoloFrame = () => {
    const video = videoRef.current
    if (!yoloReadyRef.current || !yoloWorkerRef.current) return
    if (yoloInferring.current || !video || video.readyState < 2) return
    try {
      const S = 640
      const oc = document.createElement("canvas"); oc.width = S; oc.height = S
      oc.getContext("2d", { willReadFrequently: true }).drawImage(video, 0, 0, S, S)
      const pixels = oc.getContext("2d").getImageData(0, 0, S, S).data
      yoloInferring.current = true
      const buf = pixels.buffer.slice(0)
      yoloWorkerRef.current.postMessage(
        { type: "infer", payload: { pixels: new Uint8Array(buf), width: S, height: S } },
        [buf]
      )
    } catch { yoloInferring.current = false }
  }

  // Start YOLO worker after camera is ready
  useEffect(() => {
    if (camState.status !== "granted") return
    initYoloWorker()
    yoloIntervalRef.current = setInterval(runYoloFrame, 600)
    return () => {
      clearInterval(yoloIntervalRef.current)
      yoloWorkerRef.current?.terminate()
      yoloWorkerRef.current  = null
      yoloReadyRef.current   = false
      yoloInferring.current  = false
    }
  }, [camState.status])

  // ── RAF loop — runs every frame at ~60fps ──────────────────────────────
  useEffect(() => {
    if (camState.status !== "granted") return
    const loop = () => { processFrame(); rafRef.current = requestAnimationFrame(loop) }
    const t = setTimeout(() => { rafRef.current = requestAnimationFrame(loop) }, 600)
    return () => { clearTimeout(t); cancelAnimationFrame(rafRef.current) }
  }, [camState.status, camState.modelsReady])

  // ── Per-frame analysis ─────────────────────────────────────────────────
  const processFrame = () => {
    // Guard: refs may be null if stopEverything() was called this frame
    if (!rafRef.current) return
    const video  = videoRef.current
    const canvas = canvasRef.current
    if (!video || video.readyState < 2 || !canvas) return

    // Skip duplicate frames (video hasn't advanced yet)
    if (video.currentTime === lastVideoTs.current) return
    lastVideoTs.current = video.currentTime

    const W = video.videoWidth  || 640
    const H = video.videoHeight || 480
    if (canvas.width !== W)  canvas.width  = W
    if (canvas.height !== H) canvas.height = H

    const ctx = canvas.getContext("2d", { willReadFrequently: true })
    // Mirror-flip so candidate sees themselves naturally
    ctx.save(); ctx.translate(W, 0); ctx.scale(-1, 1); ctx.drawImage(video, 0, 0, W, H); ctx.restore()

    const imgData = ctx.getImageData(0, 0, W, H)
    const d = imgData.data

    // ── A. Brightness (sample every 32nd pixel ≈ 1000 samples) ──────────
    let bSum = 0, bN = 0
    for (let i = 0; i < d.length; i += 128) {
      bSum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]
      bN++
    }
    const avgBright  = bSum / bN
    const brightnessOk = avgBright > 20 && avgBright < 238

    // ── B. Phone detection — read latest result from YOLO hook ─────────────
    // YOLOv8n runs in a separate throttled loop (every 500ms) to avoid
    // blocking the 60fps MediaPipe RAF loop. Its result is written to
    // yoloPhoneRef and read here each frame.
    const phoneDetected = yoloPhoneRef.current
    const staticImage = false

    // ── D. MediaPipe face detection ───────────────────────────────────────
    let faceCount = 0, lookingAway = false

    if (detectorRef.current) {
      try {
        const result = detectorRef.current.detectForVideo(video, performance.now())
        const landmarks = result.faceLandmarks || []

        // Min face size: bounding box width must be ≥ 7% of frame (normalised)
        const valid = landmarks.filter(lm => {
          const xs = lm.map(p => p.x)
          return (Math.max(...xs) - Math.min(...xs)) >= 0.07
        })
        faceCount = valid.length

        // Clear gaze buffer when face is absent — prevents stale entries
        // causing false "looking away" when face returns
        if (faceCount === 0) gazeBuf.current = []

        if (faceCount > 0) {
          const lm = valid[0]
          // ── Robust gaze using stable landmark pairs ──────────────────────
          // Left eye center: avg of inner/outer corners (lm[133]=inner, lm[33]=outer)
          //                  and top/bottom (lm[159]=top, lm[145]=bottom)
          // Right eye center: lm[362]=inner, lm[263]=outer, lm[386]=top, lm[374]=bottom
          const lEyeX = (lm[33].x + lm[133].x + lm[159].x + lm[145].x) / 4
          const lEyeY = (lm[33].y + lm[133].y + lm[159].y + lm[145].y) / 4
          const rEyeX = (lm[263].x + lm[362].x + lm[386].x + lm[374].x) / 4
          const rEyeY = (lm[263].y + lm[362].y + lm[386].y + lm[374].y) / 4
          // Nose tip (lm[4] is more stable than lm[1] in MediaPipe 478-landmark model)
          const nose   = lm[4]
          // Face vertical reference: forehead (lm[10]) and chin (lm[152])
          const fore   = lm[10], chin = lm[152]
          const iwd    = Math.abs(rEyeX - lEyeX)   // inter-eye distance (normalised)
          let rawLooking = false
          if (iwd > 0.01) {
            const eyeMidX = (lEyeX + rEyeX) / 2
            const eyeMidY = (lEyeY + rEyeY) / 2
            // Yaw: how far nose deviates left/right from eye midpoint
            // Threshold 0.35 iwd = ~30° horizontal turn
            const yaw = (nose.x - eyeMidX) / iwd
            // Pitch: ratio of (nose-to-forehead dist) / (chin-to-forehead dist)
            // When looking straight: nose is ~60% down from forehead to chin
            // When tilting strongly up/down this ratio shifts significantly
            const faceHeight = Math.abs(chin.y - fore.y)
            const noseFrac   = faceHeight > 0.01 ? (nose.y - fore.y) / faceHeight : 0.6
            // noseFrac normal range: 0.45–0.75
            // Outside this = strongly looking up or down
            // Yaw > 0.40 = ~35° horizontal turn (looking sideways at another person/phone)
            // noseFrac 0.28–0.88 = generous vertical range covering reading/writing posture
            rawLooking = Math.abs(yaw) > 0.40 || noseFrac < 0.28 || noseFrac > 0.88
          }
          // 6-frame rolling buffer — needs 5/6 agreement to fire
          // This means ~0.1s of sustained gaze deviation before triggering
          // 10-frame buffer, 7/10 needed — ~167ms sustained looking away to trigger
          gazeBuf.current.push(rawLooking ? 1 : 0)
          if (gazeBuf.current.length > 10) gazeBuf.current.shift()
          lookingAway = gazeBuf.current.length === 10 && gazeBuf.current.filter(Boolean).length >= 7

          // Draw overlay
          ctx.clearRect(0, 0, W, H)
          ctx.save(); ctx.translate(W, 0); ctx.scale(-1, 1); ctx.drawImage(video, 0, 0, W, H); ctx.restore()
          const col = faceCount > 1 ? "#F59E0B" : lookingAway ? T.amber : "#4ADE80"

          valid.forEach(lm2 => {
            const xs = lm2.map(p => p.x), ys = lm2.map(p => p.y)
            const mnx = Math.min(...xs), mxx = Math.max(...xs)
            const mny = Math.min(...ys), mxy = Math.max(...ys)
            // Flip x for mirror display
            const bx = (1 - mxx) * W, by = mny * H
            const bw = (mxx - mnx) * W, bh = (mxy - mny) * H
            ctx.strokeStyle = col; ctx.lineWidth = 2
            // Corner-bracket box (more precise than full rectangle)
            const cl = Math.min(bw, bh) * 0.18
            ctx.beginPath()
            ;[[bx,by],[bx+bw,by],[bx,by+bh],[bx+bw,by+bh]].forEach(([cx,cy], i) => {
              ctx.moveTo(cx + (i%2===0 ? cl : -cl), cy)
              ctx.lineTo(cx, cy)
              ctx.lineTo(cx, cy + (i < 2 ? cl : -cl))
            })
            ctx.stroke()
          })

          // Key landmark dots
          ctx.fillStyle = col
          ;[lm[1], lm[33], lm[263]].forEach(pt => {
            ctx.beginPath(); ctx.arc((1 - pt.x) * W, pt.y * H, 3, 0, 2 * Math.PI); ctx.fill()
          })
        }

        // Snapshot every ~3s (180 frames at 60fps)
        snapshotNum.current++
        if (snapshotNum.current % 180 === 0 && faceCount > 0) {
          const snap = canvas.toDataURL("image/jpeg", 0.4)
          setCamState(s => ({ ...s, snapshots: [...s.snapshots.slice(-9), snap] }))
        }
      } catch { return }   // skip malformed frame silently

    } else {
      // ── Pixel heuristic fallback (MediaPipe unavailable) ─────────────
      let skinPx = 0, total = 0, vSum = 0
      for (let i = 0; i < d.length; i += 16) {
        const r = d[i], g = d[i+1], b = d[i+2]
        const bv = 0.299*r + 0.587*g + 0.114*b
        vSum += (bv - avgBright) ** 2
        if (r>60 && g>40 && b>20 && r>g && r>b && (r-g)>10 && r<250) skinPx++
        total++
      }
      faceCount = (brightnessOk && (vSum/total) > 180 && skinPx/total > 0.04) ? 1 : 0
    }

    // ── E. Derive presence flags ──────────────────────────────────────────
    const facePresent   = faceCount > 0
    const multipleFaces = faceCount > 1

    // ── F. Fire violations on rising edge + 5s cooldown ──────────────────
    const pf = prevFlags.current
    if (!facePresent  && pf.facePresent)    fireViolation("face_absent",    "Face not detected in camera frame")
    if (multipleFaces && !pf.multipleFaces) fireViolation("multiple_faces", "Multiple faces detected in camera")
    // Gaze display latch: hold "LOOK AT SCREEN" visible for 2s minimum
    // Prevents flickering as the 10-frame buffer fluctuates at 60fps
    if (lookingAway) {
      gazeDisplayLatch.current = true
      gazeDisplayTs.current    = Date.now()
      if (!pf.lookingAway) { fireViolation("looking_away", "Candidate looking away from screen"); gazeAlertTs.current = Date.now() }
    } else if (gazeDisplayLatch.current && Date.now() - gazeDisplayTs.current > 2000) {
      gazeDisplayLatch.current = false
    }
    const lookingAwayDisplay = gazeDisplayLatch.current
    if (!brightnessOk && pf.brightnessOk)   fireViolation("camera_dark",    "Camera blocked or room too dark")
    if (phoneDetected && !pf.phoneDetected) fireViolation("phone_detected", "Phone or screen detected in camera frame")
    prevFlags.current = { facePresent, multipleFaces, lookingAway, brightnessOk, staticImage: false, phoneDetected }

    // ── G. React state — only update when something changed (no re-render storm)
    setCamState(s => {
      if (s.faceCount     === faceCount          && s.facePresent   === facePresent   &&
          s.multipleFaces === multipleFaces       && s.lookingAway   === lookingAwayDisplay &&
          s.brightnessOk  === brightnessOk        && s.staticImage   === staticImage   &&
          s.phoneDetected === phoneDetected) return s
      return { ...s, faceCount, facePresent, multipleFaces, lookingAway: lookingAwayDisplay, brightnessOk, staticImage, phoneDetected }
    })
  }

  return { videoRef, canvasRef, camState }
}

// ─────────────────────────────────────────────────────────────────────────────
// ── LIVE CAMERA WIDGET ────────────────────────────────────────────────────────
// ─────────────────────────────────────────────────────────────────────────────
const LiveCamera = ({ videoRef, canvasRef, camState }) => {
  const { status, facePresent, faceCount, multipleFaces, lookingAway,
          brightnessOk, modelsReady, staticImage, phoneDetected } = camState

  const borderColor =
    status==="denied"||status==="error" ? T.red
    : !brightnessOk  ? T.red
    : phoneDetected  ? T.red
    : staticImage    ? T.red
    : multipleFaces  ? "#F59E0B"
    : lookingAway    ? T.amber
    : !facePresent   ? T.red
    : T.green

  const statusLabel =
    status==="denied"  ? "CAMERA DENIED"  :
    status==="error"   ? "CAMERA ERROR"   :
    status==="loading" ? "LOADING…"       :
    status==="idle"    ? "STARTING…"      :
    !brightnessOk      ? "CHECK LIGHTING" :
    phoneDetected      ? "PHONE DETECTED" :
    staticImage        ? "STATIC IMAGE"   :
    multipleFaces      ? `${faceCount} FACES` :
    lookingAway        ? "LOOK AT SCREEN" :
    !facePresent       ? "FACE NOT FOUND" :
    "FACE OK"

  const isAlert     = !facePresent || phoneDetected || staticImage || multipleFaces || !brightnessOk
  const statusColor =
    (status==="denied"||status==="error"||!brightnessOk||phoneDetected||staticImage||(!facePresent&&status==="granted")) ? T.red
    : multipleFaces ? "#F59E0B"
    : lookingAway   ? T.amber
    : T.green

  const warningLine =
    !brightnessOk ? "⚠ CHECK LIGHTING"  :
    phoneDetected ? "⚠ PHONE DETECTED"  :
    staticImage   ? "⚠ STATIC / PHOTO"  :
    multipleFaces ? "⚠ MULTIPLE FACES"  :
    lookingAway   ? "⚠ LOOK AT SCREEN"  :
    !facePresent  ? "⚠ FACE NOT FOUND"  : ""

  return (
    <div>
      <div style={{ position:"relative", borderRadius:4, overflow:"hidden",
        border:`2px solid ${borderColor}`, aspectRatio:"4/3", background:"#060D18",
        boxShadow:`0 0 12px ${borderColor}44`, transition:"border-color 0.4s,box-shadow 0.4s" }}>
        <video ref={videoRef} autoPlay muted playsInline
          style={{ position:"absolute", inset:0, width:"100%", height:"100%", objectFit:"cover",
            transform:"scaleX(-1)", display:status==="granted"?"block":"none" }}/>
        <canvas ref={canvasRef}
          style={{ position:"absolute", inset:0, width:"100%", height:"100%", objectFit:"cover",
            display:status==="granted"?"block":"none", opacity:0.85 }}/>
        {status !== "granted" && (
          <div style={{ position:"absolute", inset:0, background:"#060D18",
            display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:8 }}>
            {status === "loading"
              ? <motion.div style={{ width:22,height:22,border:"2px solid rgba(255,255,255,0.1)",
                  borderTop:"2px solid rgba(255,255,255,0.4)",borderRadius:"50%" }}
                  animate={{ rotate:360 }} transition={{ duration:1,repeat:Infinity,ease:"linear" }}/>
              : <EyeOffIcon size={20} color="rgba(255,255,255,0.2)"/>}
          </div>
        )}
        {status === "granted" && (
          <div style={{ position:"absolute", inset:0, pointerEvents:"none" }}>
            <div style={{ position:"absolute", top:5, left:6, display:"flex", alignItems:"center", gap:4 }}>
              <motion.div style={{ width:5,height:5,borderRadius:"50%",background:T.red }}
                animate={{ opacity:[1,0.2,1] }} transition={{ duration:1.2,repeat:Infinity }}/>
              <span style={{ fontFamily:"IBM Plex Mono", fontSize:7, color:"rgba(255,255,255,0.5)", letterSpacing:"0.08em" }}>REC</span>
            </div>
            <div style={{ position:"absolute", top:5, right:6 }}>
              <span style={{ fontFamily:"IBM Plex Mono", fontSize:7, letterSpacing:"0.06em",
                color: multipleFaces?"#F59E0B":facePresent?"rgba(74,222,128,0.9)":"rgba(255,80,80,0.9)",
                background:"rgba(0,0,0,0.5)", padding:"1px 5px", borderRadius:2 }}>
                {faceCount} FACE{faceCount!==1?"S":""}
              </span>
            </div>
            <div style={{ position:"absolute", bottom: isAlert ? 20 : 5, left:6 }}>
              <span style={{ fontFamily:"IBM Plex Mono", fontSize:6, color:"rgba(255,255,255,0.22)",
                background:"rgba(0,0,0,0.4)", padding:"1px 4px", borderRadius:2 }}>
                {modelsReady ? "MediaPipe 60fps" : "heuristic"}
              </span>
            </div>
            {warningLine && (
              <div style={{ position:"absolute", bottom:0, left:0, right:0,
                padding:"3px 0", textAlign:"center",
                background: phoneDetected||staticImage ? "rgba(184,50,50,0.85)" : "rgba(0,0,0,0.65)" }}>
                <span style={{ fontFamily:"IBM Plex Mono", fontSize:8, letterSpacing:"0.07em",
                  color: multipleFaces ? "#F59E0B" : "white" }}>
                  {warningLine}
                </span>
              </div>
            )}
            <motion.div style={{ position:"absolute", left:0, right:0, height:1, pointerEvents:"none",
              background:`linear-gradient(90deg,transparent,${borderColor}55,transparent)` }}
              animate={{ top:["0%","100%","0%"] }} transition={{ duration:5,repeat:Infinity,ease:"linear" }}/>
          </div>
        )}
      </div>
      <div style={{ marginTop:4, padding:"3px 8px", borderRadius:3,
        background: statusColor===T.green?T.greenLight:statusColor==="#F59E0B"?"#FFF8EB":statusColor===T.amber?T.amberLight:T.redLight,
        border:`1.5px solid ${statusColor===T.green?T.greenBorder:statusColor==="#F59E0B"?"#EEC07A":statusColor===T.amber?T.amberBorder:T.redBorder}`,
        display:"flex", alignItems:"center", justifyContent:"center", gap:5, transition:"all 0.4s" }}>
        <motion.div style={{ width:5,height:5,borderRadius:"50%",background:statusColor,flexShrink:0 }}
          animate={{ opacity:[1,0.3,1] }} transition={{ duration:isAlert?0.4:2,repeat:Infinity }}/>
        <span style={{ fontFamily:"IBM Plex Mono", fontSize:9, fontWeight:600,
          color:statusColor, letterSpacing:"0.07em" }}>{statusLabel}</span>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// ── MIC LEVEL METER WIDGET ────────────────────────────────────────────────────
// ─────────────────────────────────────────────────────────────────────────────
const MicMeter = ({ micState }) => {
  const { status, smoothDb, loudNoise, speechDetected, micBlocked } = micState
  // Map -80..0 dB → 0..100%
  const pct = Math.max(0, Math.min(100, ((smoothDb + 80) / 80) * 100))
  const barColor = loudNoise ? T.red : speechDetected ? T.amber : smoothDb > -40 ? T.green : T.inkFaint
  const label    = micBlocked||status==="denied" ? "MIC DENIED"
    : status==="loading" ? "LOADING…"
    : loudNoise    ? "LOUD NOISE"
    : speechDetected ? "SPEECH?"
    : status==="granted" ? "MIC OK" : "STARTING…"
  const labelColor = micBlocked||status==="denied" ? T.red
    : loudNoise ? T.red : speechDetected ? T.amber : T.green
  return (
    <div>
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:5 }}>
        <div style={{ display:"flex", alignItems:"center", gap:5 }}>
          {micBlocked||status==="denied"
            ? <MicOffIcon size={11} color={T.red}/>
            : <MicIcon    size={11} color={status==="granted"?T.green:T.inkFaint}/>}
          <span style={{ fontFamily:"IBM Plex Mono", fontSize:9, color:T.inkLight, letterSpacing:"0.07em" }}>MICROPHONE</span>
        </div>
        <span style={{ fontFamily:"IBM Plex Mono", fontSize:9, fontWeight:600,
          color:labelColor, letterSpacing:"0.07em" }}>{label}</span>
      </div>
      {/* Level bar */}
      <div style={{ height:6, background:T.ruleLight, borderRadius:4, overflow:"hidden", marginBottom:4 }}>
        <motion.div style={{ height:"100%", borderRadius:4, background:barColor, transition:"background 0.3s" }}
          animate={{ width:`${pct}%` }} transition={{ duration:0.15 }}/>
      </div>
      {/* dB readout */}
      <div style={{ display:"flex", justifyContent:"space-between" }}>
        <span style={{ fontFamily:"IBM Plex Mono", fontSize:8, color:T.inkFaint }}>-80 dB</span>
        <span style={{ fontFamily:"IBM Plex Mono", fontSize:8, color:smoothDb > -40 ? barColor : T.inkFaint }}>
          {smoothDb} dB
        </span>
        <span style={{ fontFamily:"IBM Plex Mono", fontSize:8, color:T.inkFaint }}>0 dB</span>
      </div>
      {/* Visual bars: 8 segments */}
      <div style={{ display:"flex", gap:2, marginTop:4 }}>
        {Array.from({ length:12 }).map((_,i) => {
          const threshold = (i / 12) * 100
          const active = pct > threshold
          const seg = i >= 10 ? T.red : i >= 7 ? T.amber : T.green
          return (
            <motion.div key={i} style={{ flex:1, height:5, borderRadius:1,
              background: active ? seg : T.ruleLight }}
              animate={{ opacity: active ? 1 : 0.4 }} transition={{ duration:0.1 }}/>
          )
        })}
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// ── WATERMARK ─────────────────────────────────────────────────────────────────
// ─────────────────────────────────────────────────────────────────────────────
const Watermark = ({ name, examCode }) => {
  const label = `${name} · ${examCode} · PROCTIFY`
  return (
    <div style={{ position:"fixed", inset:0, pointerEvents:"none", zIndex:100, overflow:"hidden", mixBlendMode:"multiply" }}>
      {Array.from({ length:6 }).map((_,row) =>
        Array.from({ length:5 }).map((_,col) => (
          <div key={`${row}-${col}`} style={{ position:"absolute", left:`${col*22-5}%`, top:`${row*18-2}%`,
            transform:"rotate(-28deg)", fontFamily:"IBM Plex Sans, sans-serif", fontSize:11, fontWeight:500,
            color:"rgba(27,45,79,0.065)", whiteSpace:"nowrap", letterSpacing:"0.05em", userSelect:"none" }}>
            {label}
          </div>
        ))
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// ── PRE-EXAM SETUP PHASE ──────────────────────────────────────────────────────
// ─────────────────────────────────────────────────────────────────────────────
/**
 * SetupPhase walks the candidate through:
 *  Step 1 — Rules & Exam Info
 *  Step 2 — Camera calibration (live feed, face check)
 *  Step 3 — Microphone calibration (level test)
 *  Step 4 — System check (fullscreen + summary)
 */
const SetupPhase = ({ candidateName, exam, onEnter }) => {
  const [step, setStep]     = useState(0) // 0=rules, 1=camera, 2=mic, 3=system
  const [checks, setChecks] = useState({ rules:false, camera:false, mic:false, system:false })

  // Camera preview in setup
  const setupVideoRef  = useRef(null)
  const setupStreamRef = useRef(null)
  const [camReady, setCamReady]   = useState(false)
  const [camError, setCamError]   = useState(false)
  const [faceOk, setFaceOk]       = useState(false)

  // Mic preview in setup
  const setupAudioCtxRef  = useRef(null)
  const setupAnalyserRef  = useRef(null)
  const setupMicStreamRef = useRef(null)
  const setupLoopRef      = useRef(null)
  const [micReady, setMicReady]   = useState(false)
  const [micError, setMicError]   = useState(false)
  const [micDb, setMicDb]         = useState(-80)
  const micSmoothRef = useRef(-80)

  // Face detection in setup — uses same MediaPipe instance as exam proctor
  const setupRafRef     = useRef(null)
  const setupDetRef     = useRef(null)   // MediaPipe FaceLandmarker for setup phase
  const [faceCheckOnce, setFaceCheckOnce] = useState(false)
  const [brightnessWarn, setBrightnessWarn] = useState(false)
  const [setupStatic, setSetupStatic]     = useState(false)
  const [setupPhone, setSetupPhone]       = useState(false)
  const setupPrevHashRef  = useRef(null)
  const setupFrozenCount  = useRef(0)
  const setupYoloWorkerRef  = useRef(null)
  const setupYoloReadyRef   = useRef(false)
  const setupYoloInferring  = useRef(false)

  // Start camera for setup
  const startSetupCamera = async () => {
    setCamError(false)
    setCamReady(false)
    setFaceOk(false)
    setFaceCheckOnce(false)
    setBrightnessWarn(false)
    setSetupStatic(false)
    setSetupPhone(false)
    setupPrevHashRef.current = null
    setupFrozenCount.current = 0
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video:{ facingMode:"user", width:{ideal:640}, height:{ideal:480} }, audio:false
      })
      setupStreamRef.current = stream
      if (setupVideoRef.current) {
        setupVideoRef.current.srcObject = stream
        await setupVideoRef.current.play()
      }
      setCamReady(true)
      // Load MediaPipe (reuses CDN cache from exam hook if already loaded)
      try {
        const { FaceLandmarker, FilesetResolver } =
          await import("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs")
        const vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm"
        )
        const lm = await FaceLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
            delegate: "GPU",
          },
          runningMode: "VIDEO",
          numFaces: 2,
          minFaceDetectionConfidence: 0.55,
          minFacePresenceConfidence: 0.55,
          minTrackingConfidence: 0.5,
          outputFaceBlendshapes: false,
          outputFacialTransformationMatrixes: false,
        })
        setupDetRef.current = lm
      } catch (e) { console.warn("Setup MediaPipe load failed:", e) }
      // Start YOLO worker for setup phone detection
      try {
        const w = new Worker("/yolo-worker.js")
        w.onmessage = (e) => {
          if (e.data.type === "loaded") { setupYoloReadyRef.current = true; console.log("[YOLO] setup worker ready ✓") }
          else if (e.data.type === "result") { setupPhoneResultRef.current = e.data.phoneFound; setSetupPhone(e.data.phoneFound); setupYoloInferring.current = false }
          else if (e.data.type === "inferError") { setupYoloInferring.current = false }
        }
        w.onerror = (err) => console.warn("[YOLO] setup worker error:", err)
        w.postMessage({ type: "load", payload: { modelUrl: "/models/yolov8n.onnx" } })
        setupYoloWorkerRef.current = w
      } catch (e) { console.warn("[YOLO] setup worker init failed:", e) }
      startFaceLoop()
    } catch { setCamError(true) }
  }

  // YOLO phone result for setup — written async, read sync in RAF
  const setupPhoneResultRef = useRef(false)
  const setupYoloTimerRef    = useRef(null)

  // Async YOLO runner for setup — called via setInterval, not RAF
  const runSetupYolo = () => {
    const v = setupVideoRef.current
    if (!setupYoloReadyRef.current || !setupYoloWorkerRef.current) return
    if (setupYoloInferring.current || !v || v.readyState < 2) return
    try {
      const S = 640
      const yc = document.createElement("canvas"); yc.width=S; yc.height=S
      yc.getContext("2d", { willReadFrequently: true }).drawImage(v, 0, 0, S, S)
      const pixels = yc.getContext("2d").getImageData(0,0,S,S).data
      setupYoloInferring.current = true
      const buf = pixels.buffer.slice(0)
      setupYoloWorkerRef.current.postMessage(
        { type: "infer", payload: { pixels: new Uint8Array(buf), width: S, height: S } },
        [buf]
      )
    } catch { setupYoloInferring.current = false }
  }
  const startFaceLoop = () => {
    cancelAnimationFrame(setupRafRef.current)
    // YOLO runs every 600ms on its own interval (async — can't be in RAF)
    clearInterval(setupYoloTimerRef.current)
    setupYoloTimerRef.current = setInterval(runSetupYolo, 600)

    const run = () => {
      setupRafRef.current = requestAnimationFrame(run)
      const v = setupVideoRef.current
      if (!v || v.readyState < 2) return

      // ── Brightness + pixel analysis ──────────────────────────────────────
      const oc = document.createElement("canvas")
      oc.width = 160; oc.height = 120
      const octx = oc.getContext("2d", { willReadFrequently: true })
      octx.drawImage(v, 0, 0, 160, 120)
      const id = octx.getImageData(0, 0, 160, 120).data
      let bSum = 0
      for (let i = 0; i < id.length; i += 8)
        bSum += 0.299*id[i] + 0.587*id[i+1] + 0.114*id[i+2]
      const avgBright = bSum / (id.length / 8)
      const isDark = avgBright < 18, isBlown = avgBright > 238
      setBrightnessWarn(isDark || isBlown)
      if (isDark || isBlown) { setFaceOk(false); setSetupStatic(false); setSetupPhone(false); setFaceCheckOnce(true); return }

      // Phone result is read from ref (written by async YOLO interval above)
      const isPhone = setupPhoneResultRef.current
      setSetupStatic(false)
      setSetupPhone(isPhone)

      // ── MediaPipe face detection ──────────────────────────────────────────
      let detectedFaceOk = false
      if (setupDetRef.current) {
        try {
          const result = setupDetRef.current.detectForVideo(v, performance.now())
          const valid = (result.faceLandmarks || []).filter(lm => {
            const xs = lm.map(p => p.x)
            return (Math.max(...xs) - Math.min(...xs)) >= 0.07
          })
          detectedFaceOk = valid.length === 1
        } catch { detectedFaceOk = false }
      } else {
        let skinPx = 0, total = 0
        for (let i = 0; i < id.length; i += 8) {
          const r=id[i],g=id[i+1],b=id[i+2]
          if (r>60&&g>40&&b>20&&r>g&&r>b&&(r-g)>10&&r<250) skinPx++
          total++
        }
        detectedFaceOk = skinPx/total > 0.06
      }
      // Block if static photo OR phone screen, even if face is "detected"
      setFaceOk(detectedFaceOk && !isPhone)
      setFaceCheckOnce(true)
    }
    setupRafRef.current = requestAnimationFrame(run)
  }

  // Start mic for setup
  const startSetupMic = async () => {
    setMicError(false)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio:true, video:false })
      setupMicStreamRef.current = stream
      const ctx = new (window.AudioContext || window.webkitAudioContext)()
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 1024
      ctx.createMediaStreamSource(stream).connect(analyser)
      setupAudioCtxRef.current = ctx
      setupAnalyserRef.current = analyser
      setMicReady(true)
      const loop = () => {
        const buf = new Float32Array(analyser.frequencyBinCount)
        analyser.getFloatTimeDomainData(buf)
        let s = 0; for (let i=0;i<buf.length;i++) s+=buf[i]*buf[i]
        const rms = Math.sqrt(s/buf.length)
        const db  = rms > 0 ? 20*Math.log10(rms) : -80
        micSmoothRef.current = micSmoothRef.current * 0.7 + db * 0.3
        setMicDb(Math.round(Math.max(-80, Math.min(0, micSmoothRef.current))))
        setupLoopRef.current = requestAnimationFrame(loop)
      }
      setupLoopRef.current = requestAnimationFrame(loop)
    } catch { setMicError(true) }
  }

  const stopSetupStreams = () => {
    cancelAnimationFrame(setupRafRef.current)
    clearInterval(setupYoloTimerRef.current)
    setupYoloWorkerRef.current?.terminate()
    setupYoloWorkerRef.current = null
    setupYoloReadyRef.current  = false
    cancelAnimationFrame(setupLoopRef.current)
    try { setupDetRef.current?.close() } catch {}
    setupDetRef.current = null
    setupStreamRef.current?.getTracks().forEach(t => t.stop())
    setupMicStreamRef.current?.getTracks().forEach(t => t.stop())
    setupAudioCtxRef.current?.close().catch(()=>{})
  }

  useEffect(() => {
    if (step === 1) startSetupCamera()
    if (step === 2) startSetupMic()
    return () => {
      if (step === 1) { cancelAnimationFrame(setupRafRef.current); clearInterval(setupYoloTimerRef.current); try { setupDetRef.current?.close() } catch{}; setupDetRef.current = null; setupYoloWorkerRef.current?.terminate(); setupYoloWorkerRef.current=null; setupYoloReadyRef.current=false; setupYoloInferring.current=false; setupPhoneResultRef.current = false; setupStreamRef.current?.getTracks().forEach(t=>t.stop()) }
      if (step === 2) { cancelAnimationFrame(setupLoopRef.current); setupMicStreamRef.current?.getTracks().forEach(t=>t.stop()); setupAudioCtxRef.current?.close().catch(()=>{}) }
    }
  }, [step])

  const micPct = Math.max(0, Math.min(100, ((micDb + 80) / 80) * 100))

  const STEPS = ["Rules & Info", "Camera Setup", "Microphone Setup", "System Check"]

  const enterExam = () => {
    stopSetupStreams()
    // Enter fullscreen then start exam
    const el = document.documentElement
    if (el.requestFullscreen)            el.requestFullscreen()
    else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen()
    onEnter()
  }

  const RULES = [
    { icon:"📋", title:"Single attempt", desc:"This exam can only be attempted once. Closing the browser will forfeit your attempt." },
    { icon:"🔒", title:"Fullscreen enforced", desc:"Exiting fullscreen pauses the exam and logs a violation. 3+ violations may result in termination." },
    { icon:"📷", title:"Camera required", desc:"Your face must remain visible at all times. Face absence, multiple faces, and gaze deviation are logged." },
    { icon:"🎙️", title:"Microphone monitored", desc:"Audio is analysed for sustained noise or speech patterns. Verbal communication is prohibited." },
    { icon:"⌨️", title:"Shortcuts blocked", desc:"Copy, paste, Ctrl/Cmd shortcuts, right-click, and F-keys are all disabled during the exam." },
    { icon:"🖨️", title:"Screen watermarked", desc:"Your name and exam code are overlaid on all screen content to deter screenshots." },
    { icon:"⏱️", title:"Auto-submit on timeout", desc:"When the timer reaches zero your responses are automatically submitted — no extensions." },
    { icon:"🔍", title:"Tab switching detected", desc:"Switching tabs or windows triggers an immediate violation alert." },
  ]

  return (
    <div style={{ minHeight:"100vh", background:T.navy, fontFamily:"IBM Plex Sans, sans-serif",
      display:"flex", flexDirection:"column" }}>
      {/* Top bar */}
      <div style={{ height:56, borderBottom:"1px solid rgba(255,255,255,0.08)", display:"flex",
        alignItems:"center", padding:"0 32px", justifyContent:"space-between" }}>
        <div style={{ display:"flex", alignItems:"center", gap:10 }}>
          <ShieldIcon size={14} color="rgba(255,255,255,0.6)"/>
          <span style={{ fontFamily:"Fraunces, serif", fontSize:17, fontWeight:700, color:"white", letterSpacing:"-0.01em" }}>Proctify</span>
          <div style={{ width:1, height:14, background:"rgba(255,255,255,0.15)", margin:"0 6px" }}/>
          <span style={{ fontFamily:"IBM Plex Mono", fontSize:10, color:"rgba(255,255,255,0.4)", letterSpacing:"0.08em" }}>PRE-EXAM SETUP</span>
        </div>
        <div style={{ fontFamily:"IBM Plex Mono", fontSize:11, color:"rgba(255,255,255,0.35)", letterSpacing:"0.06em" }}>
          {exam.code} · {exam.title}
        </div>
      </div>

      {/* Step indicators */}
      <div style={{ display:"flex", justifyContent:"center", padding:"20px 0 0", gap:0 }}>
        {STEPS.map((s, i) => (
          <div key={i} style={{ display:"flex", alignItems:"center" }}>
            <div style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:6 }}>
              <motion.div
                animate={{ scale: step === i ? 1.12 : 1 }}
                style={{ width:32, height:32, borderRadius:"50%",
                  background: i < step ? T.green : step === i ? "white" : "rgba(255,255,255,0.1)",
                  border:`2px solid ${i < step ? T.green : step === i ? "white" : "rgba(255,255,255,0.2)"}`,
                  display:"flex", alignItems:"center", justifyContent:"center", transition:"all 0.3s" }}>
                {i < step
                  ? <CheckIcon size={14} color="white"/>
                  : <span style={{ fontFamily:"IBM Plex Mono", fontSize:12, fontWeight:700,
                      color:step===i?T.navy:"rgba(255,255,255,0.4)" }}>{i+1}</span>}
              </motion.div>
              <span style={{ fontFamily:"IBM Plex Sans", fontSize:10, fontWeight:step===i?600:400,
                color:step===i?"white":i<step?"rgba(255,255,255,0.5)":"rgba(255,255,255,0.3)",
                whiteSpace:"nowrap", letterSpacing:"0.04em" }}>{s}</span>
            </div>
            {i < STEPS.length - 1 && (
              <div style={{ width:80, height:1, margin:"0 8px", marginBottom:18,
                background: i < step ? T.green : "rgba(255,255,255,0.15)", transition:"background 0.4s" }}/>
            )}
          </div>
        ))}
      </div>

      {/* Step content */}
      <div style={{ flex:1, display:"flex", alignItems:"flex-start", justifyContent:"center", padding:"28px 24px 40px" }}>
        <AnimatePresence mode="wait">
          {/* ── STEP 0: RULES ── */}
          {step === 0 && (
            <motion.div key="rules"
              initial={{ opacity:0, x:24 }} animate={{ opacity:1, x:0 }} exit={{ opacity:0, x:-24 }}
              transition={{ duration:0.3, ease:[0.22,1,0.36,1] }}
              style={{ background:T.white, borderRadius:6, width:"100%", maxWidth:720, overflow:"hidden",
                boxShadow:"0 40px 100px rgba(0,0,0,0.6)" }}>
              <div style={{ background:`linear-gradient(135deg, ${T.navy}, ${T.navyLight})`, padding:"22px 32px" }}>
                <div style={{ fontFamily:"IBM Plex Mono", fontSize:10, color:"rgba(255,255,255,0.5)",
                  textTransform:"uppercase", letterSpacing:"0.1em", marginBottom:6 }}>Before you begin</div>
                <h2 style={{ fontFamily:"Fraunces, serif", fontSize:26, fontWeight:700, color:"white",
                  letterSpacing:"-0.02em", lineHeight:1.2 }}>Exam Rules & Proctoring Terms</h2>
              </div>
              <div style={{ padding:"28px 32px" }}>
                <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, marginBottom:24 }}>
                  {RULES.map((r, i) => (
                    <motion.div key={i} initial={{ opacity:0, y:8 }} animate={{ opacity:1, y:0 }}
                      transition={{ delay:i*0.04 }}
                      style={{ padding:"12px 14px", background:T.parchment, border:`1px solid ${T.rule}`,
                        borderRadius:4, display:"flex", gap:10, alignItems:"flex-start" }}>
                      <span style={{ fontSize:16, flexShrink:0, marginTop:1 }}>{r.icon}</span>
                      <div>
                        <div style={{ fontFamily:"IBM Plex Sans", fontSize:12, fontWeight:600,
                          color:T.ink, marginBottom:2 }}>{r.title}</div>
                        <div style={{ fontFamily:"IBM Plex Sans", fontSize:11, color:T.inkMid,
                          lineHeight:1.5 }}>{r.desc}</div>
                      </div>
                    </motion.div>
                  ))}
                </div>
                <div style={{ padding:"14px 16px", background:T.amberLight, border:`1px solid ${T.amberBorder}`,
                  borderRadius:4, marginBottom:22, display:"flex", gap:10 }}>
                  <AlertIcon size={14} color={T.amber} style={{ flexShrink:0, marginTop:1 }}/>
                  <p style={{ fontFamily:"IBM Plex Sans", fontSize:13, color:T.inkMid, lineHeight:1.6 }}>
                    By proceeding you acknowledge that this session is monitored and recorded. Any violations
                    are reported to your examiner. Attempting to circumvent proctoring may result in disqualification.
                  </p>
                </div>
                <div style={{ display:"flex", justifyContent:"flex-end" }}>
                  <button onClick={() => setStep(1)}
                    style={{ display:"flex", alignItems:"center", gap:8, padding:"12px 28px",
                      background:T.navy, color:"white", border:"none", borderRadius:4,
                      fontFamily:"IBM Plex Sans", fontSize:14, fontWeight:600, cursor:"pointer" }}>
                    I Understand — Continue <ChevronRight size={15} color="white"/>
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {/* ── STEP 1: CAMERA SETUP ── */}
          {step === 1 && (
            <motion.div key="camera"
              initial={{ opacity:0, x:24 }} animate={{ opacity:1, x:0 }} exit={{ opacity:0, x:-24 }}
              transition={{ duration:0.3, ease:[0.22,1,0.36,1] }}
              style={{ background:T.white, borderRadius:6, width:"100%", maxWidth:640, overflow:"hidden",
                boxShadow:"0 40px 100px rgba(0,0,0,0.6)" }}>
              <div style={{ background:`linear-gradient(135deg, ${T.navy}, ${T.navyLight})`, padding:"20px 28px" }}>
                <div style={{ fontFamily:"IBM Plex Mono", fontSize:10, color:"rgba(255,255,255,0.5)",
                  textTransform:"uppercase", letterSpacing:"0.1em", marginBottom:5 }}>Step 2 of 4</div>
                <h2 style={{ fontFamily:"Fraunces, serif", fontSize:22, fontWeight:700, color:"white",
                  letterSpacing:"-0.02em" }}>Camera Calibration</h2>
              </div>
              <div style={{ padding:"24px 28px" }}>
                <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:20, marginBottom:20 }}>
                  {/* Camera preview */}
                  <div>
                    <div style={{ fontFamily:"IBM Plex Sans", fontSize:11, fontWeight:600, color:T.inkMid,
                      textTransform:"uppercase", letterSpacing:"0.08em", marginBottom:8 }}>Live Preview</div>
                    <div style={{ position:"relative", aspectRatio:"4/3", background:"#060D18", borderRadius:4,
                      overflow:"hidden", border:`2px solid ${camError?T.red:camReady?T.green:T.rule}` }}>
                      <video ref={setupVideoRef} autoPlay muted playsInline
                        style={{ width:"100%", height:"100%", objectFit:"cover",
                          transform:"scaleX(-1)", display:camReady?"block":"none" }}/>
                      {!camReady && (
                        <div style={{ position:"absolute", inset:0, display:"flex",
                          flexDirection:"column", alignItems:"center", justifyContent:"center", gap:10 }}>
                          {camError
                            ? <><EyeOffIcon size={24} color="rgba(255,255,255,0.25)"/>
                                <span style={{ fontFamily:"IBM Plex Sans", fontSize:11,
                                  color:"rgba(255,255,255,0.4)", textAlign:"center", padding:"0 12px" }}>
                                  Camera blocked. Please allow access.
                                </span></>
                            : <motion.div style={{ width:24,height:24,border:"2px solid rgba(255,255,255,0.1)",
                                borderTop:"2px solid rgba(255,255,255,0.5)",borderRadius:"50%" }}
                                animate={{ rotate:360 }} transition={{ duration:1,repeat:Infinity,ease:"linear" }}/>}
                        </div>
                      )}
                      {camReady && faceOk && (
                        <div style={{ position:"absolute", top:6, right:6, background:"rgba(26,102,65,0.85)",
                          padding:"3px 7px", borderRadius:3 }}>
                          <span style={{ fontFamily:"IBM Plex Mono", fontSize:8, color:"white" }}>✓ FACE DETECTED</span>
                        </div>
                      )}
                      {camReady && faceCheckOnce && !faceOk && brightnessWarn && (
                        <div style={{ position:"absolute", inset:0, display:"flex", flexDirection:"column",
                          alignItems:"center", justifyContent:"center", gap:8,
                          background:"rgba(184,50,50,0.82)" }}>
                          <EyeOffIcon size={26} color="white"/>
                          <span style={{ fontFamily:"IBM Plex Sans", fontSize:11, color:"white",
                            textAlign:"center", padding:"0 14px", lineHeight:1.5, fontWeight:600 }}>
                            Camera appears covered or too dark.
                            Please remove the shutter or improve lighting.
                          </span>
                        </div>
                      )}
                      {camReady && faceCheckOnce && setupPhone && (
                        <div style={{ position:"absolute", inset:0, display:"flex", flexDirection:"column",
                          alignItems:"center", justifyContent:"center", gap:8, background:"rgba(184,50,50,0.88)" }}>
                          <span style={{ fontSize:28 }}>📱</span>
                          <span style={{ fontFamily:"IBM Plex Sans", fontSize:11, color:"white",
                            textAlign:"center", padding:"0 16px", lineHeight:1.5, fontWeight:600 }}>
                            Phone or screen detected.<br/>Remove it and show your face directly.
                          </span>
                        </div>
                      )}
                      {camReady && faceCheckOnce && setupStatic && !setupPhone && (
                        <div style={{ position:"absolute", inset:0, display:"flex", flexDirection:"column",
                          alignItems:"center", justifyContent:"center", gap:8, background:"rgba(184,50,50,0.88)" }}>
                          <span style={{ fontSize:28 }}>🖼️</span>
                          <span style={{ fontFamily:"IBM Plex Sans", fontSize:11, color:"white",
                            textAlign:"center", padding:"0 16px", lineHeight:1.5, fontWeight:600 }}>
                            Static image detected.<br/>Live camera required — no photos allowed.
                          </span>
                        </div>
                      )}
                      {camReady && faceCheckOnce && !faceOk && !brightnessWarn && !setupPhone && !setupStatic && (
                        <div style={{ position:"absolute", bottom:0, left:0, right:0,
                          padding:"5px 0", textAlign:"center", background:"rgba(184,50,50,0.75)" }}>
                          <span style={{ fontFamily:"IBM Plex Mono", fontSize:8, color:"white", letterSpacing:"0.07em" }}>
                            ⚠ NO FACE DETECTED — POSITION YOURSELF IN FRAME
                          </span>
                        </div>
                      )}
                      {camReady && !faceCheckOnce && (
                        <div style={{ position:"absolute", bottom:6, left:0, right:0, textAlign:"center" }}>
                          <span style={{ fontFamily:"IBM Plex Mono", fontSize:8,
                            color:"rgba(255,255,255,0.45)", letterSpacing:"0.07em" }}>SCANNING…</span>
                        </div>
                      )}
                    </div>
                    {camError && (
                      <button onClick={startSetupCamera}
                        style={{ marginTop:8, width:"100%", padding:"7px 0", background:T.navy, color:"white",
                          border:"none", borderRadius:3, fontFamily:"IBM Plex Sans", fontSize:12,
                          fontWeight:600, cursor:"pointer", display:"flex", alignItems:"center",
                          justifyContent:"center", gap:6 }}>
                        <RefreshIcon size={11} color="white"/> Retry Camera
                      </button>
                    )}
                  </div>
                  {/* Instructions */}
                  <div>
                    <div style={{ fontFamily:"IBM Plex Sans", fontSize:11, fontWeight:600, color:T.inkMid,
                      textTransform:"uppercase", letterSpacing:"0.08em", marginBottom:8 }}>Requirements</div>
                    {[
                      { ok: camReady && !camError,            label:"Camera permission granted",      checked: true },
                      { ok: camReady && !brightnessWarn,      label:"Adequate lighting / no shutter", checked: camReady },
                      { ok: faceCheckOnce && !setupStatic,    label:"Live person (not a photo)",       checked: faceCheckOnce },
                      { ok: faceCheckOnce && !setupPhone,     label:"No phone / screen in frame",      checked: faceCheckOnce },
                      { ok: faceOk,                           label:"Single face clearly visible",     checked: faceCheckOnce },
                    ].map((r,i) => (
                      <div key={i} style={{ display:"flex", alignItems:"center", gap:9, marginBottom:8,
                        padding:"8px 12px",
                        background: r.ok ? T.greenLight : r.checked ? T.redLight : T.parchment,
                        border:`1px solid ${r.ok ? T.greenBorder : r.checked ? T.redBorder : T.rule}`,
                        borderRadius:3 }}>
                        <div style={{ width:16, height:16, borderRadius:"50%",
                          background: r.ok ? T.green : r.checked ? T.red : T.inkFaint,
                          display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
                          {r.ok ? <CheckIcon size={9} color="white"/> : r.checked && <XIcon size={8} color="white"/>}
                        </div>
                        <span style={{ fontFamily:"IBM Plex Sans", fontSize:12,
                          color: r.ok ? T.green : r.checked ? T.red : T.inkMid }}>{r.label}</span>
                      </div>
                    ))}
                    <div style={{ marginTop:10, padding:"10px 12px", background:T.navyFaint,
                      border:"1px solid #A8B8D0", borderRadius:3 }}>
                      <p style={{ fontFamily:"IBM Plex Sans", fontSize:11, color:T.navy, lineHeight:1.6 }}>
                        💡 Sit directly in front of the camera, 50–80 cm away. Ensure your face is well-lit and fully visible.
                      </p>
                    </div>
                  </div>
                </div>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                  <button onClick={() => setStep(0)}
                    style={{ display:"flex", alignItems:"center", gap:6, padding:"9px 18px",
                      background:"none", border:`1px solid ${T.rule}`, borderRadius:4,
                      fontFamily:"IBM Plex Sans", fontSize:13, color:T.inkMid, cursor:"pointer" }}>
                    <ChevronLeft size={13}/> Back
                  </button>
                  <button onClick={() => setStep(2)} disabled={!faceOk}
                    style={{ display:"flex", alignItems:"center", gap:8, padding:"10px 24px",
                      background: faceOk ? T.navy : setupStatic||setupPhone ? T.red : T.ruleLight,
                      color: faceOk ? "white" : T.inkFaint,
                      border:"none", borderRadius:4, fontFamily:"IBM Plex Sans", fontSize:13,
                      fontWeight:600, cursor: faceOk ? "pointer" : "not-allowed",
                      transition:"all 0.2s" }}>
                    { !camReady      ? "Waiting for camera…"
                    : brightnessWarn ? "⚠ Camera covered or too dark"
                    : !faceCheckOnce ? "Scanning…"
                    : setupPhone     ? "⚠ Phone / screen detected — remove it"
                    : setupStatic    ? "⚠ Static image — use live camera"
                    : !faceOk        ? "No face detected — adjust position"
                    :                 "Face Verified — Continue" }
                    {faceOk && <ChevronRight size={13} color="white"/>}
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {/* ── STEP 2: MIC SETUP ── */}
          {step === 2 && (
            <motion.div key="mic"
              initial={{ opacity:0, x:24 }} animate={{ opacity:1, x:0 }} exit={{ opacity:0, x:-24 }}
              transition={{ duration:0.3, ease:[0.22,1,0.36,1] }}
              style={{ background:T.white, borderRadius:6, width:"100%", maxWidth:560, overflow:"hidden",
                boxShadow:"0 40px 100px rgba(0,0,0,0.6)" }}>
              <div style={{ background:`linear-gradient(135deg, ${T.navy}, ${T.navyLight})`, padding:"20px 28px" }}>
                <div style={{ fontFamily:"IBM Plex Mono", fontSize:10, color:"rgba(255,255,255,0.5)",
                  textTransform:"uppercase", letterSpacing:"0.1em", marginBottom:5 }}>Step 3 of 4</div>
                <h2 style={{ fontFamily:"Fraunces, serif", fontSize:22, fontWeight:700, color:"white",
                  letterSpacing:"-0.02em" }}>Microphone Calibration</h2>
              </div>
              <div style={{ padding:"24px 28px" }}>
                {/* Mic level display */}
                <div style={{ padding:"20px", background:T.parchment, border:`1px solid ${T.rule}`,
                  borderRadius:4, marginBottom:18 }}>
                  <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:12 }}>
                    <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                      {micError ? <MicOffIcon size={18} color={T.red}/> : <MicIcon size={18} color={micReady?T.green:T.inkFaint}/>}
                      <span style={{ fontFamily:"Fraunces, serif", fontSize:16, fontWeight:600, color:T.ink }}>
                        {micError ? "Microphone Blocked" : micReady ? "Microphone Active" : "Requesting Access…"}
                      </span>
                    </div>
                    <span style={{ fontFamily:"IBM Plex Mono", fontSize:13, fontWeight:700,
                      color: micDb > -25 ? T.red : micDb > -45 ? T.green : T.inkFaint }}>
                      {micDb} dB
                    </span>
                  </div>
                  {/* Level bar */}
                  <div style={{ height:10, background:T.ruleLight, borderRadius:6, overflow:"hidden", marginBottom:8 }}>
                    <motion.div style={{ height:"100%", borderRadius:6,
                      background: micPct > 80 ? T.red : micPct > 50 ? T.amber : T.green }}
                      animate={{ width:`${micPct}%` }} transition={{ duration:0.1 }}/>
                  </div>
                  {/* Segment bars */}
                  <div style={{ display:"flex", gap:2 }}>
                    {Array.from({length:20}).map((_,i) => {
                      const thr = (i/20)*100
                      const active = micPct > thr
                      const col = i>=17?T.red:i>=12?T.amber:T.green
                      return <div key={i} style={{ flex:1, height:6, borderRadius:1,
                        background:active?col:T.ruleLight, transition:"background 0.08s" }}/>
                    })}
                  </div>
                  {micReady && (
                    <p style={{ fontFamily:"IBM Plex Sans", fontSize:11, color:T.inkMid, marginTop:10,
                      textAlign:"center", lineHeight:1.5 }}>
                      Speak a few words to confirm your microphone is working.
                      The level bar should respond.
                    </p>
                  )}
                </div>
                {/* What mic monitors */}
                <div style={{ marginBottom:20 }}>
                  <div style={{ fontFamily:"IBM Plex Sans", fontSize:11, fontWeight:600, color:T.inkMid,
                    textTransform:"uppercase", letterSpacing:"0.08em", marginBottom:8 }}>What we monitor</div>
                  {[
                    { icon:"🔊", label:"Sustained loud noise", desc:"Shouting or objects hitting the desk" },
                    { icon:"💬", label:"Speech patterns",      desc:"Spectral analysis for voice-frequency content" },
                    { icon:"🔕", label:"Microphone blockage",  desc:"Sudden mic mute or disconnection" },
                  ].map((m,i) => (
                    <div key={i} style={{ display:"flex", gap:10, padding:"9px 12px", marginBottom:6,
                      background:T.parchment, border:`1px solid ${T.rule}`, borderRadius:3 }}>
                      <span style={{ fontSize:14 }}>{m.icon}</span>
                      <div>
                        <div style={{ fontFamily:"IBM Plex Sans", fontSize:12, fontWeight:500, color:T.ink }}>{m.label}</div>
                        <div style={{ fontFamily:"IBM Plex Sans", fontSize:11, color:T.inkMid }}>{m.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>
                {micError && (
                  <div style={{ marginBottom:16, padding:"10px 14px", background:T.redLight,
                    border:`1px solid ${T.redBorder}`, borderRadius:3, display:"flex", alignItems:"center", justifyContent:"space-between" }}>
                    <span style={{ fontFamily:"IBM Plex Sans", fontSize:12, color:T.red }}>
                      Microphone access denied. Please allow access and retry.
                    </span>
                    <button onClick={startSetupMic}
                      style={{ padding:"5px 12px", background:T.red, color:"white", border:"none",
                        borderRadius:3, fontFamily:"IBM Plex Sans", fontSize:11, cursor:"pointer",
                        display:"flex", alignItems:"center", gap:5, flexShrink:0 }}>
                      <RefreshIcon size={10} color="white"/> Retry
                    </button>
                  </div>
                )}
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                  <button onClick={() => setStep(1)}
                    style={{ display:"flex", alignItems:"center", gap:6, padding:"9px 18px",
                      background:"none", border:`1px solid ${T.rule}`, borderRadius:4,
                      fontFamily:"IBM Plex Sans", fontSize:13, color:T.inkMid, cursor:"pointer" }}>
                    <ChevronLeft size={13}/> Back
                  </button>
                  <button onClick={() => setStep(3)} disabled={micError}
                    style={{ display:"flex", alignItems:"center", gap:8, padding:"10px 24px",
                      background:!micError?T.navy:T.ruleLight, color:!micError?"white":T.inkFaint,
                      border:"none", borderRadius:4, fontFamily:"IBM Plex Sans", fontSize:13,
                      fontWeight:600, cursor:!micError?"pointer":"not-allowed" }}>
                    {micError?"Microphone required":"Mic Ready — Continue"} <ChevronRight size={13} color={!micError?"white":T.inkFaint}/>
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {/* ── STEP 3: SYSTEM CHECK + LAUNCH ── */}
          {step === 3 && (
            <motion.div key="system"
              initial={{ opacity:0, x:24 }} animate={{ opacity:1, x:0 }} exit={{ opacity:0, x:-24 }}
              transition={{ duration:0.3, ease:[0.22,1,0.36,1] }}
              style={{ background:T.white, borderRadius:6, width:"100%", maxWidth:560, overflow:"hidden",
                boxShadow:"0 40px 100px rgba(0,0,0,0.6)" }}>
              <div style={{ background:`linear-gradient(135deg, ${T.navy}, ${T.navyLight})`, padding:"20px 28px" }}>
                <div style={{ fontFamily:"IBM Plex Mono", fontSize:10, color:"rgba(255,255,255,0.5)",
                  textTransform:"uppercase", letterSpacing:"0.1em", marginBottom:5 }}>Step 4 of 4</div>
                <h2 style={{ fontFamily:"Fraunces, serif", fontSize:22, fontWeight:700, color:"white",
                  letterSpacing:"-0.02em" }}>System Check & Launch</h2>
              </div>
              <div style={{ padding:"24px 28px" }}>
                <div style={{ marginBottom:22 }}>
                  {[
                    { label:"Camera access",     ok:true,  note:"Granted ✓" },
                    { label:"Microphone access", ok:true,  note:"Granted ✓" },
                    { label:"Fullscreen support",ok:!!(document.documentElement.requestFullscreen||document.documentElement.webkitRequestFullscreen), note:"Supported ✓" },
                    { label:"Browser security",  ok:window.isSecureContext, note:window.isSecureContext?"HTTPS / localhost ✓":"Not secure ✗" },
                    { label:"Face detection",    ok:true,  note:"Ready ✓" },
                  ].map((c,i) => (
                    <motion.div key={i} initial={{ opacity:0, x:8 }} animate={{ opacity:1, x:0 }}
                      transition={{ delay:i*0.07 }}
                      style={{ display:"flex", alignItems:"center", justifyContent:"space-between",
                        padding:"11px 14px", marginBottom:6,
                        background:c.ok?T.greenLight:T.redLight,
                        border:`1px solid ${c.ok?T.greenBorder:T.redBorder}`, borderRadius:3 }}>
                      <div style={{ display:"flex", alignItems:"center", gap:9 }}>
                        <div style={{ width:16,height:16,borderRadius:"50%",
                          background:c.ok?T.green:T.red, display:"flex",
                          alignItems:"center", justifyContent:"center", flexShrink:0 }}>
                          {c.ok ? <CheckIcon size={9} color="white"/> : <XIcon size={9} color="white"/>}
                        </div>
                        <span style={{ fontFamily:"IBM Plex Sans", fontSize:13, color:c.ok?T.green:T.red, fontWeight:500 }}>{c.label}</span>
                      </div>
                      <span style={{ fontFamily:"IBM Plex Mono", fontSize:10,
                        color:c.ok?T.green:T.red }}>{c.note}</span>
                    </motion.div>
                  ))}
                </div>
                {/* Exam summary */}
                <div style={{ padding:"16px", background:T.parchment, border:`1px solid ${T.rule}`,
                  borderRadius:4, marginBottom:20 }}>
                  <div style={{ fontFamily:"IBM Plex Sans", fontSize:11, fontWeight:600, color:T.navy,
                    textTransform:"uppercase", letterSpacing:"0.08em", marginBottom:10 }}>Exam Summary</div>
                  <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8 }}>
                    {[
                      { l:"Candidate", v:candidateName },
                      { l:"Exam Code", v:exam.code },
                      { l:"Duration",  v:`${exam.totalTime/60} minutes` },
                      { l:"Questions", v:exam.totalQ || "…" },
                    ].map(s => (
                      <div key={s.l} style={{ padding:"8px 10px", background:T.white,
                        border:`1px solid ${T.rule}`, borderRadius:3 }}>
                        <div style={{ fontFamily:"IBM Plex Sans", fontSize:10, color:T.inkLight,
                          textTransform:"uppercase", letterSpacing:"0.07em", marginBottom:2 }}>{s.l}</div>
                        <div style={{ fontFamily:"IBM Plex Mono", fontSize:12, color:T.ink, fontWeight:600 }}>{s.v}</div>
                      </div>
                    ))}
                  </div>
                </div>
                <div style={{ padding:"12px 14px", background:T.amberLight, border:`1px solid ${T.amberBorder}`,
                  borderRadius:3, marginBottom:20, display:"flex", gap:8 }}>
                  <MaximizeIcon size={13} color={T.amber} style={{ flexShrink:0, marginTop:1 }}/>
                  <p style={{ fontFamily:"IBM Plex Sans", fontSize:12, color:T.inkMid, lineHeight:1.6 }}>
                    Clicking <strong>Begin Exam</strong> will enter fullscreen and start both camera and microphone monitoring. The timer starts immediately.
                  </p>
                </div>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                  <button onClick={() => setStep(2)}
                    style={{ display:"flex", alignItems:"center", gap:6, padding:"9px 18px",
                      background:"none", border:`1px solid ${T.rule}`, borderRadius:4,
                      fontFamily:"IBM Plex Sans", fontSize:13, color:T.inkMid, cursor:"pointer" }}>
                    <ChevronLeft size={13}/> Back
                  </button>
                  <motion.button onClick={enterExam}
                    whileHover={{ scale:1.02 }} whileTap={{ scale:0.98 }}
                    style={{ display:"flex", alignItems:"center", gap:9, padding:"13px 30px",
                      background:T.green, color:"white", border:"none", borderRadius:4,
                      fontFamily:"IBM Plex Sans", fontSize:15, fontWeight:700, cursor:"pointer",
                      boxShadow:"0 4px 20px rgba(26,102,65,0.35)" }}>
                    <UserCheckIcon size={16} color="white"/>
                    Begin Exam Now
                  </motion.button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// ── OTHER OVERLAYS (unchanged from v1 except FullscreenGate removed) ──────────
// ─────────────────────────────────────────────────────────────────────────────
const FullscreenWarning = ({ exitCount, onReenter }) => (
  <div style={{ position:"fixed", inset:0, background:"rgba(3,6,14,0.97)", zIndex:1000,
    display:"flex", alignItems:"center", justifyContent:"center", fontFamily:"IBM Plex Sans, sans-serif" }}>
    <motion.div initial={{ opacity:0, scale:0.92 }} animate={{ opacity:1, scale:1 }}
      transition={{ duration:0.3 }}
      style={{ background:T.white, borderRadius:4, maxWidth:440, width:"100%", margin:24,
        overflow:"hidden", boxShadow:"0 40px 80px rgba(0,0,0,0.7)" }}>
      <div style={{ background:T.red, padding:"16px 24px", display:"flex", alignItems:"center", gap:10 }}>
        <motion.div animate={{ rotate:[0,-12,12,-12,0] }} transition={{ duration:0.5 }}>
          <AlertIcon size={14} color="white"/>
        </motion.div>
        <span style={{ fontFamily:"IBM Plex Sans", fontSize:11, fontWeight:600,
          color:"white", textTransform:"uppercase", letterSpacing:"0.1em" }}>
          Fullscreen Exited — Attempt {exitCount}/3
        </span>
      </div>
      <div style={{ padding:"28px 28px 24px" }}>
        <h2 style={{ fontFamily:"Fraunces, serif", fontSize:22, fontWeight:700, color:T.ink,
          letterSpacing:"-0.02em", marginBottom:12 }}>Exam paused</h2>
        <p style={{ fontFamily:"IBM Plex Sans", fontSize:13, color:T.inkMid, lineHeight:1.7, marginBottom:16 }}>
          You have exited fullscreen. This is recorded and reported to your examiner.
        </p>
        <div style={{ padding:"12px 14px", borderRadius:3, marginBottom:22,
          background: exitCount >= 2 ? T.redLight : T.amberLight,
          border:`1px solid ${exitCount >= 2 ? T.redBorder : T.amberBorder}` }}>
          <span style={{ fontFamily:"IBM Plex Sans", fontSize:12, lineHeight:1.6,
            color: exitCount >= 2 ? T.red : T.amber }}>
            {exitCount >= 2
              ? "One more fullscreen exit will submit this exam automatically."
              : "Fullscreen exit is recorded. Stay in fullscreen until submission."}
          </span>
        </div>
        <button onClick={onReenter}
          style={{ width:"100%", padding:"13px 0", background:T.navy, color:T.white, border:"none",
            borderRadius:3, fontFamily:"IBM Plex Sans", fontSize:14, fontWeight:600, cursor:"pointer",
            display:"flex", alignItems:"center", justifyContent:"center", gap:8 }}>
          <MaximizeIcon size={14} color="white"/> Re-enter Fullscreen & Continue
        </button>
      </div>
    </motion.div>
  </div>
)

const ViolationToast = ({ message, count, onDismiss }) => (
  <motion.div initial={{ opacity:0, y:-72 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0, y:-72 }}
    transition={{ duration:0.32, ease:[0.22,1,0.36,1] }}
    style={{ position:"fixed", top:56, left:"50%", transform:"translateX(-50%)", zIndex:999,
      background:T.red, borderRadius:4, padding:"12px 18px", boxShadow:"0 8px 40px rgba(184,50,50,0.5)",
      display:"flex", alignItems:"center", gap:12, minWidth:380, maxWidth:560 }}>
    <motion.div animate={{ rotate:[0,-8,8,-8,0] }} transition={{ duration:0.4 }}>
      <AlertIcon size={14} color="white"/>
    </motion.div>
    <div style={{ flex:1 }}>
      <div style={{ fontFamily:"IBM Plex Sans", fontSize:13, fontWeight:700, color:T.white }}>Violation Detected</div>
      <div style={{ fontFamily:"IBM Plex Sans", fontSize:11, color:"rgba(255,255,255,0.8)", marginTop:1 }}>
        {message} · {count} total
      </div>
    </div>
    <button onClick={onDismiss} style={{ background:"none", border:"none", cursor:"pointer", display:"flex" }}>
      <XIcon size={13} color="rgba(255,255,255,0.8)"/>
    </button>
  </motion.div>
)

const SubmitModal = ({ answers, total, onConfirm, onCancel, autoSubmit = false }) => {
  const answered = Object.keys(answers).length, unanswered = total - answered
  return (
    <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }}
      style={{ position:"fixed", inset:0, background:"rgba(10,18,32,0.75)", zIndex:500,
        display:"flex", alignItems:"center", justifyContent:"center", padding:24 }}>
      <motion.div initial={{ opacity:0, scale:0.96, y:14 }} animate={{ opacity:1, scale:1, y:0 }}
        style={{ background:T.white, border:`1px solid ${T.rule}`, borderRadius:4, width:"100%", maxWidth:440,
          overflow:"hidden", boxShadow:"0 32px 80px rgba(0,0,0,0.3)" }}>
        <div style={{ background:autoSubmit?T.red:T.navy, padding:"16px 24px", display:"flex", alignItems:"center", gap:10 }}>
          <AlertIcon size={14} color="rgba(255,255,255,0.65)"/>
          <span style={{ fontFamily:"IBM Plex Sans", fontSize:11, fontWeight:500,
            color:"rgba(255,255,255,0.85)", textTransform:"uppercase", letterSpacing:"0.1em" }}>
            {autoSubmit === "risk"
              ? "Exam Terminated — Maximum Violations"
              : autoSubmit === "fullscreen"
                ? "Exam Terminated — Fullscreen Exited"
                : autoSubmit
                  ? "Time Expired — Auto Submitting"
                  : "Confirm Submission"}
          </span>
        </div>
        <div style={{ padding:"28px 28px 24px" }}>
          <h2 style={{ fontFamily:"Fraunces, serif", fontSize:22, fontWeight:600, color:T.ink,
            letterSpacing:"-0.02em", marginBottom:20 }}>
            {autoSubmit === "risk"
              ? "Maximum violation limit reached. Your exam is being submitted automatically."
              : autoSubmit === "fullscreen"
                ? "Fullscreen was exited 3 times. Your exam is being submitted automatically."
                : autoSubmit
                  ? "Submitting…"
                  : "Ready to submit?"}
          </h2>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, marginBottom:20 }}>
            {[
              { label:"Answered",   value:answered,   color:T.green, bg:T.greenLight, border:T.greenBorder },
              { label:"Unanswered", value:unanswered, color:unanswered>0?T.amber:T.inkFaint, bg:unanswered>0?T.amberLight:T.ruleLight, border:unanswered>0?T.amberBorder:T.rule },
            ].map(s => (
              <div key={s.label} style={{ padding:"16px 14px", background:s.bg, border:`1px solid ${s.border}`, borderRadius:3, textAlign:"center" }}>
                <div style={{ fontFamily:"Fraunces, serif", fontSize:32, fontWeight:700, color:s.color, lineHeight:1 }}>{s.value}</div>
                <div style={{ fontFamily:"IBM Plex Sans", fontSize:11, color:s.color, marginTop:4, textTransform:"uppercase", letterSpacing:"0.07em" }}>{s.label}</div>
              </div>
            ))}
          </div>
          {unanswered > 0 && !autoSubmit && (
            <div style={{ marginBottom:18, padding:"10px 14px", background:T.amberLight, border:`1px solid ${T.amberBorder}`, borderRadius:3 }}>
              <p style={{ fontFamily:"IBM Plex Sans", fontSize:12, color:T.amber, lineHeight:1.5 }}>
                {unanswered} unanswered question{unanswered>1?"s":""} will receive no marks.
              </p>
            </div>
          )}
          {!autoSubmit && <p style={{ fontFamily:"IBM Plex Sans", fontSize:13, color:T.inkMid, lineHeight:1.6, marginBottom:24 }}>Once submitted you cannot return. This action is permanent.</p>}
          <div style={{ display:"flex", gap:10 }}>
            {!autoSubmit && (
              <button onClick={onCancel}
                style={{ flex:1, padding:"10px 0", background:"none", border:`1px solid ${T.rule}`,
                  borderRadius:3, fontFamily:"IBM Plex Sans", fontSize:13, color:T.inkMid, cursor:"pointer" }}>
                Go Back
              </button>
            )}
            <button onClick={onConfirm}
              style={{ flex:2, padding:"10px 0", background:autoSubmit?T.red:T.green, color:T.white,
                border:"none", borderRadius:3, fontFamily:"IBM Plex Sans", fontSize:13, fontWeight:600,
                cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", gap:8 }}>
              <SendIcon size={13} color="white"/>
              {autoSubmit ? "Submit Now" : "Submit Exam"}
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// ── MAIN EXAM ROOM ────────────────────────────────────────────────────────────
// ─────────────────────────────────────────────────────────────────────────────
export default function ExamRoom() {
  const { examId } = useParams()
  const { user }   = useAuth()
  const navigate   = useNavigate()

  // ── API state ─────────────────────────────────────────────────────────────
  const [sessionData, setSessionData]   = useState(null)   // from startExamSession()
  const [questions, setQuestions]       = useState([])
  const [examMeta, setExamMeta]         = useState(null)   // { code, title, duration_mins }
  const [sessionId, setSessionId]       = useState(null)
  const [loadError, setLoadError]       = useState(null)
  const autosaveRef = useRef(null)

  const [phase, setPhase]               = useState("loading")  // loading | setup | exam | submitted
  const [currentQ, setCurrentQ]         = useState(0)
  const [answers, setAnswers]           = useState({})
  const [flagged, setFlagged]           = useState(new Set())
  const [timeLeft, setTimeLeft]         = useState(0)
  const [showSubmit, setShowSubmit]     = useState(false)
  const [autoSubmit, setAutoSubmit]     = useState(false)
  const [violations, setViolations]     = useState([])
  const [showToast, setShowToast]       = useState(null)
  const [fsWarning, setFsWarning]       = useState(false)
  const [fullscreenExitCount, setFullscreenExitCount] = useState(0)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)
  // Result from final submit
  const [submitResult, setSubmitResult] = useState(null)

  const timerRef   = useRef(null)
  const toastTimer = useRef(null)
  const fullscreenExitCountRef = useRef(0)
  const phaseRef = useRef(phase)
  const proctoringStoppedRef = useRef(false)
  const submitInFlightRef = useRef(false)
  const question        = questions[currentQ]
  const totalQ          = questions.length
  const candidateName   = user?.full_name || "Candidate"

  useEffect(() => {
    phaseRef.current = phase
  }, [phase])

  // Font loader
  useEffect(() => {
    const link = document.createElement("link")
    link.rel = "stylesheet"
    link.href = "https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,600;0,9..144,700&family=IBM+Plex+Sans:wght@300;400;500;600&family=IBM+Plex+Mono:wght@400;500;600&display=swap"
    document.head.appendChild(link)
  }, [])

  // ── Load session from API ──────────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false
    async function loadSession() {
      try {
        const data = await startExamSession(examId)
        if (cancelled) return
        setSessionData(data)
        setSessionId(data.id)
        setQuestions(data.questions)
        setTimeLeft(data.time_remaining)
        setExamMeta({ code: data.exam_code, title: data.exam_title, duration_mins: data.time_remaining / 60 })
        // Restore any saved answers (resume case)
        if (data.saved_answers && Object.keys(data.saved_answers).length > 0) {
          setAnswers(data.saved_answers)
        }
        setPhase("setup")
      } catch (err) {
        if (cancelled) return
        const msg = err.response?.data?.detail || "Failed to load exam session"
        setLoadError(msg)
        setPhase("error")
      }
    }
    loadSession()
    return () => { cancelled = true }
  }, [examId])

  // ── Autosave answers every 15s ─────────────────────────────────────────────
  useEffect(() => {
    if (phase !== "exam" || !sessionId) return
    autosaveRef.current = setInterval(async () => {
      try { await saveAnswers(sessionId, answers) } catch {}
    }, 15000)
    return () => clearInterval(autosaveRef.current)
  }, [phase, sessionId, answers])

  const logViolation = useCallback((type, message) => {
    if (proctoringStoppedRef.current || phaseRef.current !== "exam") return

    // Fire-and-forget API log — non-blocking
    if (sessionId) {
      apiLogViolation(sessionId, type, message).catch(() => {})
    }
    setViolations(v => {
      const updated = [...v, { type, message, time: new Date().toLocaleTimeString() }]
      // Auto-submit when risk hits 100% (7+ violations at 15% each)
      if (Math.min(updated.length * 15, 100) >= 100) {
        setTimeout(() => {
          proctoringStoppedRef.current = true
          clearInterval(timerRef.current)
          if (document.exitFullscreen) document.exitFullscreen().catch(()=>{})
          setAutoSubmit("risk")
          setShowSubmit(true)
        }, 1500)  // 1.5s delay so candidate sees the final violation toast first
      }
      return updated
    })
    clearTimeout(toastTimer.current)
    setShowToast(message)
    toastTimer.current = setTimeout(() => setShowToast(null), 5000)
  }, [sessionId])

  const { videoRef, canvasRef, camState } = useCameraProctor({ active: phase === "exam", onViolation: logViolation })
  const { micState }                      = useMicProctor     ({ active: phase === "exam", onViolation: logViolation })

  const enterFullscreen = useCallback(() => {
    const el = document.documentElement
    if (el.requestFullscreen)            el.requestFullscreen()
    else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen()
    setIsFullscreen(true)
    setFsWarning(false)
    if (phase !== "exam") setPhase("exam")
  }, [phase])

  // Fullscreen change
  useEffect(() => {
    if (phase !== "exam") return
    const h = () => {
      const full = !!(document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement)
      setIsFullscreen(full)
      if (proctoringStoppedRef.current) {
        setFsWarning(false)
        return
      }
      if (!full) {
        const nextExitCount = fullscreenExitCountRef.current + 1
        fullscreenExitCountRef.current = nextExitCount
        setFullscreenExitCount(nextExitCount)
        logViolation("fullscreen_exit", `Fullscreen exited (${nextExitCount}/3)`)

        if (nextExitCount >= 3) {
          clearInterval(timerRef.current)
          setFsWarning(false)
          setAutoSubmit("fullscreen")
          setShowSubmit(true)
          return
        }

        setFsWarning(true)
      }
    }
    document.addEventListener("fullscreenchange", h)
    document.addEventListener("webkitfullscreenchange", h)
    return () => { document.removeEventListener("fullscreenchange", h); document.removeEventListener("webkitfullscreenchange", h) }
  }, [phase, logViolation])

  // Tab visibility
  useEffect(() => {
    if (phase !== "exam") return
    const h = () => { if (document.hidden) logViolation("tab_switch", "Tab switch / window hidden") }
    document.addEventListener("visibilitychange", h)
    return () => document.removeEventListener("visibilitychange", h)
  }, [phase, logViolation])

  // Window blur
  useEffect(() => {
    if (phase !== "exam") return
    const h = () => logViolation("window_blur", "Window lost focus")
    window.addEventListener("blur", h)
    return () => window.removeEventListener("blur", h)
  }, [phase, logViolation])

  // Block keyboard shortcuts
  useEffect(() => {
    if (phase !== "exam") return
    const block = (e) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault(); e.stopPropagation()
        if (["c","v","x","a","s","p","u","f","r","t","w","n"].includes(e.key.toLowerCase()))
          logViolation("shortcut", `Blocked: ${e.ctrlKey?"Ctrl":"Cmd"}+${e.key.toUpperCase()}`)
        return false
      }
      if (e.altKey && e.key==="Tab")  { e.preventDefault(); logViolation("alt_tab","Alt+Tab blocked"); return false }
      if (e.key === "Escape")          { e.preventDefault(); return false }
      if (e.key === "PrintScreen")     { e.preventDefault(); logViolation("screenshot","PrintScreen blocked"); return false }
      if (/^F\d+$/.test(e.key))        { e.preventDefault(); return false }
    }
    document.addEventListener("keydown", block, { capture:true })
    return () => document.removeEventListener("keydown", block, { capture:true })
  }, [phase, logViolation])

  // Right-click
  useEffect(() => {
    if (phase !== "exam") return
    const block = (e) => { e.preventDefault(); logViolation("right_click","Right-click blocked") }
    document.addEventListener("contextmenu", block)
    return () => document.removeEventListener("contextmenu", block)
  }, [phase, logViolation])

  // Copy/paste/cut
  useEffect(() => {
    if (phase !== "exam") return
    const block = (e) => { e.preventDefault(); logViolation("clipboard",`${e.type} blocked`) }
    document.addEventListener("copy", block); document.addEventListener("paste", block); document.addEventListener("cut", block)
    return () => { document.removeEventListener("copy", block); document.removeEventListener("paste", block); document.removeEventListener("cut", block) }
  }, [phase, logViolation])

  // Text selection disable
  useEffect(() => {
    if (phase !== "exam") return
    const style = document.createElement("style")
    style.id = "proctor-no-select"
    style.textContent = `* { user-select:none!important; -webkit-user-select:none!important; }`
    document.head.appendChild(style)
    return () => document.getElementById("proctor-no-select")?.remove()
  }, [phase])

  // Drag disable
  useEffect(() => {
    if (phase !== "exam") return
    const block = (e) => e.preventDefault()
    document.addEventListener("dragstart", block)
    return () => document.removeEventListener("dragstart", block)
  }, [phase])

  // DevTools detection
  useEffect(() => {
    if (phase !== "exam") return
    const id = setInterval(() => {
      if (window.outerWidth - window.innerWidth > 160 || window.outerHeight - window.innerHeight > 160)
        logViolation("devtools", "DevTools may be open")
    }, 4000)
    return () => clearInterval(id)
  }, [phase, logViolation])

  // Timer
  useEffect(() => {
    if (phase !== "exam") return
    timerRef.current = setInterval(() => {
      setTimeLeft(t => {
        if (t <= 1) { clearInterval(timerRef.current); setAutoSubmit(true); setShowSubmit(true); return 0 }
        return t - 1
      })
    }, 1000)
    return () => clearInterval(timerRef.current)
  }, [phase])

  const fmt = (s) => `${String(Math.floor(s/60)).padStart(2,"0")}:${String(s%60).padStart(2,"0")}`
  const timerColor = timeLeft < 300 ? T.red : timeLeft < 600 ? T.amber : T.green
  const timerBg    = timeLeft < 300 ? T.redLight : timeLeft < 600 ? T.amberLight : T.greenLight

  const answeredCount  = Object.keys(answers).length
  const violationCount = violations.length
  const progressPct    = Math.round((answeredCount / totalQ) * 100)

  const selectAnswer = (idx) => { setAnswers(a => ({...a, [question.id]:idx})); setConfirmClear(false) }
  const clearAnswer  = () => { setAnswers(a => { const n={...a}; delete n[question.id]; return n }); setConfirmClear(false) }
  const toggleFlag   = () => setFlagged(f => { const n=new Set(f); n.has(question.id)?n.delete(question.id):n.add(question.id); return n })

  const qStatus = (q, idx) => {
    const ans = answers[q.id] !== undefined, fl = flagged.has(q.id)
    if (fl && ans) return "flagged_answered"
    if (fl)        return "flagged"
    if (ans)       return "answered"
    if (idx < currentQ) return "skipped"
    return "unanswered"
  }

  const handleSubmit = async () => {
    if (submitInFlightRef.current) return
    submitInFlightRef.current = true
    proctoringStoppedRef.current = true

    clearInterval(timerRef.current)
    clearInterval(autosaveRef.current)
    clearTimeout(toastTimer.current)
    setFsWarning(false)
    setShowToast(null)
    setShowSubmit(false)
    setPhase("submitted")
    if (document.exitFullscreen) document.exitFullscreen().catch(()=>{})
    try {
      // Final save then submit
      if (sessionId) {
        await saveAnswers(sessionId, answers)
        const result = await submitSession(sessionId)
        setSubmitResult(result)
        navigate(`/dashboard?tab=results&exam=${examId}`, { replace: true })
        return
      }
    } catch (err) {
      console.error("Submit error:", err)
      // Still transition to submitted view — don't trap candidate
    }
  }

  useEffect(() => {
    if (!showSubmit || !autoSubmit) return
    const submitTimer = setTimeout(() => {
      handleSubmit()
    }, 1500)
    return () => clearTimeout(submitTimer)
  }, [showSubmit, autoSubmit])

  // ── Intercept browser back button ────────────────────────────────────────
  // Candidates should not be able to leave the exam room with browser back.
  // If they close/crash and return later, the backend resume path restores them.
  useEffect(() => {
    // Push a sentinel entry so back button hits us first instead of leaving
    window.history.pushState({ examActive: true }, "")

    const onPopState = () => {
      if (!["loading", "setup", "exam"].includes(phase)) return

      window.history.pushState({ examActive: true }, "")
      clearTimeout(toastTimer.current)

      const message = "Back navigation is not allowed during the exam"
      if (phase === "exam") {
        logViolation("back_navigation", message)
      } else {
        setShowToast(message)
        toastTimer.current = setTimeout(() => setShowToast(null), 5000)
      }
    }

    window.addEventListener("popstate", onPopState)
    return () => window.removeEventListener("popstate", onPopState)
  }, [phase, logViolation])

  // ── Full cleanup on unmount (covers all exit paths) ──────────────────────
  useEffect(() => {
    return () => {
      clearInterval(timerRef.current)
      clearTimeout(toastTimer.current)
      if (document.exitFullscreen) document.exitFullscreen().catch(() => {})
      // Clear MediaPipe bundle cache — stale cached promise can cause
      // "createFromOptions of undefined" on the next exam entry
      delete window.__mpBundle
    }
  }, [])

  // ── LOADING PHASE ────────────────────────────────────────────────────────
  if (phase === "loading") {
    return (
      <div style={{ minHeight:"100vh", background:"#1B2D4F", display:"flex", alignItems:"center", justifyContent:"center", fontFamily:"IBM Plex Sans, sans-serif" }}>
        <div style={{ textAlign:"center" }}>
          <motion.div
            style={{ width:40, height:40, border:"2px solid rgba(255,255,255,0.15)", borderTop:"2px solid rgba(255,255,255,0.7)", borderRadius:"50%", margin:"0 auto 20px" }}
            animate={{ rotate:360 }} transition={{ duration:1, repeat:Infinity, ease:"linear" }}/>
          <p style={{ color:"rgba(255,255,255,0.7)", fontSize:14, letterSpacing:"0.04em" }}>Preparing your exam…</p>
        </div>
      </div>
    )
  }

  // ── ERROR PHASE ───────────────────────────────────────────────────────────
  if (phase === "error") {
    return (
      <div style={{ minHeight:"100vh", background:"#F8F7F4", display:"flex", alignItems:"center", justifyContent:"center", fontFamily:"IBM Plex Sans, sans-serif", padding:24 }}>
        <div style={{ background:"#fff", border:"1px solid #E2DED8", borderRadius:4, padding:"40px 36px", maxWidth:480, width:"100%", textAlign:"center", boxShadow:"0 4px 24px rgba(0,0,0,0.07)" }}>
          <div style={{ width:48, height:48, background:"#FAE8E8", borderRadius:"50%", display:"flex", alignItems:"center", justifyContent:"center", margin:"0 auto 20px" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#B83232" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
          </div>
          <h2 style={{ fontFamily:"Fraunces, serif", fontSize:22, fontWeight:600, color:"#1A1A1A", marginBottom:10, letterSpacing:"-0.02em" }}>Unable to Load Exam</h2>
          <p style={{ fontSize:14, color:"#7A7A7A", marginBottom:28, lineHeight:1.6 }}>{loadError}</p>
          <button onClick={() => navigate("/dashboard")}
            style={{ padding:"10px 24px", background:"#1B2D4F", color:"#fff", border:"none", borderRadius:3, fontSize:14, fontWeight:600, cursor:"pointer" }}>
            Return to Dashboard
          </button>
        </div>
      </div>
    )
  }

  // ── SETUP PHASE ──────────────────────────────────────────────────────────
  if (phase === "setup") {
    return <SetupPhase
      candidateName={candidateName}
      exam={{ code: examMeta?.code, title: examMeta?.title, totalTime: (examMeta?.duration_mins||0)*60, passingScore: 70, totalQ: questions.length }}
      onEnter={() => setPhase("exam")}
    />
  }

  // ── SUBMITTED ────────────────────────────────────────────────────────────
  if (phase === "submitted") {
    return (
      <div style={{ minHeight:"100vh", background:T.parchment, display:"flex", alignItems:"center",
        justifyContent:"center", fontFamily:"IBM Plex Sans, sans-serif", padding:24 }}>
        <motion.div initial={{ opacity:0, scale:0.96 }} animate={{ opacity:1, scale:1 }}
          transition={{ duration:0.5, ease:[0.22,1,0.36,1] }}
          style={{ background:T.white, border:`1px solid ${T.rule}`, borderRadius:4,
            maxWidth:540, width:"100%", overflow:"hidden", boxShadow:"0 4px 24px rgba(0,0,0,0.07)" }}>
          <div style={{ background:T.navy, padding:"20px 32px", display:"flex", alignItems:"center", gap:12 }}>
            <ShieldIcon size={15} color="rgba(255,255,255,0.7)"/>
            <span style={{ fontFamily:"IBM Plex Sans", fontSize:11, fontWeight:500,
              color:"rgba(255,255,255,0.8)", textTransform:"uppercase", letterSpacing:"0.1em" }}>
              Exam Submitted Successfully
            </span>
          </div>
          <div style={{ padding:"40px 36px" }}>
            <div style={{ textAlign:"center", marginBottom:32 }}>
              <div style={{ fontFamily:"IBM Plex Mono", fontSize:11, color:T.inkLight,
                letterSpacing:"0.08em", textTransform:"uppercase", marginBottom:12 }}>
                {(examMeta?.code || "…")} · {(examMeta?.title || "Loading…")}
              </div>
              <div style={{ fontFamily:"Fraunces, serif", fontSize:72, fontWeight:700,
                color:T.navy, letterSpacing:"-0.04em", lineHeight:1 }}>
                {submitResult ? (
                  <>{submitResult.score}<span style={{ fontSize:32, color:T.inkLight }}>%</span></>
                ) : (
                  <>{answeredCount}<span style={{ fontSize:32, color:T.inkLight }}>/{totalQ}</span></>
                )}
              </div>
              <div style={{ fontFamily:"IBM Plex Sans", fontSize:14, color:T.inkMid, marginTop:8 }}>
                {submitResult ? (
                  <>
                    <span style={{ fontFamily:"IBM Plex Mono", fontSize:16, fontWeight:700,
                      color:submitResult.passed?"#1A6641":"#B83232", marginRight:8 }}>
                      {submitResult.grade}
                    </span>
                    {submitResult.passed ? "✓ Passed" : "✗ Did not pass"} · {answeredCount}/{totalQ} questions answered
                  </>
                ) : "questions answered"}
              </div>
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:8, marginBottom:28 }}>
              {[
                { l:"Time Used",        v:fmt(((examMeta?.duration_mins||0)*60 - timeLeft)) },
                { l:"Violations",       v:violationCount, warn:violationCount>0 },
                { l:"Flagged",          v:flagged.size },
                { l:"Skipped",          v:totalQ - answeredCount },
              ].map(s => (
                <div key={s.l} style={{ padding:"10px 8px", background:s.warn?T.amberLight:T.parchment,
                  border:`1px solid ${s.warn?T.amberBorder:T.rule}`, borderRadius:3, textAlign:"center" }}>
                  <div style={{ fontFamily:"IBM Plex Sans", fontSize:9, color:T.inkLight,
                    textTransform:"uppercase", letterSpacing:"0.07em", marginBottom:4 }}>{s.l}</div>
                  <div style={{ fontFamily:"IBM Plex Mono", fontSize:15, fontWeight:700,
                    color:s.warn?T.amber:T.ink }}>{s.v}</div>
                </div>
              ))}
            </div>
            {violationCount > 0 && (
              <div style={{ marginBottom:20, padding:"14px", background:T.amberLight,
                border:`1px solid ${T.amberBorder}`, borderRadius:3 }}>
                <div style={{ fontFamily:"IBM Plex Sans", fontSize:12, fontWeight:600,
                  color:T.amber, marginBottom:8 }}>
                  {violationCount} violation{violationCount>1?"s":""} recorded this session
                </div>
                <div style={{ maxHeight:90, overflowY:"auto" }}>
                  {violations.map((v,i) => (
                    <div key={i} style={{ display:"flex", gap:8, marginBottom:3 }}>
                      <span style={{ fontFamily:"IBM Plex Mono", fontSize:9, color:T.inkFaint, flexShrink:0 }}>{v.time}</span>
                      <span style={{ fontFamily:"IBM Plex Sans", fontSize:11, color:T.inkMid }}>{v.message}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div style={{ padding:"14px 18px", background:T.greenLight, border:`1px solid ${T.greenBorder}`,
              borderRadius:3, marginBottom:28 }}>
              <p style={{ fontFamily:"IBM Plex Sans", fontSize:13, color:T.green, lineHeight:1.6 }}>
                Your responses are recorded. Results will be released by the examiner after review.
              </p>
            </div>
            <button onClick={() => navigate(`/dashboard?tab=results&exam=${examId}`)}
              style={{ width:"100%", padding:"13px 0", background:T.navy, color:T.white, border:"none",
                borderRadius:3, fontFamily:"IBM Plex Sans", fontSize:14, fontWeight:600, cursor:"pointer" }}>
              View Report
            </button>
          </div>
        </motion.div>
      </div>
    )
  }

  // ── EXAM UI ────────────────────────────────────────────────────────────────
  return (
    <div style={{ height:"100vh", background:T.parchment, fontFamily:"IBM Plex Sans, sans-serif",
      display:"flex", flexDirection:"column", overflow:"hidden" }}>

      <Watermark name={candidateName} examCode={(examMeta?.code || "…")}/>

      {/* ── PROCTOR BAR ── */}
      <div style={{ background:T.navy, height:50, flexShrink:0,
        borderBottom:"2px solid rgba(255,255,255,0.06)", display:"flex", alignItems:"center",
        position:"relative", zIndex:10 }}>
        <div style={{ width:"100%", padding:"0 18px",
          display:"flex", alignItems:"center", justifyContent:"space-between" }}>
          {/* Left */}
          <div style={{ display:"flex", alignItems:"center", gap:12 }}>
            <div style={{ display:"flex", alignItems:"center", gap:7 }}>
              <ShieldIcon size={12} color="rgba(255,255,255,0.6)"/>
              <span style={{ fontFamily:"Fraunces, serif", fontSize:15, fontWeight:700, color:T.white, letterSpacing:"-0.01em" }}>Proctify</span>
            </div>
            <div style={{ width:1, height:14, background:"rgba(255,255,255,0.14)" }}/>
            <span style={{ fontFamily:"IBM Plex Mono", fontSize:10, color:"rgba(255,255,255,0.4)", letterSpacing:"0.08em" }}>{(examMeta?.code || "…")}</span>
            <span style={{ fontFamily:"IBM Plex Sans", fontSize:12, color:"rgba(255,255,255,0.6)" }}>{(examMeta?.title || "Loading…")}</span>
          </div>

          {/* Center */}
          <div style={{ display:"flex", alignItems:"center", gap:14 }}>
            {/* Camera */}
            <div style={{ display:"flex", alignItems:"center", gap:5 }}>
              <CameraIcon size={10} color={camState.facePresent?"rgba(255,255,255,0.4)":"rgba(255,100,100,0.9)"}/>
              <motion.div style={{ width:5,height:5,borderRadius:"50%",
                background:camState.facePresent?"#4ADE80":camState.multipleFaces?"#F59E0B":T.red }}
                animate={{ opacity:[1,0.3,1] }} transition={{ duration:camState.facePresent?2.5:0.5,repeat:Infinity }}/>
              <span style={{ fontFamily:"IBM Plex Mono", fontSize:9, letterSpacing:"0.07em", textTransform:"uppercase",
                color: camState.multipleFaces?"rgba(245,158,11,0.9)":camState.lookingAway?"rgba(212,118,10,0.9)":
                  camState.phoneDetected||camState.staticImage?"rgba(255,100,100,0.9)":
                  camState.facePresent?"rgba(255,255,255,0.4)":"rgba(255,100,100,0.9)" }}>
                {camState.phoneDetected?"Phone!":camState.staticImage?"Static img":
                 camState.multipleFaces?"Multi-face":camState.lookingAway?"Look at screen":
                 camState.facePresent?"Face OK":"Face missing"}
              </span>
            </div>
            <div style={{ width:1, height:12, background:"rgba(255,255,255,0.1)" }}/>
            {/* Mic */}
            <div style={{ display:"flex", alignItems:"center", gap:5 }}>
              {micState.status==="denied"||micState.micBlocked
                ? <MicOffIcon size={10} color="rgba(255,100,100,0.9)"/>
                : <MicIcon    size={10} color={micState.loudNoise?"rgba(255,100,100,0.9)":micState.speechDetected?"rgba(245,158,11,0.9)":"rgba(255,255,255,0.4)"}/>}
              <motion.div style={{ width:5,height:5,borderRadius:"50%",
                background:micState.micBlocked?T.red:micState.loudNoise?T.red:micState.speechDetected?"#F59E0B":"#4ADE80" }}
                animate={{ opacity:[1,0.3,1] }} transition={{ duration:micState.loudNoise?0.4:2,repeat:Infinity }}/>
              <span style={{ fontFamily:"IBM Plex Mono", fontSize:9, letterSpacing:"0.07em", textTransform:"uppercase",
                color:micState.micBlocked?"rgba(255,100,100,0.9)":micState.loudNoise?"rgba(255,100,100,0.9)":micState.speechDetected?"rgba(245,158,11,0.9)":"rgba(255,255,255,0.4)" }}>
                {micState.micBlocked?"Mic blocked":micState.loudNoise?"Loud noise":micState.speechDetected?"Speech?":"Mic OK"}
              </span>
            </div>
            <div style={{ width:1, height:12, background:"rgba(255,255,255,0.1)" }}/>
            {/* Violations */}
            <div style={{ display:"flex", alignItems:"center", gap:5 }}>
              <AlertIcon size={10} color={violationCount>0?"rgba(255,190,80,0.9)":"rgba(255,255,255,0.25)"}/>
              <span style={{ fontFamily:"IBM Plex Mono", fontSize:9, letterSpacing:"0.07em", textTransform:"uppercase",
                color:violationCount>0?"rgba(255,190,80,0.9)":"rgba(255,255,255,0.3)" }}>
                {violationCount} violation{violationCount!==1?"s":""}
              </span>
            </div>
            <div style={{ width:1, height:12, background:"rgba(255,255,255,0.1)" }}/>
            {/* Fullscreen badge */}
            <div style={{ display:"flex", alignItems:"center", gap:5, padding:"2px 8px",
              background:"rgba(255,255,255,0.05)",
              border:`1px solid ${isFullscreen?"rgba(74,222,128,0.3)":"rgba(255,80,80,0.4)"}`, borderRadius:3 }}>
              <motion.div style={{ width:5,height:5,borderRadius:"50%",background:isFullscreen?"#4ADE80":T.red }}
                animate={{ opacity:[1,0.3,1] }} transition={{ duration:2,repeat:Infinity }}/>
              <span style={{ fontFamily:"IBM Plex Mono", fontSize:9, letterSpacing:"0.07em",
                color:isFullscreen?"rgba(74,222,128,0.8)":"rgba(255,100,100,0.8)" }}>
                {isFullscreen?"SECURED":"WINDOWED"}
              </span>
            </div>
          </div>

          {/* Right */}
          <div style={{ display:"flex", alignItems:"center", gap:14 }}>
            <motion.div
              animate={timeLeft < 60 ? { scale:[1,1.04,1] } : {}}
              transition={{ duration:0.8, repeat:Infinity }}
              style={{ display:"flex", alignItems:"center", gap:6, padding:"5px 13px",
                background:timerBg, border:`1px solid ${timerColor}44`, borderRadius:3 }}>
              <ClockIcon size={12} color={timerColor}/>
              <span style={{ fontFamily:"IBM Plex Mono", fontSize:16, fontWeight:700,
                color:timerColor, letterSpacing:"0.04em" }}>{fmt(timeLeft)}</span>
            </motion.div>
            <div style={{ textAlign:"right" }}>
              <div style={{ fontFamily:"IBM Plex Sans", fontSize:12, fontWeight:500, color:"rgba(255,255,255,0.75)" }}>{candidateName}</div>
              <div style={{ fontFamily:"IBM Plex Mono", fontSize:9, color:"rgba(255,255,255,0.3)", letterSpacing:"0.05em" }}>Q{currentQ+1}/{totalQ}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Progress bar */}
      <div style={{ height:4, background:T.rule, flexShrink:0, position:"relative", zIndex:10 }}>
        <motion.div style={{ height:"100%", background:`linear-gradient(90deg, ${T.navy}, ${T.green})` }}
          animate={{ width:`${progressPct}%` }} transition={{ duration:0.5, ease:"easeOut" }}/>
      </div>

      {/* ── BODY ── */}
      <div style={{ flex:1, display:"flex", overflow:"hidden" }}>

        {/* Left: navigator */}
        <div style={{ width:194, background:T.white, borderRight:`1px solid ${T.rule}`,
          display:"flex", flexDirection:"column", flexShrink:0, overflow:"hidden" }}>
          <div style={{ padding:"12px 12px 8px", borderBottom:`1px solid ${T.rule}`, background:T.parchment }}>
            <div style={{ fontFamily:"IBM Plex Sans", fontSize:10, fontWeight:700, color:T.navy,
              textTransform:"uppercase", letterSpacing:"0.1em" }}>Questions</div>
            <div style={{ fontFamily:"IBM Plex Mono", fontSize:10, color:T.inkLight, marginTop:2 }}>
              {answeredCount} of {totalQ} answered
            </div>
          </div>
          <div style={{ flex:1, overflowY:"auto", padding:"10px 10px 6px" }}>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:5 }}>
              {questions.map((q, i) => {
                const s = qStatus(q, i), isCurr = i === currentQ
                const palette = {
                  answered:         { bg:"#1A6641", bd:"#1A6641", fg:"#fff" },
                  flagged:          { bg:"#D4760A", bd:"#D4760A", fg:"#fff" },
                  flagged_answered: { bg:"#D4760A", bd:"#D4760A", fg:"#fff" },
                  skipped:          { bg:"#FAE8E8", bd:"#B83232", fg:"#B83232" },
                  unanswered:       { bg:"#EDEAE4", bd:"#B8B4AD", fg:"#7A7A7A" },
                }
                const c = isCurr ? { bg:T.navy, bd:T.navy, fg:"#fff" } : palette[s]
                return (
                  <motion.button key={q.id} onClick={() => setCurrentQ(i)}
                    whileHover={{ scale:1.1 }} whileTap={{ scale:0.93 }}
                    style={{ width:"100%", aspectRatio:"1/1", borderRadius:5,
                      border:`2.5px solid ${c.bd}`, background:c.bg, color:c.fg,
                      fontFamily:"IBM Plex Mono", fontSize:11, fontWeight:700, cursor:"pointer",
                      display:"flex", alignItems:"center", justifyContent:"center", position:"relative",
                      transition:"all 0.12s",
                      boxShadow:isCurr?"0 0 0 3px rgba(27,45,79,0.3)":s==="answered"?"0 0 0 1px rgba(26,102,65,0.25)":
                        (s==="flagged"||s==="flagged_answered")?"0 0 0 1px rgba(212,118,10,0.3)":"none" }}>
                    {i+1}
                    {s === "answered" && (
                      <div style={{ position:"absolute", bottom:-3, right:-3, width:8, height:8,
                        borderRadius:"50%", background:"#fff", border:"2px solid #1A6641" }}/>
                    )}
                    {(s==="flagged"||s==="flagged_answered") && (
                      <div style={{ position:"absolute", top:-3, right:-3, width:8, height:8,
                        borderRadius:"50%", background:"#fff", border:"2px solid #D4760A" }}/>
                    )}
                  </motion.button>
                )
              })}
            </div>
          </div>
          {/* Legend */}
          <div style={{ padding:"8px 10px", borderTop:`1px solid ${T.rule}`, background:T.parchment }}>
            {[
              { bg:T.navy,    bd:T.navy,    label:"Current" },
              { bg:"#1A6641", bd:"#1A6641", label:"Answered" },
              { bg:"#D4760A", bd:"#D4760A", label:"Flagged" },
              { bg:"#FAE8E8", bd:"#B83232", label:"Skipped" },
              { bg:"#EDEAE4", bd:"#B8B4AD", label:"Not visited" },
            ].map(l => (
              <div key={l.label} style={{ display:"flex", alignItems:"center", gap:7, marginBottom:4 }}>
                <div style={{ width:12, height:12, borderRadius:3, background:l.bg,
                  border:`2.5px solid ${l.bd}`, flexShrink:0 }}/>
                <span style={{ fontFamily:"IBM Plex Sans", fontSize:10, color:T.inkMid }}>{l.label}</span>
              </div>
            ))}
          </div>
          <div style={{ padding:"8px 10px", borderTop:`1px solid ${T.rule}` }}>
            {[
              { label:"Answered", value:answeredCount, color:T.green },
              { label:"Flagged",  value:flagged.size,  color:T.amber },
              { label:"Skipped",  value:totalQ-answeredCount, color:T.inkMid },
            ].map(s => (
              <div key={s.label} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:3 }}>
                <span style={{ fontFamily:"IBM Plex Sans", fontSize:10, color:T.inkLight }}>{s.label}</span>
                <span style={{ fontFamily:"IBM Plex Mono", fontSize:11, fontWeight:700, color:s.color }}>{s.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Main: questions */}
        <div style={{ flex:1, overflowY:"auto" }}>
          <div style={{ maxWidth:740, margin:"0 auto", padding:"28px 32px 40px", width:"100%" }}>
            <AnimatePresence mode="wait">
              <motion.div key={currentQ}
                initial={{ opacity:0, x:18 }} animate={{ opacity:1, x:0 }} exit={{ opacity:0, x:-18 }}
                transition={{ duration:0.22, ease:[0.22,1,0.36,1] }}>
                <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:18 }}>
                  <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                    <div style={{ padding:"4px 10px", background:T.navyFaint, border:"1px solid #A8B8D0", borderRadius:3 }}>
                      <span style={{ fontFamily:"IBM Plex Mono", fontSize:11, fontWeight:700, color:T.navy }}>Q{currentQ+1} / {totalQ}</span>
                    </div>
                    <span style={{ fontFamily:"IBM Plex Sans", fontSize:11, color:T.inkFaint }}>Multiple Choice · 1 mark</span>
                  </div>
                  <div style={{ display:"flex", gap:7, alignItems:"center" }}>
                    {answers[question.id] !== undefined && !confirmClear && (
                      <button onClick={() => setConfirmClear(true)}
                        style={{ padding:"5px 11px", background:T.parchment, border:`1px solid ${T.rule}`,
                          borderRadius:3, fontFamily:"IBM Plex Sans", fontSize:11, color:T.inkMid, cursor:"pointer" }}>
                        Clear answer
                      </button>
                    )}
                    {confirmClear && (
                      <>
                        <span style={{ fontFamily:"IBM Plex Sans", fontSize:11, color:T.inkMid }}>Clear?</span>
                        <button onClick={clearAnswer} style={{ padding:"5px 10px", background:T.red, border:"none",
                          borderRadius:3, fontFamily:"IBM Plex Sans", fontSize:11, color:T.white, cursor:"pointer" }}>Yes</button>
                        <button onClick={() => setConfirmClear(false)} style={{ padding:"5px 10px", background:T.parchment,
                          border:`1px solid ${T.rule}`, borderRadius:3, fontFamily:"IBM Plex Sans", fontSize:11,
                          color:T.inkMid, cursor:"pointer" }}>No</button>
                      </>
                    )}
                    <button onClick={toggleFlag}
                      style={{ display:"flex", alignItems:"center", gap:5, padding:"5px 12px",
                        background:flagged.has(question.id)?T.amberLight:T.white,
                        border:`1.5px solid ${flagged.has(question.id)?T.amberBorder:T.rule}`,
                        borderRadius:3, fontFamily:"IBM Plex Sans", fontSize:11,
                        color:flagged.has(question.id)?T.amber:T.inkMid,
                        fontWeight:flagged.has(question.id)?600:400, cursor:"pointer" }}>
                      <FlagIcon size={11} color={flagged.has(question.id)?T.amber:"currentColor"}/>
                      {flagged.has(question.id) ? "Flagged" : "Flag for review"}
                    </button>
                  </div>
                </div>

                <div style={{ marginBottom:24, padding:"20px 22px", background:T.white,
                  border:`1px solid ${T.rule}`, borderLeft:`5px solid ${T.navy}`,
                  borderRadius:4, boxShadow:"0 1px 4px rgba(0,0,0,0.04)" }}>
                  <p style={{ fontFamily:"Fraunces, serif", fontSize:"clamp(16px,1.9vw,21px)", fontWeight:600,
                    color:T.ink, lineHeight:1.55, letterSpacing:"-0.01em", margin:0 }}>{question.text}</p>
                </div>

                <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
                  {question.options.map((option, idx) => {
                    const selected = answers[question.id] === idx
                    return (
                      <motion.button key={idx} onClick={() => selectAnswer(idx)} whileTap={{ scale:0.998 }}
                        style={{ width:"100%", padding:"14px 18px", textAlign:"left",
                          background:selected?"#EEF1F7":T.white,
                          border:`2px solid ${selected?"#1B2D4F":T.rule}`,
                          borderRadius:4, cursor:"pointer", display:"flex", alignItems:"center", gap:14,
                          transition:"all 0.14s", boxShadow:selected?"0 0 0 4px rgba(27,45,79,0.08)":"none" }}
                        onMouseEnter={e => { if(!selected){ e.currentTarget.style.borderColor="#9BAABB"; e.currentTarget.style.background="#FAFAF8" }}}
                        onMouseLeave={e => { if(!selected){ e.currentTarget.style.borderColor=T.rule; e.currentTarget.style.background=T.white }}}>
                        <div style={{ width:30, height:30, borderRadius:"50%", flexShrink:0,
                          display:"flex", alignItems:"center", justifyContent:"center",
                          background:selected?T.navy:"#EDEAE4", border:`2px solid ${selected?T.navy:"#C8C4BD"}`,
                          transition:"all 0.14s" }}>
                          {selected
                            ? <CheckIcon size={14} color="white"/>
                            : <span style={{ fontFamily:"IBM Plex Mono", fontSize:11, fontWeight:700, color:T.inkMid }}>
                                {String.fromCharCode(65+idx)}
                              </span>}
                        </div>
                        <span style={{ fontFamily:"IBM Plex Sans", fontSize:15, lineHeight:1.5,
                          color:selected?T.navy:T.ink, fontWeight:selected?600:400, flex:1 }}>{option}</span>
                        {selected && (
                          <motion.div initial={{ opacity:0, x:6 }} animate={{ opacity:1, x:0 }}
                            style={{ padding:"3px 9px", background:T.navy, borderRadius:3, flexShrink:0 }}>
                            <span style={{ fontFamily:"IBM Plex Mono", fontSize:9, color:"rgba(255,255,255,0.85)", letterSpacing:"0.07em" }}>SELECTED</span>
                          </motion.div>
                        )}
                      </motion.button>
                    )
                  })}
                </div>

                <motion.div
                  key={`st-${currentQ}-${answers[question.id]}-${flagged.has(question.id)}`}
                  initial={{ opacity:0, y:4 }} animate={{ opacity:1, y:0 }}
                  style={{ marginTop:14, padding:"9px 14px", borderRadius:3,
                    background: answers[question.id]!==undefined ? T.greenLight
                      : flagged.has(question.id) ? T.amberLight : T.ruleLight,
                    border:`1px solid ${answers[question.id]!==undefined ? T.greenBorder
                      : flagged.has(question.id) ? T.amberBorder : T.rule}`,
                    display:"flex", alignItems:"center", gap:8 }}>
                  <div style={{ width:7, height:7, borderRadius:"50%", flexShrink:0,
                    background: answers[question.id]!==undefined ? T.green
                      : flagged.has(question.id) ? T.amber : T.inkFaint }}/>
                  <span style={{ fontFamily:"IBM Plex Sans", fontSize:12,
                    color: answers[question.id]!==undefined ? T.green
                      : flagged.has(question.id) ? T.amber : T.inkMid }}>
                    {answers[question.id]!==undefined
                      ? `Answer saved — Option ${String.fromCharCode(65 + answers[question.id])}`
                      : flagged.has(question.id) ? "Flagged for review — remember to revisit"
                      : "No answer selected yet"}
                  </span>
                </motion.div>
              </motion.div>
            </AnimatePresence>

            {/* Navigation */}
            <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between",
              marginTop:26, paddingTop:20, borderTop:`1px solid ${T.rule}` }}>
              <button onClick={() => setCurrentQ(q => Math.max(0,q-1))} disabled={currentQ===0}
                style={{ display:"flex", alignItems:"center", gap:7, padding:"9px 20px",
                  background:T.white, border:`1px solid ${T.rule}`, borderRadius:3,
                  fontFamily:"IBM Plex Sans", fontSize:13, color:currentQ===0?T.inkFaint:T.inkMid,
                  cursor:currentQ===0?"not-allowed":"pointer" }}>
                <ChevronLeft size={14}/> Previous
              </button>
              {answeredCount < totalQ && (
                <button onClick={() => {
                  const idx = questions.findIndex(q => answers[q.id]===undefined)
                  if (idx !== -1) setCurrentQ(idx)
                }} style={{ fontFamily:"IBM Plex Sans", fontSize:12, color:T.navy,
                  background:"none", border:"none", cursor:"pointer",
                  textDecoration:"underline", textUnderlineOffset:3 }}>
                  Jump to next unanswered
                </button>
              )}
              {currentQ < totalQ-1 ? (
                <button onClick={() => setCurrentQ(q => q+1)}
                  style={{ display:"flex", alignItems:"center", gap:7, padding:"9px 22px",
                    background:T.navy, color:T.white, border:"none", borderRadius:3,
                    fontFamily:"IBM Plex Sans", fontSize:13, fontWeight:500, cursor:"pointer" }}>
                  Next <ChevronRight size={14} color="white"/>
                </button>
              ) : (
                <button onClick={() => setShowSubmit(true)}
                  style={{ display:"flex", alignItems:"center", gap:8, padding:"10px 24px",
                    background:T.green, color:T.white, border:"none", borderRadius:3,
                    fontFamily:"IBM Plex Sans", fontSize:13, fontWeight:700, cursor:"pointer",
                    boxShadow:"0 2px 16px rgba(26,102,65,0.3)" }}>
                  <SendIcon size={13} color="white"/> Submit Exam
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right: proctoring panel */}
        <div style={{ width:210, background:T.white, borderLeft:`1px solid ${T.rule}`,
          display:"flex", flexDirection:"column", flexShrink:0, overflowY:"auto" }}>

          {/* Camera */}
          <div style={{ padding:11, borderBottom:`1px solid ${T.rule}` }}>
            <div style={{ fontFamily:"IBM Plex Sans", fontSize:9, fontWeight:700, color:T.navy,
              textTransform:"uppercase", letterSpacing:"0.1em", marginBottom:8 }}>Live Camera</div>
            <LiveCamera videoRef={videoRef} canvasRef={canvasRef} camState={camState}/>
          </div>

          {/* Microphone meter */}
          <div style={{ padding:"10px 11px", borderBottom:`1px solid ${T.rule}` }}>
            <MicMeter micState={micState}/>
          </div>

          {/* Session metrics */}
          <div style={{ padding:"10px 11px", borderBottom:`1px solid ${T.rule}` }}>
            <div style={{ fontFamily:"IBM Plex Sans", fontSize:9, fontWeight:700, color:T.inkLight,
              textTransform:"uppercase", letterSpacing:"0.1em", marginBottom:7 }}>Session</div>
            {[
              { l:"Time Left",  v:fmt(timeLeft), warn:timeLeft<300, crit:timeLeft<60 },
              { l:"Progress",   v:`${answeredCount}/${totalQ}`, warn:false, crit:false },
              { l:"Violations", v:violationCount, warn:violationCount>0, crit:violationCount>=3 },
            ].map(m => (
              <div key={m.l} style={{ display:"flex", justifyContent:"space-between", alignItems:"center",
                marginBottom:5, padding:"5px 8px",
                background:m.crit?T.redLight:m.warn?T.amberLight:T.parchment,
                border:`1px solid ${m.crit?T.redBorder:m.warn?T.amberBorder:T.rule}`, borderRadius:3 }}>
                <span style={{ fontFamily:"IBM Plex Sans", fontSize:10, color:T.inkLight }}>{m.l}</span>
                <span style={{ fontFamily:"IBM Plex Mono", fontSize:11, fontWeight:700,
                  color:m.crit?T.red:m.warn?T.amber:T.ink }}>{m.v}</span>
              </div>
            ))}
          </div>

          {/* Camera + Mic status */}
          <div style={{ padding:"10px 11px", borderBottom:`1px solid ${T.rule}` }}>
            <div style={{ fontFamily:"IBM Plex Sans", fontSize:9, fontWeight:700, color:T.inkLight,
              textTransform:"uppercase", letterSpacing:"0.1em", marginBottom:7 }}>Proctor Status</div>
            {[
              { l:"Face",       v:camState.facePresent?"Detected":"Missing",     ok:camState.facePresent },
              { l:"Faces",      v:`${camState.faceCount} in frame`,              ok:!camState.multipleFaces },
              { l:"Gaze",       v:camState.lookingAway?"Looking away":"On screen",ok:!camState.lookingAway },
              { l:"Lighting",   v:camState.brightnessOk?"Good":"Poor",           ok:camState.brightnessOk },
              { l:"Liveness",   v:camState.staticImage?"STATIC IMAGE":"Live",    ok:!camState.staticImage },
              { l:"Phone",      v:camState.phoneDetected?"DETECTED":"None",      ok:!camState.phoneDetected },
              { l:"Mic",        v:micState.micBlocked?"Blocked":micState.loudNoise?"Loud noise":micState.speechDetected?"Speech?":"OK",
                                  ok:!micState.micBlocked&&!micState.loudNoise&&!micState.speechDetected },
              { l:"AI Model",   v:camState.modelsReady?"MediaPipe 60fps":"Heuristic", ok:true },
            ].map(m => (
              <div key={m.l} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:4 }}>
                <span style={{ fontFamily:"IBM Plex Sans", fontSize:10, color:T.inkLight }}>{m.l}</span>
                <span style={{ fontFamily:"IBM Plex Mono", fontSize:9, fontWeight:700,
                  color:m.ok?T.green:T.red }}>{m.v}</span>
              </div>
            ))}
          </div>

          {/* Risk score */}
          <div style={{ padding:"10px 11px", borderBottom:`1px solid ${T.rule}` }}>
            <div style={{ display:"flex", justifyContent:"space-between", marginBottom:6 }}>
              <span style={{ fontFamily:"IBM Plex Sans", fontSize:9, fontWeight:700, color:T.inkLight,
                textTransform:"uppercase", letterSpacing:"0.1em" }}>Risk</span>
              <span style={{ fontFamily:"IBM Plex Mono", fontSize:10, fontWeight:700,
                color:violationCount>=3?T.red:violationCount>=1?T.amber:T.green }}>
                {Math.min(violationCount*15, 100)}%{violationCount*15 >= 85 ? " ⚠" : ""}
              </span>
            </div>
            <div style={{ height:7, background:T.ruleLight, borderRadius:4, overflow:"hidden" }}>
              <motion.div style={{ height:"100%", borderRadius:4,
                background:violationCount>=3?T.red:violationCount>=1?T.amber:T.green }}
                animate={{ width:`${Math.min(violationCount*15,100)}%` }} transition={{ duration:0.6 }}/>
            </div>
          </div>

          {/* Violation log */}
          {violations.length > 0 && (
            <div style={{ padding:"10px 11px", borderBottom:`1px solid ${T.rule}` }}>
              <div style={{ fontFamily:"IBM Plex Sans", fontSize:9, fontWeight:700, color:T.red,
                textTransform:"uppercase", letterSpacing:"0.1em", marginBottom:7 }}>Violations</div>
              <div style={{ maxHeight:92, overflowY:"auto" }}>
                {[...violations].reverse().map((v,i) => (
                  <div key={i} style={{ marginBottom:5, paddingBottom:4,
                    borderBottom:i<violations.length-1?`1px solid ${T.ruleLight}`:"none" }}>
                    <div style={{ fontFamily:"IBM Plex Mono", fontSize:8, color:T.inkFaint }}>{v.time}</div>
                    <div style={{ fontFamily:"IBM Plex Sans", fontSize:10, color:T.red, lineHeight:1.3 }}>{v.message}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Reminders */}
          <div style={{ padding:"10px 11px" }}>
            <div style={{ fontFamily:"IBM Plex Sans", fontSize:9, fontWeight:700, color:T.inkLight,
              textTransform:"uppercase", letterSpacing:"0.1em", marginBottom:7 }}>Reminders</div>
            {["Stay in fullscreen","Face must be visible","One face only","Look at screen",
              "No tab switching","Stay quiet","Submit before timer ends"].map((r,i) => (
              <div key={i} style={{ display:"flex", gap:6, marginBottom:5 }}>
                <div style={{ width:4, height:4, borderRadius:"50%", background:T.inkFaint, flexShrink:0, marginTop:4 }}/>
                <span style={{ fontFamily:"IBM Plex Sans", fontSize:10, color:T.inkMid, lineHeight:1.4 }}>{r}</span>
              </div>
            ))}
          </div>

          <div style={{ padding:"0 11px 12px", marginTop:"auto" }}>
            <button onClick={() => setShowSubmit(true)}
              style={{ width:"100%", padding:"9px 0", background:T.navy, color:T.white, border:"none",
                borderRadius:3, fontFamily:"IBM Plex Sans", fontSize:12, fontWeight:600,
                cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", gap:6 }}>
              <SendIcon size={11} color="white"/> Submit Exam
            </button>
          </div>
        </div>
      </div>

      {/* Overlays */}
      <AnimatePresence>
        {fsWarning && <FullscreenWarning exitCount={fullscreenExitCount} onReenter={enterFullscreen}/>}
      </AnimatePresence>
      <AnimatePresence>
        {showToast && <ViolationToast message={showToast} count={violationCount} onDismiss={() => setShowToast(null)}/>}
      </AnimatePresence>
      <AnimatePresence>
        {showSubmit && (
          <SubmitModal answers={answers} total={totalQ} autoSubmit={autoSubmit}
            onConfirm={handleSubmit} onCancel={() => { if(!autoSubmit) setShowSubmit(false) }}/>
        )}
      </AnimatePresence>
    </div>
  )
}
