export type MusicMood = 'farm' | 'night' | 'indoor' | 'city' | 'forest'

interface MoodPattern {
  stepMs: number
  melody: number[]
  chords: Array<[number, number, number] | null>
  bass: number[]
  leadCutoff: number
  leadVol: number
  padVol: number
  bassVol: number
}

/**
 * High-quality procedural Web Audio engine (0 KB external assets, 100% offline):
 * - Master DynamicsCompressor + gentle warmth EQ to stay smooth on Android speakers
 * - Subtle echo/ambience bus so melodies feel acoustic & cozy instead of dry beeps
 * - 5 adaptive 32-step BGM moods with plucked lead, warm chord pads & bass
 * - Formant/vibrato-shaped animal voices, rain/breeze ambience & crisp interaction SFX
 */
export class WorldAudioSystem {
  private ctx: AudioContext | null = null
  private masterGain: GainNode | null = null
  private musicBus: GainNode | null = null
  private sfxBus: GainNode | null = null
  private echoSend: GainNode | null = null
  private enabled = false
  private musicEnabled = true
  private isNight = false
  private isIndoor = false
  private isRaining = false
  private zoneId = 'farmstead'
  private ambientGain: GainNode | null = null
  private rainGain: GainNode | null = null
  private noiseBuffer: AudioBuffer | null = null
  private cricketTimer: number | null = null
  private bgmTimer: number | null = null
  private bgmStep = 0
  private currentMood: MusicMood = 'farm'

  isEnabled(): boolean {
    return this.enabled
  }

  isMusicEnabled(): boolean {
    return this.musicEnabled
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AudioCtx) return null
      this.ctx = new AudioCtx()
      this.setupAudioGraph(this.ctx)
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume()
    }
    return this.ctx
  }

  private setupAudioGraph(ctx: AudioContext): void {
    const compressor = ctx.createDynamicsCompressor()
    compressor.threshold.value = -16
    compressor.knee.value = 18
    compressor.ratio.value = 4
    compressor.attack.value = 0.01
    compressor.release.value = 0.18

    const master = ctx.createGain()
    master.gain.value = 0.85
    compressor.connect(master)
    master.connect(ctx.destination)
    this.masterGain = master

    // Music bus with gentle high-cut warmth
    const musicLp = ctx.createBiquadFilter()
    musicLp.type = 'lowpass'
    musicLp.frequency.value = 2800
    musicLp.Q.value = 0.4
    const musicBus = ctx.createGain()
    musicBus.gain.value = 0.9
    musicBus.connect(musicLp)
    musicLp.connect(compressor)
    this.musicBus = musicBus

    // Crisp SFX bus
    const sfxBus = ctx.createGain()
    sfxBus.gain.value = 1.0
    sfxBus.connect(compressor)
    this.sfxBus = sfxBus

    // Lightweight pseudo-reverb using a filtered feedback delay line
    const delay = ctx.createDelay(0.6)
    delay.delayTime.value = 0.27
    const fbLp = ctx.createBiquadFilter()
    fbLp.type = 'lowpass'
    fbLp.frequency.value = 1400
    const fbGain = ctx.createGain()
    fbGain.gain.value = 0.28
    const wet = ctx.createGain()
    wet.gain.value = 0.22
    const send = ctx.createGain()
    send.gain.value = 1
    send.connect(delay)
    delay.connect(fbLp)
    fbLp.connect(fbGain)
    fbGain.connect(delay)
    fbLp.connect(wet)
    wet.connect(compressor)
    this.echoSend = send
  }

  private ensureNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer) return this.noiseBuffer
    const bufferSize = ctx.sampleRate * 2
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    let lastOut = 0
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1
      data[i] = (lastOut + 0.03 * white) / 1.03
      lastOut = data[i]!
      data[i]! *= 2.1
    }
    this.noiseBuffer = buffer
    return buffer
  }

  toggle(): boolean {
    this.enabled = !this.enabled
    if (this.enabled) {
      this.startAmbience()
      this.restartBgm()
    } else {
      this.stopAmbience()
      this.stopBgm()
    }
    return this.enabled
  }

  toggleMusic(): boolean {
    this.musicEnabled = !this.musicEnabled
    if (this.enabled && this.musicEnabled) {
      this.restartBgm()
    } else {
      this.stopBgm()
    }
    return this.musicEnabled
  }

  private computeMood(): MusicMood {
    if (this.isIndoor) return 'indoor'
    if (this.isNight) return 'night'
    if (this.zoneId === 'forest') return 'forest'
    if (this.zoneId === 'city') return 'city'
    return 'farm'
  }

  setEnvironment(isNight: boolean, isIndoor: boolean, zoneId?: string, isRaining?: boolean): void {
    this.isNight = isNight
    this.isIndoor = isIndoor
    if (zoneId !== undefined) this.zoneId = zoneId
    if (isRaining !== undefined) this.isRaining = isRaining

    if (this.ambientGain && this.ctx) {
      const target = this.enabled ? (isIndoor ? 0.01 : isNight ? 0.022 : 0.034) : 0.0001
      this.ambientGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.35)
    }
    if (this.rainGain && this.ctx) {
      const rainTarget = this.enabled && this.isRaining && !isNight && !isIndoor ? 0.075 : 0.0001
      this.rainGain.gain.setTargetAtTime(rainTarget, this.ctx.currentTime, 0.5)
    }
    const nextMood = this.computeMood()
    if (nextMood !== this.currentMood) {
      this.currentMood = nextMood
      if (this.enabled && this.musicEnabled) {
        this.restartBgm()
      }
    }
  }

  private startAmbience(): void {
    const ctx = this.ensureContext()
    if (!ctx || !this.masterGain) return
    const noise = this.ensureNoiseBuffer(ctx)

    if (!this.ambientGain) {
      const source = ctx.createBufferSource()
      source.buffer = noise
      source.loop = true
      const filter = ctx.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.value = 390
      const gain = ctx.createGain()
      gain.gain.value = 0.0001
      source.connect(filter)
      filter.connect(gain)
      gain.connect(this.masterGain)
      source.start()
      this.ambientGain = gain
    }

    if (!this.rainGain) {
      const rainSrc = ctx.createBufferSource()
      rainSrc.buffer = noise
      rainSrc.loop = true
      const bp = ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.value = 1650
      bp.Q.value = 0.55
      const rGain = ctx.createGain()
      rGain.gain.value = 0.0001
      rainSrc.connect(bp)
      bp.connect(rGain)
      rGain.connect(this.masterGain)
      rainSrc.start()
      this.rainGain = rGain
    }

    this.setEnvironment(this.isNight, this.isIndoor, this.zoneId, this.isRaining)
    if (this.cricketTimer === null) {
      this.cricketTimer = window.setInterval(() => {
        if (!this.enabled || this.isIndoor) return
        if (this.isNight) {
          this.playCricketChirp()
          return
        }
        if (this.isRaining) return
        if (Math.random() < 0.42) {
          this.playBirdChirp()
        } else if (this.zoneId === 'farmstead' && Math.random() < 0.45) {
          const farmVoices = ['rooster', 'cow', 'sheep', 'duck', 'chicken']
          const pick = farmVoices[Math.floor(Math.random() * farmVoices.length)]!
          this.playPetSound(pick, 0.28)
        } else if (this.zoneId === 'forest' && Math.random() < 0.35) {
          this.playOwlHoot()
        }
      }, 3400)
    }
  }

  private stopAmbience(): void {
    if (this.ambientGain && this.ctx) {
      this.ambientGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.15)
    }
    if (this.rainGain && this.ctx) {
      this.rainGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.15)
    }
    if (this.cricketTimer !== null) {
      window.clearInterval(this.cricketTimer)
      this.cricketTimer = null
    }
  }

  private stopBgm(): void {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer)
      this.bgmTimer = null
    }
  }

  /** Plucked acoustic-style note (filtered triangle + gentle harmonic + echo send). */
  private playPluck(freq: number, duration: number, volume: number, cutoff = 1800, sendEcho = true): void {
    if (!this.enabled) return
    const ctx = this.ensureContext()
    if (!ctx || !this.musicBus) return
    const now = ctx.currentTime

    const osc = ctx.createOscillator()
    const osc2 = ctx.createOscillator()
    osc.type = 'triangle'
    osc2.type = 'sine'
    osc.frequency.setValueAtTime(freq, now)
    osc2.frequency.setValueAtTime(freq * 2, now)

    const mix2 = ctx.createGain()
    mix2.gain.value = 0.22

    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(cutoff * 1.45, now)
    filter.frequency.exponentialRampToValueAtTime(Math.max(300, cutoff * 0.42), now + duration)
    filter.Q.value = 0.9

    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(volume, now + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)

    osc.connect(filter)
    osc2.connect(mix2)
    mix2.connect(filter)
    filter.connect(gain)
    gain.connect(this.musicBus)
    if (sendEcho && this.echoSend) gain.connect(this.echoSend)

    osc.start(now)
    osc2.start(now)
    osc.stop(now + duration + 0.04)
    osc2.stop(now + duration + 0.04)
  }

  /** Soft sustained chord pad to give melodies real harmonic warmth. */
  private playPadChord(freqs: [number, number, number], duration: number, volume: number): void {
    if (!this.enabled) return
    const ctx = this.ensureContext()
    if (!ctx || !this.musicBus) return
    const now = ctx.currentTime
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 920
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(volume, now + 0.28)
    gain.gain.setValueAtTime(volume * 0.85, now + Math.max(0.32, duration - 0.35))
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
    lp.connect(gain)
    gain.connect(this.musicBus)

    for (let i = 0; i < freqs.length; i++) {
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freqs[i]!, now)
      osc.detune.value = (i - 1) * 5
      osc.connect(lp)
      osc.start(now)
      osc.stop(now + duration + 0.05)
    }
  }

  private restartBgm(): void {
    this.stopBgm()
    if (!this.enabled || !this.musicEnabled) return
    const mood = this.computeMood()
    this.currentMood = mood
    this.bgmStep = 0

    // C=262 D=294 E=330 F=349 G=392 A=440 B=494 C5=523 D5=587 E5=659 F5=698 G5=784 A5=880
    const patterns: Record<MusicMood, MoodPattern> = {
      farm: {
        stepMs: 360,
        leadCutoff: 2100,
        leadVol: 0.04,
        padVol: 0.015,
        bassVol: 0.036,
        melody: [
          523, 0, 659, 587, 523, 0, 392, 440, 523, 0, 784, 659, 587, 0, 440, 0,
          523, 0, 587, 659, 784, 0, 659, 587, 523, 0, 440, 392, 440, 523, 523, 0,
        ],
        chords: [
          [262, 330, 392], null, null, null, null, null, null, null,
          [220, 262, 330], null, null, null, null, null, null, null,
          [175, 220, 262], null, null, null, null, null, null, null,
          [196, 247, 294], null, null, null, null, null, null, null,
        ],
        bass: [
          131, 0, 0, 0, 196, 0, 0, 0, 110, 0, 0, 0, 165, 0, 0, 0,
          175, 0, 0, 0, 131, 0, 0, 0, 196, 0, 0, 0, 147, 0, 196, 0,
        ],
      },
      night: {
        stepMs: 620,
        leadCutoff: 1350,
        leadVol: 0.03,
        padVol: 0.017,
        bassVol: 0.026,
        melody: [
          440, 0, 523, 0, 392, 0, 330, 0, 392, 0, 440, 0, 330, 0, 262, 0,
          294, 0, 349, 0, 440, 0, 392, 0, 330, 0, 294, 0, 262, 0, 0, 0,
        ],
        chords: [
          [220, 262, 330], null, null, null, null, null, null, null,
          [196, 247, 294], null, null, null, null, null, null, null,
          [175, 220, 262], null, null, null, null, null, null, null,
          [165, 196, 247], null, null, null, null, null, null, null,
        ],
        bass: [
          110, 0, 0, 0, 0, 0, 0, 0, 98, 0, 0, 0, 0, 0, 0, 0,
          87, 0, 0, 0, 0, 0, 0, 0, 110, 0, 0, 0, 0, 0, 0, 0,
        ],
      },
      indoor: {
        stepMs: 490,
        leadCutoff: 1650,
        leadVol: 0.032,
        padVol: 0.016,
        bassVol: 0.03,
        melody: [
          349, 0, 440, 523, 440, 0, 392, 0, 349, 0, 523, 587, 523, 0, 440, 0,
          392, 0, 440, 523, 659, 0, 523, 440, 392, 0, 349, 0, 330, 0, 349, 0,
        ],
        chords: [
          [175, 220, 262], null, null, null, null, null, null, null,
          [262, 330, 392], null, null, null, null, null, null, null,
          [196, 247, 294], null, null, null, null, null, null, null,
          [220, 262, 330], null, null, null, null, null, null, null,
        ],
        bass: [
          175, 0, 0, 0, 131, 0, 0, 0, 131, 0, 0, 0, 196, 0, 0, 0,
          196, 0, 0, 0, 147, 0, 0, 0, 110, 0, 0, 0, 131, 0, 0, 0,
        ],
      },
      city: {
        stepMs: 310,
        leadCutoff: 2400,
        leadVol: 0.033,
        padVol: 0.013,
        bassVol: 0.034,
        melody: [
          587, 659, 0, 784, 659, 0, 523, 587, 659, 0, 880, 784, 659, 0, 587, 0,
          523, 587, 0, 659, 784, 0, 659, 523, 587, 0, 440, 523, 587, 0, 0, 0,
        ],
        chords: [
          [294, 349, 440], null, null, null, null, null, null, null,
          [196, 247, 294], null, null, null, null, null, null, null,
          [262, 330, 392], null, null, null, null, null, null, null,
          [220, 262, 330], null, null, null, null, null, null, null,
        ],
        bass: [
          147, 0, 147, 0, 220, 0, 196, 0, 196, 0, 196, 0, 147, 0, 196, 0,
          131, 0, 131, 0, 196, 0, 131, 0, 110, 0, 165, 0, 147, 0, 196, 0,
        ],
      },
      forest: {
        stepMs: 520,
        leadCutoff: 1550,
        leadVol: 0.03,
        padVol: 0.015,
        bassVol: 0.03,
        melody: [
          294, 0, 349, 0, 330, 0, 262, 0, 294, 0, 392, 0, 349, 0, 294, 0,
          330, 0, 440, 0, 392, 0, 330, 0, 294, 0, 262, 0, 294, 0, 0, 0,
        ],
        chords: [
          [147, 175, 220], null, null, null, null, null, null, null,
          [131, 165, 196], null, null, null, null, null, null, null,
          [175, 220, 262], null, null, null, null, null, null, null,
          [147, 175, 220], null, null, null, null, null, null, null,
        ],
        bass: [
          147, 0, 0, 0, 110, 0, 0, 0, 131, 0, 0, 0, 98, 0, 0, 0,
          175, 0, 0, 0, 131, 0, 0, 0, 110, 0, 0, 0, 147, 0, 0, 0,
        ],
      },
    }

    const cfg = patterns[mood]
    this.bgmTimer = window.setInterval(() => {
      if (!this.enabled || !this.musicEnabled) return
      const i = this.bgmStep % cfg.melody.length
      this.bgmStep++
      const mFreq = cfg.melody[i]!
      const bFreq = cfg.bass[i]!
      const chord = cfg.chords[i]
      if (chord) this.playPadChord(chord, (cfg.stepMs / 1000) * 8.2, cfg.padVol)
      if (mFreq > 0) this.playPluck(mFreq, (cfg.stepMs / 1000) * 1.45, cfg.leadVol, cfg.leadCutoff, true)
      if (bFreq > 0) this.playTone(bFreq, bFreq, (cfg.stepMs / 1000) * 2.1, cfg.bassVol, 'sine', 0, false)
    }, cfg.stepMs)
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    volume: number,
    type: OscillatorType = 'sine',
    delay = 0,
    toSfx = true,
  ): void {
    if (!this.enabled) return
    const ctx = this.ensureContext()
    if (!ctx) return
    const target = toSfx ? this.sfxBus : this.musicBus
    if (!target) return
    const now = ctx.currentTime + delay
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freqStart, now)
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration)
    }
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.02, duration * 0.25))
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
    osc.connect(gain)
    gain.connect(target)
    osc.start(now)
    osc.stop(now + duration + 0.03)
  }

  /** Expressive vocal-style tone with optional bandpass formant & vibrato LFO. */
  private playVoice(opts: {
    type: OscillatorType
    f0: number
    f1: number
    f2?: number
    dur: number
    vol: number
    filterFreq: number
    filterQ?: number
    filterEnd?: number
    vibHz?: number
    vibDepth?: number
    delay?: number
  }): void {
    if (!this.enabled) return
    const ctx = this.ensureContext()
    if (!ctx || !this.sfxBus) return
    const now = ctx.currentTime + (opts.delay ?? 0)
    const osc = ctx.createOscillator()
    osc.type = opts.type
    osc.frequency.setValueAtTime(opts.f0, now)
    if (opts.f2 !== undefined) {
      osc.frequency.linearRampToValueAtTime(opts.f1, now + opts.dur * 0.42)
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, opts.f2), now + opts.dur)
    } else {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, opts.f1), now + opts.dur)
    }

    if (opts.vibHz && opts.vibDepth) {
      const lfo = ctx.createOscillator()
      const lfoGain = ctx.createGain()
      lfo.frequency.value = opts.vibHz
      lfoGain.gain.value = opts.vibDepth
      lfo.connect(lfoGain)
      lfoGain.connect(osc.frequency)
      lfo.start(now)
      lfo.stop(now + opts.dur + 0.04)
    }

    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(opts.filterFreq, now)
    if (opts.filterEnd !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(120, opts.filterEnd), now + opts.dur)
    }
    filter.Q.value = opts.filterQ ?? 2.2

    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(opts.vol, now + Math.min(0.04, opts.dur * 0.22))
    gain.gain.setValueAtTime(opts.vol * 0.9, now + opts.dur * 0.65)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + opts.dur)

    osc.connect(filter)
    filter.connect(gain)
    gain.connect(this.sfxBus)
    if (this.echoSend) {
      const s = ctx.createGain()
      s.gain.value = 0.28
      gain.connect(s)
      s.connect(this.echoSend)
    }
    osc.start(now)
    osc.stop(now + opts.dur + 0.04)
  }

  private playNoiseBurst(duration: number, volume: number, freq = 1800, delay = 0, q = 1.2): void {
    if (!this.enabled) return
    const ctx = this.ensureContext()
    if (!ctx || !this.sfxBus) return
    const now = ctx.currentTime + delay
    const src = ctx.createBufferSource()
    src.buffer = this.ensureNoiseBuffer(ctx)
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = freq
    filter.Q.value = q
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(volume, now + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
    src.connect(filter)
    filter.connect(gain)
    gain.connect(this.sfxBus)
    src.start(now)
    src.stop(now + duration + 0.03)
  }

  private playBirdChirp(): void {
    const base = 1800 + Math.random() * 620
    this.playTone(base, base * 1.32, 0.09, 0.024, 'sine', 0)
    this.playTone(base * 1.2, base * 0.92, 0.11, 0.02, 'sine', 0.12)
    if (Math.random() < 0.5) this.playTone(base * 1.05, base * 1.4, 0.08, 0.018, 'sine', 0.27)
  }

  private playOwlHoot(): void {
    this.playVoice({ type: 'sine', f0: 410, f1: 375, dur: 0.34, vol: 0.035, filterFreq: 420, filterQ: 1.5, delay: 0 })
    this.playVoice({ type: 'sine', f0: 385, f1: 330, dur: 0.48, vol: 0.03, filterFreq: 380, filterQ: 1.5, delay: 0.45 })
  }

  private playCricketChirp(): void {
    this.playTone(4120, 4240, 0.04, 0.012, 'sine', 0)
    this.playTone(4120, 4240, 0.04, 0.012, 'sine', 0.065)
    this.playTone(4120, 4240, 0.04, 0.01, 'sine', 0.13)
  }

  playUiClick(): void {
    this.playTone(620, 500, 0.045, 0.028, 'triangle')
  }

  playDialoguePop(): void {
    this.playTone(460, 660, 0.09, 0.048, 'triangle')
  }

  playDoorSound(): void {
    this.playNoiseBurst(0.08, 0.06, 620, 0, 1.4)
    this.playTone(170, 92, 0.15, 0.065, 'triangle', 0)
    this.playTone(255, 200, 0.09, 0.032, 'sine', 0.11)
  }

  playEmoteChime(): void {
    this.playPluck(523, 0.26, 0.055, 2400, true)
    window.setTimeout(() => this.playPluck(659, 0.3, 0.05, 2600, true), 75)
  }

  playHighFive(): void {
    this.playNoiseBurst(0.06, 0.18, 2100, 0, 0.9)
    this.playNoiseBurst(0.04, 0.09, 4200, 0.008, 1.2)
    this.playPluck(784, 0.22, 0.045, 2800, true)
  }

  playHug(): void {
    this.playPadChord([262, 330, 392], 0.72, 0.045)
    this.playPluck(523, 0.45, 0.035, 1600, true)
  }

  playGift(): void {
    this.playPluck(523, 0.2, 0.05, 2500, true)
    window.setTimeout(() => this.playPluck(659, 0.22, 0.05, 2600, true), 75)
    window.setTimeout(() => this.playPluck(784, 0.3, 0.055, 2800, true), 150)
    window.setTimeout(() => this.playPluck(1046, 0.42, 0.05, 3000, true), 230)
  }

  playPoseShutter(): void {
    this.playNoiseBurst(0.035, 0.16, 3600, 0, 1.1)
    this.playNoiseBurst(0.05, 0.08, 1400, 0.03, 1.3)
    this.playTone(980, 460, 0.05, 0.035, 'triangle', 0.025)
  }

  playSitSound(): void {
    this.playNoiseBurst(0.09, 0.07, 520, 0, 1.1)
    this.playTone(175, 105, 0.12, 0.05, 'triangle', 0)
  }

  playHarvest(item: string): void {
    if (item === 'milk') {
      this.playNoiseBurst(0.07, 0.07, 1100, 0, 1.8)
      this.playTone(300, 560, 0.09, 0.042, 'sine', 0)
      this.playNoiseBurst(0.07, 0.06, 1250, 0.11, 1.8)
      this.playTone(360, 640, 0.1, 0.04, 'sine', 0.11)
    } else if (item === 'wool') {
      this.playNoiseBurst(0.055, 0.13, 3800, 0, 1.6)
      this.playNoiseBurst(0.055, 0.12, 3400, 0.11, 1.6)
      this.playTone(620, 880, 0.09, 0.028, 'sine', 0.18)
    } else {
      this.playPluck(587, 0.16, 0.05, 2200, true)
      window.setTimeout(() => this.playPluck(880, 0.28, 0.055, 2600, true), 70)
    }
  }

  playFeedScatter(): void {
    for (let i = 0; i < 4; i++) {
      this.playNoiseBurst(0.045, 0.085, 2600 + i * 320, i * 0.05, 1.3)
    }
    this.playTone(540, 720, 0.09, 0.028, 'sine', 0.14)
  }

  playBallThrow(): void {
    this.playNoiseBurst(0.09, 0.09, 1400, 0, 1.0)
    this.playTone(260, 760, 0.14, 0.048, 'triangle', 0)
  }

  playCarry(): void {
    this.playTone(320, 620, 0.12, 0.048, 'sine', 0)
    this.playTone(520, 740, 0.09, 0.032, 'triangle', 0.07)
  }

  playDrop(): void {
    this.playTone(460, 210, 0.11, 0.045, 'triangle', 0)
    this.playNoiseBurst(0.05, 0.06, 650, 0.08, 1.2)
  }

  playMountSound(isVehicle: boolean): void {
    if (isVehicle) {
      this.playTone(105, 195, 0.22, 0.06, 'sawtooth', 0)
      this.playTone(440, 440, 0.08, 0.032, 'square', 0.18)
      this.playTone(554, 554, 0.09, 0.028, 'square', 0.27)
    } else {
      this.playNoiseBurst(0.07, 0.08, 700, 0, 1.2)
      this.playTone(260, 460, 0.13, 0.048, 'triangle', 0.02)
    }
  }

  playWhistle(): void {
    this.playVoice({
      type: 'sine',
      f0: 1280,
      f1: 1960,
      f2: 1520,
      dur: 0.34,
      vol: 0.07,
      filterFreq: 1650,
      filterQ: 4.2,
      vibHz: 7,
      vibDepth: 28,
    })
  }

  playCoin(): void {
    this.playPluck(988, 0.14, 0.055, 3600, true)
    window.setTimeout(() => this.playPluck(1319, 0.32, 0.06, 3800, true), 65)
  }

  playBubble(): void {
    this.playTone(380, 780, 0.08, 0.038, 'sine', 0)
    this.playTone(520, 920, 0.09, 0.034, 'sine', 0.07)
    this.playTone(680, 1140, 0.08, 0.03, 'sine', 0.14)
    this.playNoiseBurst(0.07, 0.05, 2900, 0.05, 2.0)
  }

  playHorn(): void {
    this.playTone(415, 415, 0.22, 0.055, 'sawtooth', 0)
    this.playTone(523, 523, 0.22, 0.048, 'triangle', 0)
    this.playTone(415, 415, 0.16, 0.05, 'sawtooth', 0.27)
    this.playTone(523, 523, 0.16, 0.042, 'triangle', 0.27)
  }

  playSplash(): void {
    this.playNoiseBurst(0.18, 0.14, 1150, 0, 0.85)
    this.playNoiseBurst(0.12, 0.08, 2800, 0.05, 1.0)
    this.playTone(310, 130, 0.14, 0.045, 'triangle', 0)
  }

  playMissionDone(): void {
    this.playPluck(523, 0.22, 0.06, 2600, true)
    window.setTimeout(() => this.playPluck(659, 0.22, 0.06, 2800, true), 85)
    window.setTimeout(() => this.playPluck(784, 0.24, 0.06, 3000, true), 170)
    window.setTimeout(() => this.playPluck(1046, 0.48, 0.07, 3200, true), 260)
  }

  /** Rich formant- & vibrato-shaped animal voices (no dry beeps). */
  playPetSound(species = 'animal', volScale = 1): void {
    const v = Math.max(0.18, Math.min(1, volScale))
    switch (species) {
      case 'cow':
      case 'buffalo':
        this.playVoice({
          type: 'sawtooth',
          f0: 142,
          f1: 158,
          f2: 118,
          dur: 0.62,
          vol: 0.15 * v,
          filterFreq: 380,
          filterEnd: 240,
          filterQ: 3.1,
          vibHz: 4.5,
          vibDepth: 4,
        })
        break
      case 'sheep':
      case 'goat':
        this.playVoice({
          type: 'sawtooth',
          f0: 340,
          f1: 375,
          f2: 315,
          dur: 0.42,
          vol: 0.11 * v,
          filterFreq: 1050,
          filterEnd: 820,
          filterQ: 3.2,
          vibHz: 9.5,
          vibDepth: 22,
        })
        break
      case 'horse':
        this.playVoice({
          type: 'sawtooth',
          f0: 620,
          f1: 790,
          f2: 380,
          dur: 0.56,
          vol: 0.11 * v,
          filterFreq: 1500,
          filterEnd: 780,
          filterQ: 2.8,
          vibHz: 11,
          vibDepth: 34,
        })
        break
      case 'cat':
        this.playVoice({
          type: 'triangle',
          f0: 460,
          f1: 760,
          f2: 430,
          dur: 0.46,
          vol: 0.11 * v,
          filterFreq: 1100,
          filterEnd: 720,
          filterQ: 2.5,
          vibHz: 5.5,
          vibDepth: 12,
        })
        break
      case 'dog':
        this.playVoice({
          type: 'sawtooth',
          f0: 360,
          f1: 210,
          dur: 0.12,
          vol: 0.14 * v,
          filterFreq: 860,
          filterEnd: 460,
          filterQ: 2.0,
          delay: 0,
        })
        this.playVoice({
          type: 'sawtooth',
          f0: 410,
          f1: 225,
          dur: 0.14,
          vol: 0.14 * v,
          filterFreq: 940,
          filterEnd: 480,
          filterQ: 2.0,
          delay: 0.16,
        })
        break
      case 'rooster':
        this.playVoice({ type: 'sawtooth', f0: 540, f1: 760, dur: 0.12, vol: 0.085 * v, filterFreq: 1450, filterQ: 2.6, delay: 0 })
        this.playVoice({ type: 'sawtooth', f0: 760, f1: 1120, dur: 0.16, vol: 0.09 * v, filterFreq: 1850, filterQ: 2.8, delay: 0.12 })
        this.playVoice({ type: 'sawtooth', f0: 1080, f1: 860, dur: 0.14, vol: 0.08 * v, filterFreq: 1650, filterQ: 2.8, delay: 0.28 })
        this.playVoice({
          type: 'sawtooth',
          f0: 1020,
          f1: 680,
          dur: 0.34,
          vol: 0.085 * v,
          filterFreq: 1550,
          filterEnd: 980,
          filterQ: 3.0,
          vibHz: 10,
          vibDepth: 18,
          delay: 0.42,
        })
        break
      case 'chicken':
        this.playVoice({ type: 'triangle', f0: 760, f1: 980, dur: 0.075, vol: 0.08 * v, filterFreq: 1700, filterQ: 2.8, delay: 0 })
        this.playVoice({ type: 'triangle', f0: 840, f1: 650, dur: 0.085, vol: 0.075 * v, filterFreq: 1500, filterQ: 2.8, delay: 0.1 })
        this.playVoice({ type: 'triangle', f0: 780, f1: 960, dur: 0.075, vol: 0.068 * v, filterFreq: 1680, filterQ: 2.8, delay: 0.21 })
        break
      case 'chick':
        this.playTone(1480, 1920, 0.065, 0.032 * v, 'sine', 0)
        this.playTone(1600, 1980, 0.065, 0.03 * v, 'sine', 0.09)
        break
      case 'duck':
      case 'goose': {
        const base = species === 'goose' ? 300 : 420
        this.playVoice({
          type: 'square',
          f0: base,
          f1: base * 0.72,
          dur: 0.13,
          vol: 0.085 * v,
          filterFreq: species === 'goose' ? 760 : 1120,
          filterEnd: species === 'goose' ? 520 : 780,
          filterQ: 3.0,
          delay: 0,
        })
        this.playVoice({
          type: 'square',
          f0: base * 1.05,
          f1: base * 0.75,
          dur: 0.12,
          vol: 0.075 * v,
          filterFreq: species === 'goose' ? 790 : 1160,
          filterEnd: species === 'goose' ? 540 : 800,
          filterQ: 3.0,
          delay: 0.16,
        })
        break
      }
      case 'rabbit':
        this.playTone(1140, 1520, 0.06, 0.028 * v, 'sine', 0)
        this.playTone(1260, 1060, 0.065, 0.024 * v, 'sine', 0.075)
        break
      default:
        this.playTone(520, 740, 0.14, 0.042 * v, 'sine')
        break
    }
  }

  playHuntShot(weapon: 'slingshot' | 'bow' | 'pistol'): void {
    switch (weapon) {
      case 'slingshot':
        this.playNoiseBurst(0.05, 0.09, 2400, 0, 1.4)
        this.playTone(320, 130, 0.09, 0.065, 'triangle', 0)
        break
      case 'bow':
        this.playNoiseBurst(0.08, 0.11, 1800, 0, 1.0)
        this.playTone(720, 210, 0.14, 0.07, 'sawtooth', 0)
        break
      case 'pistol':
        this.playNoiseBurst(0.11, 0.24, 1400, 0, 0.7)
        this.playTone(210, 52, 0.12, 0.11, 'sawtooth', 0)
        break
    }
  }

  playHuntHit(killed: boolean): void {
    if (killed) {
      this.playPluck(587, 0.18, 0.06, 2800, true)
      window.setTimeout(() => this.playPluck(880, 0.28, 0.065, 3200, true), 70)
    } else {
      this.playNoiseBurst(0.05, 0.1, 1200, 0, 1.2)
      this.playTone(310, 165, 0.07, 0.06, 'square', 0)
    }
  }

  playHuntLevelUp(): void {
    this.playPluck(523, 0.22, 0.06, 2600, true)
    window.setTimeout(() => this.playPluck(659, 0.22, 0.06, 2800, true), 85)
    window.setTimeout(() => this.playPluck(784, 0.24, 0.065, 3000, true), 170)
    window.setTimeout(() => this.playPluck(1046, 0.5, 0.075, 3400, true), 260)
  }

  playHuntWeaponSwitch(): void {
    this.playNoiseBurst(0.03, 0.07, 3200, 0, 2.0)
    this.playTone(460, 620, 0.055, 0.04, 'triangle', 0)
  }

  playPlayerHurt(): void {
    this.playNoiseBurst(0.09, 0.13, 620, 0, 1.1)
    this.playTone(170, 72, 0.18, 0.09, 'sawtooth', 0)
    this.playTone(130, 58, 0.15, 0.065, 'square', 0.05)
  }

  dispose(): void {
    this.stopAmbience()
    this.stopBgm()
    if (this.ctx) {
      void this.ctx.close()
      this.ctx = null
    }
    this.masterGain = null
    this.musicBus = null
    this.sfxBus = null
    this.echoSend = null
    this.ambientGain = null
    this.rainGain = null
    this.noiseBuffer = null
  }
}
