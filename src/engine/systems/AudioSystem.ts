/**
 * Lightweight procedural Web Audio ambience & interaction SFX.
 * Zero external audio assets — keeps APK and bundle size minimal.
 */
export class WorldAudioSystem {
  private ctx: AudioContext | null = null
  private enabled = false
  private isNight = false
  private isIndoor = false
  private ambientGain: GainNode | null = null
  private cricketTimer: number | null = null

  isEnabled(): boolean {
    return this.enabled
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

  toggle(): boolean {
    this.enabled = !this.enabled
    if (this.enabled) {
      this.startAmbience()
    } else {
      this.stopAmbience()
    }
    return this.enabled
  }

  setEnvironment(isNight: boolean, isIndoor: boolean): void {
    this.isNight = isNight
    this.isIndoor = isIndoor
    if (this.ambientGain && this.ctx) {
      const target = this.enabled ? (isIndoor ? 0.012 : isNight ? 0.02 : 0.032) : 0
      this.ambientGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.25)
    }
  }

  private startAmbience(): void {
    const ctx = this.ensureContext()
    if (!ctx) return

    if (!this.ambientGain) {
      // Soft filtered pink-ish breeze buffer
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

      const source = ctx.createBufferSource()
      source.buffer = buffer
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

    this.setEnvironment(this.isNight, this.isIndoor)
    if (this.cricketTimer === null) {
      this.cricketTimer = window.setInterval(() => {
        if (!this.enabled || this.isIndoor) return
        if (this.isNight) {
          this.playCricketChirp()
        } else if (Math.random() < 0.35) {
          this.playBirdChirp()
        }
      }, 2800)
    }
  }

  private stopAmbience(): void {
    if (this.ambientGain && this.ctx) {
      this.ambientGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.15)
    }
    if (this.cricketTimer !== null) {
      window.clearInterval(this.cricketTimer)
      this.cricketTimer = null
    }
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

  playPetSound(species = 'animal'): void {
    switch (species) {
      case 'cow':
      case 'buffalo':
        this.playTone(165, 130, 0.32, 0.06, 'sawtooth')
        break
      case 'cat':
        this.playTone(580, 460, 0.22, 0.045, 'triangle')
        break
      case 'dog':
        this.playTone(340, 260, 0.09, 0.05, 'triangle', 0)
        this.playTone(380, 280, 0.1, 0.05, 'triangle', 0.12)
        break
      case 'chicken':
      case 'rooster':
      case 'chick':
        this.playTone(880, 1180, 0.08, 0.04, 'sine', 0)
        this.playTone(940, 760, 0.09, 0.035, 'sine', 0.09)
        break
      case 'duck':
      case 'goose':
        this.playTone(420, 310, 0.13, 0.045, 'square')
        break
      default:
        this.playTone(520, 740, 0.14, 0.045, 'sine')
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
    if (this.ctx) {
      void this.ctx.close()
      this.ctx = null
    }
  }
}
