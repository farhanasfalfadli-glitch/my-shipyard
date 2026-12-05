import {
  AMBIENCE_GAIN,
  AMBIENCE_LOWPASS_HZ,
  AUDIO_MUTE_KEY,
  CLANK_GAIN,
  CLANK_INTERVAL_S,
  NOTIFY_GAIN,
} from '../data/audio';

export type NotifyKind = 'info' | 'important';

/**
 * Audio galangan (brief §5, opsional M5): ambience pelabuhan dari noise tersaring + dentang logam
 * sesekali, dan bunyi notifikasi. Semuanya disintesis; konteks audio dibuat setelah interaksi pengguna.
 */
class ShipyardAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private ambience: AudioBufferSourceNode | null = null;
  private clankTimer: number | null = null;
  private wantAmbience = false;
  private listeners = new Set<() => void>();
  muted: boolean;

  constructor() {
    this.muted = readMuted();
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    try {
      localStorage.setItem(AUDIO_MUTE_KEY, muted ? '1' : '0');
    } catch {
      // Penyimpanan tidak tersedia: tetap berlaku untuk sesi ini.
    }
    if (this.master && this.ctx)
      this.master.gain.setValueAtTime(muted ? 0 : 1, this.ctx.currentTime);
    if (!muted) this.ensureContext();
    for (const l of this.listeners) l();
  }

  /** Mulai/hentikan ambience (dipanggil saat masuk/keluar game). */
  setAmbience(on: boolean): void {
    this.wantAmbience = on;
    if (!on) {
      this.stopAmbience();
      return;
    }
    if (this.ctx) this.startAmbience();
  }

  /** Dipanggil pada interaksi pengguna pertama (kebijakan autoplay browser). */
  unlock(): void {
    if (this.muted) return;
    this.ensureContext();
  }

  notify(kind: NotifyKind): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || this.muted) return;
    const notes = kind === 'important' ? [660, 880] : [880];
    notes.forEach((freq, i) => {
      const start = ctx.currentTime + i * 0.12;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(NOTIFY_GAIN, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.25);
      osc.connect(gain).connect(master);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  }

  private ensureContext(): void {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext as typeof AudioContext | undefined;
    if (!Ctx) return;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 1;
    this.master.connect(this.ctx.destination);
    if (this.wantAmbience) this.startAmbience();
  }

  private startAmbience(): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || this.ambience) return;
    // Brown noise 4 detik yang diulang → deru angin/laut di kejauhan.
    const length = ctx.sampleRate * 4;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      data[i] = last * 3.5;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = AMBIENCE_LOWPASS_HZ;
    const gain = ctx.createGain();
    gain.gain.value = AMBIENCE_GAIN;
    source.connect(filter).connect(gain).connect(master);
    source.start();
    this.ambience = source;
    this.scheduleClank();
  }

  private scheduleClank(): void {
    const delay =
      CLANK_INTERVAL_S.min + Math.random() * (CLANK_INTERVAL_S.max - CLANK_INTERVAL_S.min);
    this.clankTimer = window.setTimeout(() => {
      this.clank();
      this.scheduleClank();
    }, delay * 1000);
  }

  private clank(): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || this.muted) return;
    const start = ctx.currentTime;
    for (const freq of [523, 1307, 2011]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq * (0.9 + Math.random() * 0.2);
      gain.gain.setValueAtTime(CLANK_GAIN, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.6);
      osc.connect(gain).connect(master);
      osc.start(start);
      osc.stop(start + 0.65);
    }
  }

  private stopAmbience(): void {
    this.ambience?.stop();
    this.ambience = null;
    if (this.clankTimer !== null) window.clearTimeout(this.clankTimer);
    this.clankTimer = null;
  }
}

function readMuted(): boolean {
  try {
    return localStorage.getItem(AUDIO_MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export const audio = new ShipyardAudio();
