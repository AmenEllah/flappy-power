import type { PowerId } from '../core/config';
import type { SimEvent } from '../core/sim';
import { BOSS_SONG, type Song, SONGS } from './songs';

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
const degree = (s: Song, d: number) => {
  const n = s.scale.length;
  return s.root + s.scale[((d % n) + n) % n]! + 12 * Math.floor(d / n);
};

interface Tone {
  type?: OscillatorType;
  f: number;
  to?: number;
  t?: number;
  dur: number;
  gain: number;
  attack?: number;
  /** Lowpass start and end. */
  cut?: number;
  cutTo?: number;
  detune?: number;
  vibrato?: number;
  bus?: AudioNode;
  echo?: number;
}

/** Everything you hear is synthesised here. There are no audio files. */
export class Audio {
  private ctx: AudioContext | null = null;
  private music!: GainNode;
  private musicTone!: BiquadFilterNode;
  private sfx!: GainNode;
  private echo!: GainNode;
  private noise!: AudioBuffer;
  private timer = 0;
  private step = 0;
  private nextAt = 0;
  private song: Song = SONGS[0]!;
  private wanted: Song = SONGS[0]!;
  private intensity = 0;
  private slow = false;
  private hidden = false;
  private volumes = { music: 0.7, sfx: 0.9 };

  /** Browsers only allow sound after a tap, so call this from input handlers. */
  unlock() {
    if (!this.ctx) {
      try {
        this.build();
      } catch {
        this.ctx = null;
        return;
      }
    }
    if (this.ctx!.state !== 'running' && !this.hidden) void this.ctx!.resume();
  }

  private build() {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const c = (this.ctx = new AC({ latencyHint: 'interactive' }));
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 5;
    comp.connect(c.destination);
    this.music = c.createGain();
    this.musicTone = c.createBiquadFilter();
    this.musicTone.type = 'lowpass';
    this.musicTone.frequency.value = 18000;
    this.music.connect(this.musicTone).connect(comp);
    this.sfx = c.createGain();
    this.sfx.connect(comp);

    const len = c.sampleRate;
    this.noise = c.createBuffer(1, len, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    // A small hall made from fading noise.
    const ir = c.createBuffer(2, c.sampleRate * 1.8, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const x = ir.getChannelData(ch);
      for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length) ** 3.2;
    }
    const hall = c.createConvolver();
    hall.buffer = ir;
    this.echo = c.createGain();
    this.echo.gain.value = 0.7;
    this.echo.connect(hall).connect(this.musicTone);
    this.setVolumes(this.volumes.music, this.volumes.sfx);
    this.nextAt = c.currentTime + 0.08;
    this.timer = window.setInterval(() => this.schedule(), 25);
  }

  setVolumes(music: number, sfx: number) {
    this.volumes = { music, sfx };
    if (!this.ctx) return;
    this.music.gain.setTargetAtTime(music * 0.62, this.ctx.currentTime, 0.05);
    this.sfx.gain.setTargetAtTime(sfx * 0.85, this.ctx.currentTime, 0.02);
  }
  setHidden(hidden: boolean) {
    this.hidden = hidden;
    if (!this.ctx) return;
    if (hidden) void this.ctx.suspend();
    else void this.ctx.resume();
  }

  /** Which music to play. Changes land on the next bar. */
  scene(world: number, boss: boolean, intensity: number) {
    this.wanted = boss ? BOSS_SONG : SONGS[world % SONGS.length]!;
    this.intensity = intensity;
  }
  setSlow(on: boolean) {
    if (on === this.slow) return;
    this.slow = on;
    this.muffle(on ? 900 : 18000, 0.12);
  }
  muffle(freq: number, time = 0.2) {
    if (this.ctx) this.musicTone.frequency.setTargetAtTime(freq, this.ctx.currentTime, time);
  }
  private duck(amount: number, time: number) {
    if (!this.ctx) return;
    const g = this.music.gain;
    const t = this.ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(this.volumes.music * 0.62 * amount, t, 0.015);
    g.setTargetAtTime(this.volumes.music * 0.62, t + time, 0.18);
  }

  // ---------------------------------------------------------------- instruments

  private tone(o: Tone) {
    const c = this.ctx!;
    const t = o.t ?? c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = o.type ?? 'sine';
    osc.frequency.setValueAtTime(o.f, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + o.dur);
    if (o.detune) osc.detune.value = o.detune;
    if (o.vibrato) {
      const v = c.createOscillator();
      const vg = c.createGain();
      v.frequency.value = 5.5;
      vg.gain.setValueAtTime(0, t);
      vg.gain.linearRampToValueAtTime(o.vibrato, t + 0.25);
      v.connect(vg).connect(osc.frequency);
      v.start(t);
      v.stop(t + o.dur + 0.05);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.gain), t + (o.attack ?? 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    let last: AudioNode = osc;
    if (o.cut) {
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.Q.value = 2;
      f.frequency.setValueAtTime(o.cut, t);
      if (o.cutTo) f.frequency.exponentialRampToValueAtTime(o.cutTo, t + o.dur);
      last = osc.connect(f);
    }
    last.connect(g).connect(o.bus ?? this.sfx);
    if (o.echo) {
      const e = c.createGain();
      e.gain.value = o.echo;
      g.connect(e).connect(this.echo);
    }
    osc.start(t);
    osc.stop(t + o.dur + 0.05);
  }
  private hiss(o: { t?: number; dur: number; gain: number; type?: BiquadFilterType; f: number; to?: number; q?: number; bus?: AudioNode }) {
    const c = this.ctx!;
    const t = o.t ?? c.currentTime;
    const s = c.createBufferSource();
    s.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = o.type ?? 'bandpass';
    f.Q.value = o.q ?? 1;
    f.frequency.setValueAtTime(o.f, t);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + o.dur);
    const g = c.createGain();
    g.gain.setValueAtTime(o.gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    s.connect(f).connect(g).connect(o.bus ?? this.sfx);
    s.start(t, Math.random() * 0.5);
    s.stop(t + o.dur + 0.02);
  }

  private lead(s: Song, midi: number, t: number, len: number) {
    const bus = this.music;
    const f = hz(midi);
    const e = s.echo;
    switch (s.lead) {
      case 'marimba': this.tone({ f: f * 2, t, dur: 0.45, gain: 0.13, bus, echo: e }); this.tone({ f: f * 8, t, dur: 0.08, gain: 0.035, bus }); break;
      case 'whistle': this.tone({ f: f * 2, t, dur: len * 1.15, gain: 0.075, attack: 0.05, vibrato: 7, bus, echo: e }); break;
      case 'saw': for (const d of [-9, 9]) this.tone({ type: 'sawtooth', f, t, dur: len * 1.1, gain: 0.04, attack: 0.012, detune: d, cut: 3600, cutTo: 900, bus, echo: e }); break;
      case 'bell': this.tone({ f: f * 2, t, dur: 1.1, gain: 0.075, bus, echo: e }); this.tone({ f: f * 5.4, t, dur: 0.4, gain: 0.018, bus, echo: e }); break;
      case 'brass': for (const d of [-6, 6]) this.tone({ type: 'sawtooth', f: f * 2, t, dur: len * 0.95, gain: 0.034, attack: 0.025, detune: d, cut: 900, cutTo: 2600, bus, echo: e }); break;
      case 'glass': this.tone({ type: 'triangle', f: f * 2, t, dur: 1.5, gain: 0.06, attack: 0.04, bus, echo: e }); this.tone({ f: f * 6.01, t, dur: 0.9, gain: 0.012, attack: 0.03, bus, echo: e }); break;
    }
  }
  private pluck(s: Song, midi: number, t: number) {
    const bus = this.music;
    const f = hz(midi);
    switch (s.pluck) {
      case 'uke': this.tone({ type: 'triangle', f, t, dur: 0.22, gain: 0.055, cut: 3200, cutTo: 700, bus }); break;
      case 'twang': this.tone({ type: 'sawtooth', f, t, dur: 0.3, gain: 0.03, cut: 2600, cutTo: 350, bus, echo: 0.2 }); break;
      case 'synth': this.tone({ type: 'square', f, t, dur: 0.14, gain: 0.022, cut: 2600, cutTo: 500, bus, echo: 0.25 }); break;
      case 'ice': this.tone({ f: f * 2, t, dur: 0.5, gain: 0.03, bus, echo: 0.4 }); break;
      case 'dark': this.tone({ type: 'sawtooth', f: f / 2, t, dur: 0.13, gain: 0.034, cut: 1100, cutTo: 200, bus }); break;
      case 'space': this.tone({ type: 'triangle', f: f * 2, t, dur: 0.35, gain: 0.022, bus, echo: 0.6 }); break;
    }
  }

  private schedule() {
    const c = this.ctx!;
    if (c.state !== 'running') return;
    if (this.nextAt < c.currentTime - 0.3) this.nextAt = c.currentTime + 0.05;
    while (this.nextAt < c.currentTime + 0.14) {
      if (this.step % 16 === 0 && this.song !== this.wanted) {
        this.song = this.wanted;
        this.step = 0;
      }
      if (this.volumes.music > 0) this.play(this.step, this.nextAt);
      this.nextAt += 60 / this.song.bpm / 4 / (this.slow ? 0.75 : 1);
      this.step = (this.step + 1) % 128;
    }
  }

  private play(step: number, t: number) {
    const s = this.song;
    const bus = this.music;
    const six = 60 / s.bpm / 4;
    const k = step % 16;
    const chord = s.chords[Math.floor(step / 16) % 4]!;
    const level = s === BOSS_SONG ? 3 : this.intensity;

    if (k === 0 && s.pad > 0) {
      for (const n of [0, 2, 4]) for (const d of [-7, 7]) this.tone({ type: 'sawtooth', f: hz(degree(s, chord + n)), t, dur: six * 17, gain: 0.012 * s.pad, attack: six * 3, detune: d, cut: 900, bus, echo: 0.3 });
    }
    const a = s.arp[k];
    if (a != null) this.pluck(s, degree(s, chord + a * 2), t);
    if (level >= 1 && s.bass[k] === 'x') this.tone({ type: s.lead === 'marimba' ? 'triangle' : 'sawtooth', f: hz(degree(s, chord) - (s.root > 58 ? 24 : 12)), t, dur: six * 1.7, gain: 0.12, cut: 620, cutTo: 160, bus });
    if (level >= 1) {
      if (s.kick[k] === 'x') this.tone({ f: 150, to: 44, t, dur: 0.17, gain: 0.3, attack: 0.002, bus });
      if (s.snare[k] === 'x') {
        this.hiss({ t, dur: 0.13, gain: 0.1, type: 'highpass', f: 1500, bus });
        this.tone({ type: 'triangle', f: 220, to: 130, t, dur: 0.09, gain: 0.08, bus });
      }
    }
    if (level >= 2 && s.hat[k] === 'x') this.hiss({ t, dur: 0.035, gain: 0.035, type: 'highpass', f: 7500, bus });
    // The tune plays on the second half of the loop at first, then all the time.
    if (step % 2 === 0 && (level >= 2 || step >= 64)) {
      const i = (step / 2) % 32;
      const n = s.tune[i];
      if (n != null) {
        let len = 1;
        while (len < 4 && s.tune[(i + len) % 32] === null) len += 1;
        this.lead(s, degree(s, n) - (s.root > 58 ? 12 : 0), t, len * six * 2);
      }
    }
  }

  // ---------------------------------------------------------------- effects

  private chime(notes: number[], gap: number, gain: number, type: OscillatorType = 'triangle', dur = 0.22, transpose = 0) {
    const t = this.ctx!.currentTime;
    notes.forEach((n, i) => this.tone({ type, f: hz(n + transpose), t: t + i * gap, dur, gain, echo: 0.2 }));
  }

  ui(kind: 'tap' | 'buy' | 'no' | 'open') {
    if (!this.ctx) return;
    if (kind === 'tap') this.tone({ type: 'triangle', f: 520, to: 780, dur: 0.07, gain: 0.12 });
    else if (kind === 'open') this.tone({ type: 'triangle', f: 380, to: 620, dur: 0.1, gain: 0.1 });
    else if (kind === 'no') this.chime([52, 47], 0.09, 0.09, 'square', 0.1);
    else this.chime([72, 76, 79, 84, 88], 0.055, 0.12);
  }
  fanfare() { if (this.ctx) this.chime([67, 72, 76, 79, 84], 0.09, 0.14, 'triangle', 0.4); }
  toast() { if (this.ctx) this.chime([76, 83], 0.08, 0.1); }

  event(e: SimEvent) {
    if (!this.ctx) return;
    const key = this.song.root % 12;
    switch (e.type) {
      case 'flap':
        this.hiss({ dur: 0.09, gain: 0.13, f: 700, to: 1900, q: 0.8 });
        this.tone({ type: 'triangle', f: 330, to: 560, dur: 0.075, gain: 0.07 });
        break;
      case 'gate': this.tone({ f: hz(72 + key + [0, 2, 4, 7, 9][e.combo % 5]!), dur: 0.16, gain: 0.1, echo: 0.1 }); break;
      case 'near':
        this.hiss({ dur: 0.16, gain: 0.14, f: 900, to: 4200, q: 2 });
        this.chime([84, 91], 0.045, 0.07, 'sine', 0.14, key);
        break;
      case 'combo': this.chime([72, 76, 79, 84], 0.06, 0.12, 'triangle', 0.25, key + e.mult - 2); this.duck(0.55, 0.3); break;
      case 'coin': {
        const n = 79 + key + [0, 2, 4, 7, 9, 12, 14, 16, 19, 21][Math.min(9, e.streak)]!;
        this.tone({ type: 'square', f: hz(n), dur: 0.06, gain: 0.035 });
        this.tone({ type: 'square', f: hz(n + 5), t: this.ctx.currentTime + 0.05, dur: 0.15, gain: 0.035 });
        break;
      }
      case 'orb': this.power(e.power); this.duck(0.6, 0.35); break;
      case 'cell': this.tone({ type: 'sawtooth', f: 220, to: 880, dur: 0.2, gain: 0.07, cut: 2600 }); this.chime([76, 88], 0.07, 0.08); break;
      case 'expire': this.tone({ type: 'triangle', f: 620, to: 300, dur: 0.18, gain: 0.07 }); break;
      case 'powerFull': this.chime([64, 71, 76, 83], 0.05, 0.1, 'sawtooth', 0.22); break;
      case 'dash':
        this.hiss({ dur: 0.6, gain: 0.3, f: 300, to: 5000, q: 0.7 });
        this.tone({ type: 'sawtooth', f: 90, to: 420, dur: 0.45, gain: 0.13, cut: 700, cutTo: 4000 });
        this.duck(0.5, 0.5);
        break;
      case 'smash':
        this.hiss({ dur: 0.35, gain: 0.42, type: 'lowpass', f: 2400, to: 200 });
        this.tone({ f: 120, to: 38, dur: 0.28, gain: 0.4, attack: 0.002 });
        for (let i = 0; i < 4; i++) this.tone({ type: 'triangle', f: 900 + Math.random() * 1800, t: this.ctx.currentTime + 0.03 + Math.random() * 0.18, dur: 0.06, gain: 0.05 });
        break;
      case 'pop': this.tone({ type: 'square', f: 760, to: 190, dur: 0.1, gain: 0.07 }); this.hiss({ dur: 0.1, gain: 0.12, f: 2500 }); break;
      case 'shieldBreak':
        this.hiss({ dur: 0.4, gain: 0.25, type: 'highpass', f: 2600 });
        for (let i = 0; i < 6; i++) this.tone({ f: 1400 + Math.random() * 2400, t: this.ctx.currentTime + i * 0.025, dur: 0.18, gain: 0.05, echo: 0.3 });
        this.duck(0.4, 0.4);
        break;
      case 'bossIn': {
        const t = this.ctx.currentTime;
        for (let i = 0; i < 3; i++) for (const d of [-8, 8]) this.tone({ type: 'sawtooth', f: hz(45), to: hz(46), t: t + i * 0.42, dur: 0.34, gain: 0.1, detune: d, cut: 700, cutTo: 1800, echo: 0.4 });
        this.duck(0.3, 1.2);
        break;
      }
      case 'bossShoot': this.tone({ type: 'square', f: 420, to: 110, dur: 0.2, gain: 0.09, cut: 1800 }); this.hiss({ dur: 0.12, gain: 0.12, f: 900 }); break;
      case 'bossHit':
        this.tone({ f: 170, to: 34, dur: 0.45, gain: 0.55, attack: 0.002 });
        this.hiss({ dur: 0.4, gain: 0.4, type: 'lowpass', f: 3800, to: 160 });
        this.tone({ type: 'sawtooth', f: 700, to: 160, dur: 0.35, gain: 0.1, cut: 2200 });
        this.duck(0.25, 0.5);
        break;
      case 'bossDown': this.chime([60, 64, 67, 72, 76, 79, 84], 0.085, 0.15, 'triangle', 0.55); this.duck(0.3, 1.4); break;
      case 'death':
        this.tone({ f: 200, to: 40, dur: 0.3, gain: 0.5, attack: 0.002 });
        this.hiss({ dur: 0.22, gain: 0.4, type: 'lowpass', f: 2600, to: 240 });
        this.chime([67, 63, 60, 55], 0.12, 0.09, 'triangle', 0.24);
        break;
      case 'revive': this.chime([60, 67, 72, 76, 84], 0.07, 0.13); this.hiss({ dur: 0.6, gain: 0.12, f: 500, to: 5000 }); break;
    }
  }
  private power(p: PowerId) {
    const motif: Record<PowerId, number[]> = {
      shield: [69, 74, 81], slow: [76, 71, 64], bonus: [76, 83, 88], shrink: [74, 79, 86], magnet: [67, 72, 76, 72], ghost: [64, 71, 70, 77], double: [72, 72, 79, 84], rocket: [60, 67, 72, 79, 84],
    };
    this.chime(motif[p], 0.065, 0.12, p === 'ghost' ? 'sine' : 'triangle', 0.26);
    if (p === 'rocket') this.hiss({ dur: 1.6, gain: 0.26, type: 'lowpass', f: 400, to: 2600 });
  }
  dispose() { clearInterval(this.timer); }
}
