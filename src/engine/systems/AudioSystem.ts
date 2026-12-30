export type MusicMood = 'farm' | 'night' | 'indoor' | 'city' | 'forest'

/**
 * Lightweight procedural Web Audio BGM, ambience, animal voices & interaction SFX.
 * Zero external audio assets — keeps APK and bundle size minimal.
 */
export class WorldAudioSystem {
  private ctx: AudioContext | null = null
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
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume()
    }
    return this.ctx
  }

  private ensureNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer) return this.noiseBuffer
    const bufferSize = ctx.sampleRate * 2
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    let lastOut = 0
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1
      data[i] = (lastOut + 0.02 * white) / 1.02
      lastOut = data[i]!
      data[i]! *= 1.8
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
      const target = this.enabled ? (isIndoor ? 0.01 : isNight ? 0.018 : 0.028) : 0
      this.ambientGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.25)
    }
    if (this.rainGain && this.ctx) {
      const rainTarget = this.enabled && this.isRaining && !isNight && !isIndoor ? 0.055 : 0.0001
      this.rainGain.gain.setTargetAtTime(rainTarget, this.ctx.currentTime, 0.45)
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
    if (!ctx) return
    const noise = this.ensureNoiseBuffer(ctx)

    if (!this.ambientGain) {
      const source = ctx.createBufferSource()
      source.buffer = noise
      source.loop = true
      const filter = ctx.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.value = 420
      const gain = ctx.createGain()
      gain.gain.value = 0.0001
      source.connect(filter)
      filter.connect(gain)
      gain.connect(ctx.destination)
      source.start()
      this.ambientGain = gain
    }

    if (!this.rainGain) {
      const rainSrc = ctx.createBufferSource()
      rainSrc.buffer = noise
      rainSrc.loop = true
      const bp = ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.value = 1450
      bp.Q.value = 0.65
      const rGain = ctx.createGain()
      rGain.gain.value = 0.0001
      rainSrc.connect(bp)
      bp.connect(rGain)
      rGain.connect(ctx.destination)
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
        if (Math.random() < 0.36) {
          this.playBirdChirp()
        } else if (this.zoneId === 'farmstead' && Math.random() < 0.42) {
          const farmVoices = ['rooster', 'cow', 'sheep', 'duck', 'chicken']
          const pick = farmVoices[Math.floor(Math.random() * farmVoices.length)]!
          this.playPetSound(pick, 0.32)
        }
      }, 3200)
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

  private restartBgm(): void {
    this.stopBgm()
    if (!this.enabled || !this.musicEnabled) return
    const mood = this.computeMood()
    this.currentMood = mood
    this.bgmStep = 0

    // Note frequencies (Hz), 0 = rest
    const patterns: Record<MusicMood, { stepMs: number; melody: number[]; bass: number[]; type: OscillatorType; vol: number }> = {
      farm: {
        stepMs: 380,
        type: 'triangle',
        vol: 0.022,
        melody: [523, 0, 659, 587, 523, 0, 392, 440, 523, 0, 784, 659, 587, 0, 440, 0],
        bass: [131, 0, 0, 0, 196, 0, 0, 0, 175, 0, 0, 0, 196, 0, 0, 0],
      },
      night: {
        stepMs: 680,
        type: 'sine',
        vol: 0.017,
        melody: [440, 0, 523, 0, 392, 0, 330, 0, 392, 0, 440, 0, 330, 0, 262, 0],
        bass: [110, 0, 0, 0, 131, 0, 0, 0, 98, 0, 0, 0, 110, 0, 0, 0],
      },
      indoor: {
        stepMs: 520,
        type: 'sine',
        vol: 0.018,
        melody: [349, 0, 440, 523, 440, 0, 392, 0, 349, 0, 523, 587, 523, 0, 440, 0],
        bass: [175, 0, 0, 0, 131, 0, 0, 0, 147, 0, 0, 0, 196, 0, 0, 0],
      },
      city: {
        stepMs: 320,
        type: 'triangle',
        vol: 0.018,
        melody: [587, 659, 0, 784, 659, 0, 523, 587, 659, 0, 880, 784, 659, 0, 587, 0],
        bass: [147, 0, 147, 0, 196, 0, 196, 0, 175, 0, 175, 0, 196, 0, 131, 0],
      },
      forest: {
        stepMs: 560,
        type: 'triangle',
        vol: 0.016,
        melody: [294, 0, 349, 0, 330, 0, 262, 0, 294, 0, 392, 0, 349, 0, 294, 0],
        bass: [147, 0, 0, 0, 110, 0, 0, 0, 131, 0, 0, 0, 110, 0, 0, 0],
      },
    }

    const cfg = patterns[mood]
    this.bgmTimer = window.setInterval(() => {
      if (!this.enabled || !this.musicEnabled) return
      const i = this.bgmStep % cfg.melody.length
      this.bgmStep++
      const mFreq = cfg.melody[i]!
      const bFreq = cfg.bass[i]!
      if (mFreq > 0) this.playTone(mFreq, mFreq * 0.995, cfg.stepMs / 1000 * 1.15, cfg.vol, cfg.type, 0)
      if (bFreq > 0) this.playTone(bFreq, bFreq, cfg.stepMs / 1000 * 1.9, cfg.vol * 0.72, 'sine', 0)
    }, cfg.stepMs)
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    volume: number,
    type: OscillatorType = 'sine',
    delay = 0,
  ): void {
    if (!this.enabled) return
    const ctx = this.ensureContext()
    if (!ctx) return
    const now = ctx.currentTime + delay
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freqStart, now)
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration)
    }
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.025, duration * 0.3))
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + duration + 0.02)
  }

  private playNoiseBurst(duration: number, volume: number, freq = 1800, delay = 0): void {
    if (!this.enabled) return
    const ctx = this.ensureContext()
    if (!ctx) return
    const now = ctx.currentTime + delay
    const src = ctx.createBufferSource()
    src.buffer = this.ensureNoiseBuffer(ctx)
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = freq
    filter.Q.value = 1.2
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(volume, now + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
    src.connect(filter)
    filter.connect(gain)
    gain.connect(ctx.destination)
    src.start(now)
    src.stop(now + duration + 0.02)
  }

  private playBirdChirp(): void {
    const base = 1750 + Math.random() * 550
    this.playTone(base, base * 1.28, 0.11, 0.025, 'sine', 0)
    this.playTone(base * 1.15, base * 0.92, 0.12, 0.02, 'sine', 0.14)
  }

  private playCricketChirp(): void {
    this.playTone(3950, 4120, 0.045, 0.012, 'sine', 0)
    this.playTone(3950, 4120, 0.045, 0.012, 'sine', 0.07)
    this.playTone(3950, 4120, 0.045, 0.01, 'sine', 0.14)
  }

  playUiClick(): void {
    this.playTone(620, 500, 0.045, 0.025, 'triangle')
  }

  playDialoguePop(): void {
    this.playTone(460, 620, 0.09, 0.045, 'triangle')
  }

  playDoorSound(): void {
    this.playTone(180, 95, 0.14, 0.06, 'triangle')
    this.playTone(260, 210, 0.09, 0.03, 'sine', 0.09)
  }

  playEmoteChime(): void {
    this.playTone(523, 659, 0.12, 0.04, 'sine', 0)
    this.playTone(659, 784, 0.14, 0.035, 'sine', 0.08)
  }

  playHighFive(): void {
    this.playNoiseBurst(0.065, 0.12, 2200, 0)
    this.playTone(660, 990, 0.12, 0.038, 'triangle', 0.04)
  }

  playHug(): void {
    this.playTone(262, 262, 0.34, 0.03, 'sine', 0)
    this.playTone(330, 330, 0.34, 0.026, 'sine', 0.04)
    this.playTone(392, 392, 0.36, 0.026, 'sine', 0.08)
  }

  playGift(): void {
    this.playTone(523, 523, 0.08, 0.045, 'triangle', 0)
    this.playTone(659, 659, 0.09, 0.045, 'triangle', 0.07)
    this.playTone(784, 1046, 0.18, 0.045, 'sine', 0.14)
  }

  playPoseShutter(): void {
    this.playNoiseBurst(0.04, 0.11, 3200, 0)
    this.playTone(900, 420, 0.055, 0.035, 'square', 0.03)
  }

  playSitSound(): void {
    this.playTone(180, 110, 0.11, 0.045, 'triangle', 0)
  }

  playHarvest(item: string): void {
    if (item === 'milk') {
      this.playTone(320, 540, 0.09, 0.04, 'sine', 0)
      this.playTone(400, 620, 0.1, 0.038, 'sine', 0.1)
    } else if (item === 'wool') {
      this.playNoiseBurst(0.055, 0.09, 3600, 0)
      this.playNoiseBurst(0.055, 0.09, 3400, 0.1)
    } else {
      // egg
      this.playTone(480, 760, 0.08, 0.045, 'triangle', 0)
      this.playTone(720, 960, 0.12, 0.04, 'sine', 0.07)
    }
  }

  playFeedScatter(): void {
    this.playNoiseBurst(0.06, 0.07, 2800, 0)
    this.playNoiseBurst(0.05, 0.06, 3200, 0.06)
    this.playTone(540, 680, 0.08, 0.025, 'sine', 0.09)
  }

  playBallThrow(): void {
    this.playTone(280, 720, 0.13, 0.045, 'triangle', 0)
  }

  playCarry(): void {
    this.playTone(340, 580, 0.11, 0.045, 'sine', 0)
  }

  playDrop(): void {
    this.playTone(420, 220, 0.1, 0.04, 'triangle', 0)
  }

  playMountSound(isVehicle: boolean): void {
    if (isVehicle) {
      this.playTone(120, 210, 0.18, 0.055, 'sawtooth', 0)
      this.playTone(440, 440, 0.08, 0.03, 'square', 0.16)
    } else {
      this.playTone(260, 420, 0.12, 0.045, 'triangle', 0)
    }
  }

  playWhistle(): void {
    this.playTone(1350, 1980, 0.16, 0.045, 'sine', 0)
    this.playTone(1920, 1480, 0.18, 0.04, 'sine', 0.15)
  }

  playCoin(): void {
    this.playTone(988, 988, 0.07, 0.045, 'triangle', 0)
    this.playTone(1319, 1319, 0.16, 0.05, 'sine', 0.07)
  }

  playBubble(): void {
    this.playTone(420, 760, 0.09, 0.035, 'sine', 0)
    this.playTone(540, 880, 0.1, 0.03, 'sine', 0.08)
    this.playTone(660, 1020, 0.08, 0.025, 'sine', 0.16)
  }

  playSplash(): void {
    this.playNoiseBurst(0.14, 0.08, 1200, 0)
    this.playTone(320, 140, 0.14, 0.04, 'triangle', 0)
    this.playTone(620, 380, 0.09, 0.025, 'sine', 0.05)
  }

  playMissionDone(): void {
    this.playTone(523, 523, 0.1, 0.05, 'triangle', 0)
    this.playTone(659, 659, 0.1, 0.05, 'triangle', 0.09)
    this.playTone(784, 784, 0.18, 0.055, 'sine', 0.18)
  }

  playPetSound(species = 'animal', volScale = 1): void {
    const v = Math.max(0.15, Math.min(1, volScale))
    switch (species) {
      case 'cow':
      case 'buffalo':
        this.playTone(158, 126, 0.36, 0.055 * v, 'sawtooth', 0)
        this.playTone(145, 118, 0.24, 0.03 * v, 'triangle', 0.14)
        break
      case 'sheep':
      case 'goat':
        this.playTone(390, 340, 0.08, 0.04 * v, 'sawtooth', 0)
        this.playTone(370, 325, 0.08, 0.04 * v, 'sawtooth', 0.09)
        this.playTone(355, 310, 0.1, 0.035 * v, 'sawtooth', 0.18)
        break
      case 'horse':
        this.playTone(460, 740, 0.14, 0.04 * v, 'sawtooth', 0)
        this.playTone(720, 360, 0.24, 0.038 * v, 'triangle', 0.13)
        break
      case 'cat':
        this.playTone(540, 760, 0.11, 0.04 * v, 'triangle', 0)
        this.playTone(720, 440, 0.2, 0.04 * v, 'triangle', 0.1)
        break
      case 'dog':
        this.playTone(340, 230, 0.09, 0.05 * v, 'triangle', 0)
        this.playTone(390, 250, 0.1, 0.05 * v, 'triangle', 0.12)
        break
      case 'rooster':
        this.playTone(580, 880, 0.12, 0.04 * v, 'sawtooth', 0)
        this.playTone(880, 1180, 0.16, 0.038 * v, 'sawtooth', 0.12)
        this.playTone(1120, 760, 0.22, 0.034 * v, 'sawtooth', 0.28)
        break
      case 'chicken':
        this.playTone(820, 1100, 0.07, 0.038 * v, 'sine', 0)
        this.playTone(920, 720, 0.08, 0.035 * v, 'sine', 0.08)
        this.playTone(860, 1080, 0.07, 0.03 * v, 'sine', 0.17)
        break
      case 'chick':
        this.playTone(1450, 1850, 0.06, 0.03 * v, 'sine', 0)
        this.playTone(1550, 1920, 0.06, 0.028 * v, 'sine', 0.09)
        break
      case 'duck':
      case 'goose':
        this.playTone(species === 'goose' ? 320 : 420, species === 'goose' ? 240 : 300, 0.12, 0.042 * v, 'square', 0)
        this.playTone(species === 'goose' ? 340 : 440, species === 'goose' ? 250 : 310, 0.1, 0.036 * v, 'square', 0.14)
        break
      case 'rabbit':
        this.playTone(1120, 1480, 0.06, 0.028 * v, 'sine', 0)
        this.playTone(1240, 1080, 0.06, 0.024 * v, 'sine', 0.07)
        break
      default:
        this.playTone(520, 740, 0.14, 0.042 * v, 'sine')
        break
    }
  }

  playHuntShot(weapon: 'slingshot' | 'bow' | 'pistol'): void {
    switch (weapon) {
      case 'slingshot':
        this.playTone(300, 140, 0.09, 0.06, 'triangle', 0)
        this.playTone(520, 260, 0.06, 0.035, 'sine', 0.02)
        break
      case 'bow':
        this.playTone(680, 220, 0.13, 0.065, 'sawtooth', 0)
        this.playTone(1200, 520, 0.08, 0.03, 'triangle', 0.02)
        break
      case 'pistol':
        this.playTone(210, 55, 0.11, 0.09, 'sawtooth', 0)
        this.playTone(900, 120, 0.05, 0.05, 'square', 0)
        break
    }
  }

  playHuntHit(killed: boolean): void {
    if (killed) {
      this.playTone(520, 680, 0.09, 0.06, 'triangle', 0)
      this.playTone(680, 880, 0.14, 0.055, 'sine', 0.08)
    } else {
      this.playTone(320, 180, 0.07, 0.055, 'square', 0)
    }
  }

  playHuntLevelUp(): void {
    this.playTone(523, 523, 0.11, 0.055, 'triangle', 0)
    this.playTone(659, 659, 0.11, 0.055, 'triangle', 0.09)
    this.playTone(784, 784, 0.12, 0.06, 'triangle', 0.18)
    this.playTone(1046, 1046, 0.24, 0.065, 'sine', 0.28)
  }

  playHuntWeaponSwitch(): void {
    this.playTone(420, 560, 0.06, 0.04, 'triangle', 0)
  }

  playPlayerHurt(): void {
    this.playTone(170, 75, 0.18, 0.085, 'sawtooth', 0)
    this.playTone(130, 60, 0.15, 0.06, 'square', 0.05)
  }

  dispose(): void {
    this.stopAmbience()
    this.stopBgm()
    if (this.ctx) {
      void this.ctx.close()
      this.ctx = null
    }
  }
}
