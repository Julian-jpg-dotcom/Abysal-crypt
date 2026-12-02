/**
 * Web Audio API synthesizer for 8-bit & 16-bit retro arcade sounds
 */

import { WeaponType } from '../types/game';

class SoundManager {
  private ctx: AudioContext | null = null;
  public enabled: boolean = true;

  constructor() {
    // Sound starts uninitialized until first user gesture
  }

  private initCtx() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  /**
   * Unlocks Web Audio synchronously inside an iPadOS/iOS touch or pointer gesture
   * so background music and SFX play immediately without staying muted.
   */
  public unlockAudio() {
    this.initCtx();
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
      try {
        const buffer = this.ctx.createBuffer(1, 1, 22050);
        const source = this.ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(this.ctx.destination);
        source.start(0);
      } catch {
        // Ignore if context is already closing
      }
    }
  }

  public playSwordSlash() {
    if (!this.enabled) return;
    this.initCtx();
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(440, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(120, this.ctx.currentTime + 0.12);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1800, this.ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(300, this.ctx.currentTime + 0.12);

    gain.gain.setValueAtTime(0.25, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.12);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.12);
  }

  public playGunshot(type: WeaponType) {
    if (type === 'sword') {
      this.playSwordSlash();
      return;
    }
    if (!this.enabled) return;
    this.initCtx();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;

    if (type === 'revolver') {
      // Crisp crack + punch
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(600, t);
      osc.frequency.exponentialRampToValueAtTime(80, t + 0.08);

      gain.gain.setValueAtTime(0.35, t);
      gain.gain.exponentialRampToValueAtTime(0.01, t + 0.1);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(t + 0.1);
    } else if (type === 'shotgun') {
      // Heavy boom + noise punch
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(280, t);
      osc.frequency.exponentialRampToValueAtTime(40, t + 0.18);

      gain.gain.setValueAtTime(0.4, t);
      gain.gain.exponentialRampToValueAtTime(0.01, t + 0.18);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(t + 0.18);
    } else if (type === 'plasma') {
      // High sci-fi laser pew
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1100, t);
      osc.frequency.exponentialRampToValueAtTime(220, t + 0.14);

      gain.gain.setValueAtTime(0.28, t);
      gain.gain.exponentialRampToValueAtTime(0.01, t + 0.14);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(t + 0.14);
    } else if (type === 'launcher') {
      // Deep thud
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(180, t);
      osc.frequency.exponentialRampToValueAtTime(30, t + 0.25);

      gain.gain.setValueAtTime(0.45, t);
      gain.gain.exponentialRampToValueAtTime(0.01, t + 0.25);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(t + 0.25);
    }
  }

  public playReload() {
    if (!this.enabled) return;
    this.initCtx();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    // Double mechanical click
    [0, 0.15].forEach((offset) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(900 + offset * 300, t + offset);
      osc.frequency.exponentialRampToValueAtTime(400, t + offset + 0.04);

      gain.gain.setValueAtTime(0.2, t + offset);
      gain.gain.exponentialRampToValueAtTime(0.01, t + offset + 0.04);

      osc.connect(gain);
      gain.connect(this.ctx!.destination);
      osc.start(t + offset);
      osc.stop(t + offset + 0.04);
    });
  }

  public playHit() {
    if (!this.enabled) return;
    this.initCtx();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(180, t);
    osc.frequency.exponentialRampToValueAtTime(60, t + 0.08);

    gain.gain.setValueAtTime(0.25, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.08);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(t + 0.08);
  }

  public playPlayerHurt() {
    if (!this.enabled) return;
    this.initCtx();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(260, t);
    osc.frequency.exponentialRampToValueAtTime(90, t + 0.18);

    gain.gain.setValueAtTime(0.35, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.18);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(t + 0.18);
  }

  public playEnemyDeath() {
    if (!this.enabled) return;
    this.initCtx();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(320, t);
    osc.frequency.exponentialRampToValueAtTime(50, t + 0.14);

    gain.gain.setValueAtTime(0.25, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.14);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(t + 0.14);
  }

  public playPickup(type: 'ammo' | 'coin' | 'heart' | 'key' | 'potion') {
    if (!this.enabled) return;
    this.initCtx();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';

    if (type === 'coin') {
      osc.frequency.setValueAtTime(987.77, t); // B5
      osc.frequency.setValueAtTime(1318.51, t + 0.06); // E6
      gain.gain.setValueAtTime(0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.01, t + 0.18);
    } else if (type === 'ammo') {
      osc.frequency.setValueAtTime(440, t);
      osc.frequency.setValueAtTime(659.25, t + 0.06);
      gain.gain.setValueAtTime(0.22, t);
      gain.gain.exponentialRampToValueAtTime(0.01, t + 0.14);
    } else if (type === 'heart') {
      osc.frequency.setValueAtTime(523.25, t); // C5
      osc.frequency.setValueAtTime(783.99, t + 0.08); // G5
      gain.gain.setValueAtTime(0.25, t);
      gain.gain.exponentialRampToValueAtTime(0.01, t + 0.22);
    } else if (type === 'potion') {
      osc.frequency.setValueAtTime(587.33, t); // D5
      osc.frequency.setValueAtTime(880, t + 0.07); // A5
      osc.frequency.setValueAtTime(1174.66, t + 0.14); // D6
      gain.gain.setValueAtTime(0.24, t);
      gain.gain.exponentialRampToValueAtTime(0.01, t + 0.28);
    } else {
      osc.frequency.setValueAtTime(700, t);
      osc.frequency.setValueAtTime(1050, t + 0.08);
      gain.gain.setValueAtTime(0.25, t);
      gain.gain.exponentialRampToValueAtTime(0.01, t + 0.2);
    }

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(t + 0.28);
  }

  public playPotionDrink() {
    if (!this.enabled) return;
    this.initCtx();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + idx * 0.06);
      gain.gain.setValueAtTime(0.22, t + idx * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.01, t + idx * 0.06 + 0.22);
      osc.connect(gain);
      gain.connect(this.ctx!.destination);
      osc.start(t + idx * 0.06);
      osc.stop(t + idx * 0.06 + 0.22);
    });
  }

  public playDash() {
    if (!this.enabled) return;
    this.initCtx();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320, t);
    osc.frequency.exponentialRampToValueAtTime(140, t + 0.12);

    gain.gain.setValueAtTime(0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.12);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(t + 0.12);
  }

  public playLevelClear() {
    if (!this.enabled) return;
    this.initCtx();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    const notes = [440, 554.37, 659.25, 880]; // A major arpeggio
    notes.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + idx * 0.08);

      gain.gain.setValueAtTime(0.25, t + idx * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.01, t + idx * 0.08 + 0.2);

      osc.connect(gain);
      gain.connect(this.ctx!.destination);
      osc.start(t + idx * 0.08);
      osc.stop(t + idx * 0.08 + 0.2);
    });
  }

  public playBossRoar() {
    if (!this.enabled) return;
    this.initCtx();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(130, t);
    osc.frequency.linearRampToValueAtTime(80, t + 0.35);

    gain.gain.setValueAtTime(0.4, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.4);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(t + 0.4);
  }

  public playMerchantTalk(mood: 'normal' | 'happy' | 'grumpy' = 'normal') {
    if (!this.enabled) return;
    this.initCtx();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    const baseFreqs =
      mood === 'happy'
        ? [340, 440, 520]
        : mood === 'grumpy'
        ? [170, 145, 130]
        : [240, 290, 260];

    baseFreqs.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq + (Math.random() - 0.5) * 20, t + i * 0.055);
      gain.gain.setValueAtTime(0.11, t + i * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.01, t + i * 0.055 + 0.045);

      osc.connect(gain);
      gain.connect(this.ctx!.destination);
      osc.start(t + i * 0.055);
      osc.stop(t + i * 0.055 + 0.05);
    });
  }

  public playError() {
    if (!this.enabled) return;
    this.initCtx();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.setValueAtTime(115, t + 0.07);

    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.16);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(t + 0.16);
  }

  public playEmptyClick() {
    if (!this.enabled) return;
    this.initCtx();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1400, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.045);

    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.05);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.055);
  }

  public playShopPurchase() {
    if (!this.enabled) return;
    this.initCtx();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + idx * 0.045);
      gain.gain.setValueAtTime(0.2, t + idx * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.01, t + idx * 0.045 + 0.16);
      osc.connect(gain);
      gain.connect(this.ctx!.destination);
      osc.start(t + idx * 0.045);
      osc.stop(t + idx * 0.045 + 0.18);
    });
  }

  public playGameOver() {
    if (!this.enabled) return;
    this.initCtx();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    // Metallic blade impact into stone pedestal
    const steel = this.ctx.createOscillator();
    const steelGain = this.ctx.createGain();
    steel.type = 'triangle';
    steel.frequency.setValueAtTime(680, t);
    steel.frequency.exponentialRampToValueAtTime(140, t + 0.14);
    steelGain.gain.setValueAtTime(0.22, t);
    steelGain.gain.exponentialRampToValueAtTime(0.01, t + 0.15);
    steel.connect(steelGain);
    steelGain.connect(this.ctx.destination);
    steel.start(t);
    steel.stop(t + 0.16);

    // Deep tolling crypt bell & abyssal minor echo
    const toll = [
      { freq: 196.0, delay: 0.12, dur: 0.55, type: 'sine' as OscillatorType, vol: 0.22 },
      { freq: 155.56, delay: 0.42, dur: 0.65, type: 'triangle' as OscillatorType, vol: 0.16 },
      { freq: 110.0, delay: 0.78, dur: 0.9, type: 'sine' as OscillatorType, vol: 0.2 },
    ];
    toll.forEach((n) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = n.type;
      osc.frequency.setValueAtTime(n.freq, t + n.delay);
      gain.gain.setValueAtTime(n.vol, t + n.delay);
      gain.gain.exponentialRampToValueAtTime(0.004, t + n.delay + n.dur);
      osc.connect(gain);
      gain.connect(this.ctx!.destination);
      osc.start(t + n.delay);
      osc.stop(t + n.delay + n.dur + 0.02);
    });
  }

  // --- Procedural 8-bit/16-bit Background Music Sequencer ---
  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private musicMode: 'none' | 'floor' | 'boss' = 'none';
  private musicFloor: number = 1;
  private musicBossVariant: number = 0;
  private musicStep: number = 0;

  public startMusic(mode: 'floor' | 'boss', floorNumber: number = 1, bossVariant: number = 0) {
    if (
      this.musicTimer &&
      this.musicMode === mode &&
      this.musicFloor === floorNumber &&
      this.musicBossVariant === bossVariant
    ) {
      return;
    }

    this.stopMusic();
    this.musicMode = mode;
    this.musicFloor = floorNumber;
    this.musicBossVariant = bossVariant;
    this.musicStep = 0;

    if (!this.enabled) return;

    // Step interval (ms) per track
    const bossTempos = [135, 165, 145, 125, 130]; // distinct BPM feel per boss
    const intervalMs =
      mode === 'boss'
        ? bossTempos[bossVariant % bossTempos.length]
        : Math.max(150, 220 - (floorNumber - 1) * 12);

    this.musicTimer = setInterval(() => {
      if (!this.enabled) {
        this.stopMusic();
        return;
      }
      this.playMusicStep();
    }, intervalMs);
  }

  public stopMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.musicMode = 'none';
  }

  public syncMusicEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled) {
      if (this.musicTimer) {
        clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
    } else if (this.musicMode !== 'none' && !this.musicTimer) {
      const mode = this.musicMode;
      const floor = this.musicFloor;
      const variant = this.musicBossVariant;
      this.musicMode = 'none';
      this.startMusic(mode, floor, variant);
    }
  }

  private scheduleNote(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay: number = 0
  ) {
    if (!this.ctx || freq <= 0) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  private playMusicStep() {
    this.initCtx();
    if (!this.ctx || this.ctx.state === 'suspended') return;

    const step = this.musicStep % 16;
    this.musicStep++;

    if (this.musicMode === 'floor') {
      // Gothic Dungeon Floor BGM (shifts key subtly on deeper floors)
      const shift = Math.pow(2, (((this.musicFloor - 1) * 3) % 7) / 12);
      const bassPattern = [146.83, 0, 146.83, 174.61, 130.81, 0, 130.81, 164.81, 116.54, 0, 116.54, 146.83, 110.0, 0, 138.59, 0];
      const leadPattern = [293.66, 0, 349.23, 440.0, 392.0, 0, 349.23, 329.63, 293.66, 0, 261.63, 349.23, 329.63, 293.66, 277.18, 0];

      const bass = bassPattern[step] * shift;
      const lead = leadPattern[step] * shift;

      if (bass > 0) this.scheduleNote(bass * 0.5, 0.19, 'triangle', 0.055);
      if (lead > 0) this.scheduleNote(lead, 0.16, 'square', 0.022);
      return;
    }

    if (this.musicMode === 'boss') {
      const v = this.musicBossVariant % 5;

      if (v === 0) {
        // Boss 1: El Tormentador Abisal (Fast aggressive E-minor shredder)
        const bass = [82.41, 82.41, 164.81, 82.41, 98.0, 82.41, 110.0, 82.41, 73.42, 73.42, 146.83, 73.42, 92.5, 98.0, 110.0, 123.47];
        const lead = [329.63, 392.0, 493.88, 329.63, 523.25, 493.88, 392.0, 329.63, 293.66, 369.99, 440.0, 293.66, 493.88, 440.0, 392.0, 329.63];
        this.scheduleNote(bass[step], 0.12, 'sawtooth', 0.04);
        this.scheduleNote(lead[step], 0.11, 'square', 0.028);
      } else if (v === 1) {
        // Boss 2: Coloso de Sangre (Heavy pounding C-minor war march)
        const bass = [65.41, 0, 65.41, 65.41, 77.78, 0, 73.42, 0, 58.27, 0, 58.27, 65.41, 73.42, 77.78, 98.0, 0];
        const lead = [130.81, 155.56, 196.0, 0, 207.65, 196.0, 155.56, 0, 116.54, 146.83, 174.61, 0, 196.0, 174.61, 146.83, 130.81];
        if (bass[step] > 0) this.scheduleNote(bass[step], 0.15, 'square', 0.055);
        if (lead[step] > 0) this.scheduleNote(lead[step] * 2, 0.14, 'sawtooth', 0.026);
      } else if (v === 2) {
        // Boss 3: Señor del Vacío Eterno (Mystical Phrygian cosmic storm)
        const bass = [110.0, 0, 116.54, 0, 138.59, 0, 116.54, 0, 98.0, 0, 110.0, 0, 130.81, 116.54, 110.0, 0];
        const lead = [440.0, 554.37, 659.25, 466.16, 440.0, 698.46, 659.25, 554.37, 466.16, 440.0, 392.0, 466.16, 554.37, 659.25, 880.0, 659.25];
        if (bass[step] > 0) this.scheduleNote(bass[step], 0.18, 'triangle', 0.055);
        this.scheduleNote(lead[step], 0.13, 'sine', 0.042);
      } else if (v === 3) {
        // Boss 4: Carnicero del Laberinto (Relentless frantic chromatic chase)
        const bass = [92.5, 98.0, 103.83, 98.0, 92.5, 110.0, 116.54, 110.0, 82.41, 87.31, 92.5, 87.31, 110.0, 103.83, 98.0, 92.5];
        const lead = [369.99, 0, 440.0, 392.0, 369.99, 0, 493.88, 466.16, 329.63, 392.0, 440.0, 0, 523.25, 493.88, 440.0, 392.0];
        this.scheduleNote(bass[step], 0.1, 'sawtooth', 0.042);
        if (lead[step] > 0) this.scheduleNote(lead[step], 0.09, 'square', 0.03);
      } else {
        // Boss 5: Guardián de la Quinta Llave (Epic harmonic minor finale)
        const bass = [73.42, 146.83, 73.42, 146.83, 87.31, 174.61, 82.41, 164.81, 69.3, 138.59, 65.41, 130.81, 58.27, 116.54, 69.3, 138.59];
        const lead = [293.66, 349.23, 440.0, 554.37, 587.33, 554.37, 440.0, 349.23, 329.63, 440.0, 523.25, 493.88, 440.0, 349.23, 277.18, 440.0];
        this.scheduleNote(bass[step], 0.12, 'triangle', 0.06);
        this.scheduleNote(lead[step], 0.12, 'square', 0.03);
        if (step % 2 === 0) {
          this.scheduleNote(lead[step] * 1.5, 0.08, 'sine', 0.018);
        }
      }
    }
  }
}

export const soundManager = new SoundManager();
