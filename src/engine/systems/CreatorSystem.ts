export type VideoAspectPreset = 'free' | '9:16' | '16:9' | '1:1'

export interface CameraKeyframe {
  id: string
  label: string
  position: [number, number, number]
  target: [number, number, number]
  /** Transition duration (seconds) to reach this keyframe from the previous one */
  duration: number
}

export interface CameraPoseSample {
  position: [number, number, number]
  target: [number, number, number]
  done: boolean
  activeIndex: number
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

/**
 * Steps smoothly through a list of camera keyframes using cubic ease-in-out.
 * Keeps camera playback math decoupled from WorldRuntime.
 */
export class CameraTimelineRunner {
  private index = 0
  private segmentElapsed = 0

  private readonly keyframes: CameraKeyframe[]

  constructor(keyframes: CameraKeyframe[]) {
    this.keyframes = keyframes
  }

  step(dt: number): CameraPoseSample {
    const count = this.keyframes.length
    if (count === 0) {
      return { position: [0, 5, 10], target: [0, 1, 0], done: true, activeIndex: 0 }
    }
    if (count === 1) {
      const k = this.keyframes[0]!
      return { position: [...k.position], target: [...k.target], done: true, activeIndex: 0 }
    }

    const from = this.keyframes[this.index]!
    const to = this.keyframes[this.index + 1]!
    const duration = Math.max(0.2, to.duration || 2.5)
    this.segmentElapsed += dt
    const rawT = Math.min(1, this.segmentElapsed / duration)
    const t = easeInOutCubic(rawT)

    const sample: CameraPoseSample = {
      position: [
        lerp(from.position[0], to.position[0], t),
        lerp(from.position[1], to.position[1], t),
        lerp(from.position[2], to.position[2], t),
      ],
      target: [
        lerp(from.target[0], to.target[0], t),
        lerp(from.target[1], to.target[1], t),
        lerp(from.target[2], to.target[2], t),
      ],
      done: false,
      activeIndex: this.index + 1,
    }

    if (rawT >= 1) {
      this.index += 1
      this.segmentElapsed = 0
      if (this.index >= count - 1) {
        sample.done = true
      }
    }
    return sample
  }
}

/**
 * Lightweight WebM canvas recorder using native `captureStream` + `MediaRecorder`.
 * Zero external dependencies.
 */
export class CanvasVideoRecorder {
  private recorder: MediaRecorder | null = null
  private chunks: Blob[] = []
  private stream: MediaStream | null = null
  private startedAt = 0

  static isSupported(): boolean {
    return (
      typeof window !== 'undefined' &&
      typeof MediaRecorder !== 'undefined' &&
      typeof HTMLCanvasElement !== 'undefined' &&
      'captureStream' in HTMLCanvasElement.prototype
    )
  }

  get isRecording(): boolean {
    return this.recorder !== null && this.recorder.state === 'recording'
  }

  get elapsedSeconds(): number {
    if (!this.isRecording) return 0
    return Math.max(0, Math.floor((performance.now() - this.startedAt) / 1000))
  }

  start(canvas: HTMLCanvasElement, fps = 30): boolean {
    if (!CanvasVideoRecorder.isSupported() || this.isRecording) return false
    const candidates = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
    const mimeType = candidates.find((m) => MediaRecorder.isTypeSupported(m))
    try {
      this.stream = canvas.captureStream(fps)
      this.chunks = []
      this.recorder = new MediaRecorder(this.stream, mimeType ? { mimeType, videoBitsPerSecond: 4_500_000 } : undefined)
      this.recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) this.chunks.push(ev.data)
      }
      this.recorder.start(250)
      this.startedAt = performance.now()
      return true
    } catch {
      this.cleanup()
      return false
    }
  }

  stop(): Promise<Blob | null> {
    const rec = this.recorder
    if (!rec || rec.state === 'inactive') {
      this.cleanup()
      return Promise.resolve(null)
    }
    return new Promise((resolve) => {
      rec.onstop = () => {
        const mime = rec.mimeType || 'video/webm'
        const blob = this.chunks.length ? new Blob(this.chunks, { type: mime }) : null
        this.cleanup()
        resolve(blob)
      }
      rec.stop()
    })
  }

  private cleanup(): void {
    this.stream?.getTracks().forEach((t) => t.stop())
    this.stream = null
    this.recorder = null
    this.chunks = []
    this.startedAt = 0
  }
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
