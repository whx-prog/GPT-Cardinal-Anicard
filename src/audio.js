// Skyreach • Original score in 6/8. All voices, room responses and effects are
// synthesized locally. The context is only opened from the first user gesture.
const TAU = Math.PI * 2;
const random = (lo, hi) => lo + (hi - lo) * Math.random();
const clamp = v => Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 1;
const hz = key => 440 * 2 ** ((key - 69) / 12);

// Each voicing has its own bass line, inner strings and harp spelling.
const VOICE = {
  D: [38, 50, 57, 62, 66], Ds: [38, 50, 57, 64, 66],
  F: [42, 50, 57, 62, 69], A: [33, 52, 57, 61, 64],
  As: [33, 52, 57, 62, 64], C: [37, 52, 57, 61, 69],
  B: [35, 54, 59, 62, 66], B7: [35, 50, 57, 59, 66],
  G: [31, 50, 55, 59, 66], G6: [31, 50, 55, 59, 64],
  E: [40, 52, 55, 59, 62], E9: [40, 52, 55, 59, 66],
  Q: [42, 49, 58, 61, 64], Qs: [42, 49, 54, 59, 61],
  N: [36, 48, 55, 60, 64], H: [30, 54, 58, 61, 66],
  L: [35, 47, 54, 59, 62], J: [31, 50, 55, 59, 62],
};
// [chord, pitch, eighth notes, ...]. Pitch 0 is a rest.
const THEME = [
  ['Ds', 69,2, 66,1, 64,2, 62,1], ['C', 64,4, 61,1, 64,1],
  ['B', 66,3, 69,1, 71,2], ['G', 67,4, 0,1, 66,1],
  ['F', 62,2, 66,1, 69,2, 71,1], ['E', 67,2, 66,1, 64,2, 62,1],
  ['As', 64,3, 69,2, 67,1], ['D', 66,4, 0,2],
];
const HILLS = [
  ['B', 0,1, 66,1, 69,1, 71,2, 73,1], ['G', 74,3, 71,2, 69,1],
  ['D', 66,1, 69,1, 74,1, 76,2, 74,1], ['A', 73,4, 0,2],
  ['E9', 71,2, 69,1, 67,2, 66,1], ['B7', 66,3, 62,2, 64,1],
  ['G6', 67,2, 66,1, 64,2, 62,1], ['A', 61,3, 64,2, 0,1],
];
const SKY = [
  ['D', 74,3, 69,2, 66,1], ['G', 71,4, 69,1, 67,1],
  ['B', 66,2, 69,1, 71,1, 73,1, 74,1], ['C', 76,4, 0,2],
  ['F', 78,2, 76,1, 74,2, 69,1], ['G6', 71,3, 67,2, 69,1],
  ['As', 69,2, 71,1, 73,2, 76,1], ['D', 74,5, 0,1],
];
const VALLEY = [
  ['G', 0,4, 62,1, 66,1], ['Ds', 64,2, 62,1, 57,2, 0,1],
  ['E9'], ['B7', 66,2, 62,1, 59,3],
  ['G6'], ['F', 0,2, 57,1, 62,3], ['E', 59,4, 0,2], ['As'],
];
const CHASE = [
  ['L', 59,2, 62,1, 66,2, 64,1], ['J', 62,4, 0,2],
  ['E', 59,1, 64,1, 66,1, 67,2, 66,1], ['Q', 61,3, 58,2, 0,1],
  ['B', 66,2, 69,1, 71,3], ['G', 71,2, 69,1, 67,2, 66,1],
  ['A', 69,3, 64,3], ['Qs', 66,4, 0,2],
];
const STORM = [
  ['L', 59,3, 54,2, 59,1], ['N', 60,4, 55,2],
  ['J', 59,2, 62,1, 67,3], ['H', 66,4, 0,2],
  ['L', 59,1, 62,1, 66,1, 71,2, 69,1], ['E', 67,2, 66,1, 64,3],
  ['N', 67,1, 69,1, 71,1, 72,3], ['Q', 70,4, 0,2],
];
// The tower score moves through a B pedal, a Phrygian inflection and a
// distant D resolution. Each part leaves space for the chamber echoes.
const NAVE = [
  ['L', 0,2, 66,1, 62,3], ['B', 59,4, 0,2],
  ['N', 60,2, 64,2, 67,2], ['L', 66,4, 0,2],
  ['J', 0,1, 59,3, 62,2], ['E', 64,3, 59,2, 0,1],
  ['Qs', 61,3, 59,2, 58,1], ['L', 59,5, 0,1],
];
const WELL = [
  ['E9', 0,3, 71,1, 67,2], ['B7', 66,4, 0,2],
  ['G6', 64,2, 67,1, 71,2, 69,1], ['As', 64,3, 62,3],
  ['F', 62,3, 66,1, 69,2], ['C', 73,3, 69,2, 0,1],
  ['E', 71,2, 67,1, 64,2, 62,1], ['Q', 61,5, 0,1],
];
const ASH = [
  ['L'], ['N', 0,2, 60,3, 55,1],
  ['L', 54,4, 0,2], ['B7'],
  ['J', 0,3, 59,1, 62,2], ['E', 64,5, 0,1],
  ['Qs'], ['H', 58,4, 0,2],
];
const LANTERN = [
  ['J', 67,3, 71,2, 74,1], ['D', 69,3, 66,2, 0,1],
  ['E', 67,2, 64,2, 62,2], ['B', 59,4, 0,2],
  ['N', 64,2, 67,1, 72,3], ['G6', 71,3, 67,3],
  ['Qs', 66,3, 61,2, 59,1], ['Q', 58,4, 0,2],
];
const SCORE = {
  title:   { beat: .353, form: [THEME, HILLS, SKY, VALLEY] },
  field:   { beat: .315, form: [VALLEY, THEME, HILLS, SKY, THEME, VALLEY] },
  vault:   { beat: .419, form: [NAVE, ASH, WELL, NAVE, LANTERN, ASH] },
  battle:  { beat: .206, form: [CHASE, HILLS, CHASE, STORM] },
  boss:    { beat: .187, form: [STORM, CHASE, STORM, HILLS] },
  victory: { beat: .343, form: [SKY, THEME, VALLEY] },
};

function harmonicWave(ctx, partials) {
  return ctx.createPeriodicWave(new Float32Array(partials.length + 1),
    Float32Array.from([0, ...partials]));
}

// A short stereo string ensemble sample. Individual desks have slightly
// different tuning and vibrato. All oscillators complete whole cycles so
// that long, low, sustained notes can loop without crossfade artifacts.
function strings(ctx) {
  const sr = 24000, length = sr * 3, size = 4096;
  const sample = ctx.createBuffer(2, length, sr);
  const table = new Float32Array(size);
  const partials = [1,.59,.37,.26,.23,.103,.11,.083,.064,.09,.042,.05,.027,.02,.021,.02,.015,.012,.01];
  for (let i = 0; i < size; i++) {
    for (let n = 0; n < partials.length; n++) {
      table[i] += Math.sin(TAU * i / size * (n + 1) + n * n * .73) * partials[n];
    }
  }
  const left = sample.getChannelData(0);
  const right = sample.getChannelData(1);
  const sine = new Float32Array(size);
  for (let i = 0; i < size; i++) sine[i] = Math.sin(TAU * i / size);
  for (let j = 0; j < 10; j++) {
    const base = [658,662,663,657,661,659,664,656,660,660][j];
    const l = j % 2 === 0 ? 1 : .37, r = j % 2 === 0 ? .37 : 1;
    const fast = (14 + j % 5) * size / length, slow = (2 + j % 4) * size / length;
    const fastPhase = j * 3.82 * size / TAU, slowPhase = j * 1.47 * size / TAU;
    const scale = size / TAU, key = size * base / length;
    for (let i = 0; i < length; i++) {
      const bend = .21 * sine[(i * fast + fastPhase) & (size - 1)]
        + .4 * sine[(i * slow + slowPhase) & (size - 1)];
      const idx = (i * key + (bend + j * 1.23) * scale) & (size - 1);
      const value = table[idx] * .105;
      left[i] += value * l;
      right[i] += value * r;
    }
  }
  return sample;
}

// Early reflections followed by a progressively darker diffuse tail.
function chamber(ctx) {
  const sr = ctx.sampleRate;
  const b = ctx.createBuffer(2, Math.ceil(sr * 2.14), sr);
  for (let c = 0; c < 2; c++) {
    const data = b.getChannelData(c);
    let last = 0;
    for (let i = Math.floor(.026 * sr); i < data.length; i++) {
      const t = i / sr;
      last += (Math.random() * 2 - 1 - last) * (.42 / (1 + t * 1.9));
      data[i] = last * Math.exp(-3.32 * t) * Math.min(1, (t - .026) * 23);
    }
    for (const at of [.019,.031,.047,.054,.083,.116]) {
      data[Math.floor((at + random(0,.008)) * sr)] += random(.7,1.9);
    }
  }
  return b;
}

export class Soundscape {
  constructor() {
    this.ctx = null;
    this.mode = 'title';
    this.volume = .86;
    this.music = .86;
    this.town = false;
    this.speed = 0;
    this.oldTracks = [];
    this.fieldBar = 0;
    this.vaultBar = 0;
    this.indoor = false;
    this.foot = 1;
  }

  start() {
    const Engine = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Engine) return;
    if (!this.ctx) {
      const c = this.ctx = new Engine({ latencyHint: 'interactive' });
      const compressor = c.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 10;
      compressor.ratio.value = 5;
      compressor.attack.value = .004;
      compressor.release.value = .175;
      compressor.connect(c.destination);
      this.master = this._gain(compressor, this.volume);
      this.score = this._gain(this.master, this.music * .61);
      this.fx = this._gain(this.master, .85);
      this.outdoor = this._gain(this.master, .93);

      const hall = c.createConvolver();
      hall.buffer = chamber(c);
      hall.connect(this._gain(this.master, .70));
      this.musicSend = this._gain(hall, .44);
      this.fxSend = this._gain(hall, .23);
      this.ambientSend = this._gain(hall, .15);
      this.score.connect(this.musicSend);
      this.fx.connect(this.fxSend);
      this.outdoor.connect(this.ambientSend);
      this.reflections = this._gain(null, 0);
      this.fx.connect(this.reflections);
      this.outdoor.connect(this.reflections);
      for (const [delay,pan,level] of [[.091,-.73,.17],[.189,.61,.11]]) {
        const tap = c.createDelay(.4);
        tap.delayTime.value = delay;
        this.reflections.connect(tap);
        const stereo = c.createStereoPanner();
        stereo.pan.value = pan;
        stereo.connect(this._gain(this.master, level));
        tap.connect(this._filter(stereo, 'lowpass', 2150, -.75));
      }
      this.waves = {
        reed: harmonicWave(c, [1,.21,.119,.041,.024,.008,.004]),
        horn: harmonicWave(c, [.77,1,.52,.36,.25,.12,.085,.063,.03,.019,.017]),
        harp: harmonicWave(c, [1,.49,.18,.021,.071,.021,.03,.007,.013,.007]),
        growl: harmonicWave(c, [.7,.56,.79,.19,.21,.15,.32,.34,.13,.073,.17,.09,.03]),
        choir: harmonicWave(c, [1,.41,.54,.26,.166,.185,.141,.067,.021,.008,.013,.009,.007]),
      };
      this.bows = strings(c);
      this.white = c.createBuffer(1, 3 * 24000, 24000);
      const data = this.white.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this._beginTrack();
      this._atmosphere();
      this._room();
      this._pump();
      this.clock = setInterval(() => this._pump(), 95);
      this.visibility = () => {
        if (c.state === 'closed') return;
        if (document.hidden) c.suspend().catch(() => {});
        else c.resume().catch(() => {});
      };
      globalThis.document?.addEventListener('visibilitychange', this.visibility);
    }
    if (this.ctx.state !== 'running') return this.ctx.resume().catch(() => {});
  }

  dispose() {
    clearInterval(this.clock);
    if (this.visibility) globalThis.document?.removeEventListener('visibilitychange', this.visibility);
    if (this.ctx && this.ctx.state !== 'closed') this.ctx.close().catch(() => {});
    this.ctx = null;
    this.track = null;
    this.oldTracks = [];
  }

  setVolume(value) {
    this.volume = clamp(value);
    if (this.ctx) this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, .025);
  }

  setMusic(value) {
    this.music = clamp(value);
    if (this.ctx) this.score.gain.setTargetAtTime(this.music * .61, this.ctx.currentTime, .025);
  }

  setMode(mode) {
    if (this.mode === mode || !Object.prototype.hasOwnProperty.call(SCORE, mode)) return;
    if (this.ctx && this.mode === 'field') this.fieldBar = Math.ceil(this.step / 24) * 4;
    if (this.ctx && this.mode === 'vault') this.vaultBar = Math.ceil(this.step / 24) * 4;
    this.mode = mode;
    if (mode === 'vault') this.indoor = true;
    if (mode === 'field' || mode === 'title') this.indoor = false;
    if (this.ctx) {
      this._room();
      this._beginTrack();
      this._pump();
    }
  }

  update(dt, info = {}) {
    this.town = !!info.town;
    if (info.vault !== undefined && this.indoor !== !!info.vault) {
      this.indoor = !!info.vault;
      if (this.ctx) this._room();
    }
    this.speed = Number.isFinite(info.speed) ? Math.abs(info.speed) : 0;
    if (this.ctx && this.ctx.state === 'running' && this.next < this.ctx.currentTime + .18) this._pump();
  }

  _room() {
    const t = this.ctx.currentTime;
    this.musicSend.gain.setTargetAtTime(this.indoor ? .77 : .44, t, .46);
    this.fxSend.gain.setTargetAtTime(this.indoor ? .56 : .23, t, .35);
    this.ambientSend.gain.setTargetAtTime(this.indoor ? .46 : .15, t, .41);
    this.reflections.gain.setTargetAtTime(this.indoor ? 1 : 0, t, .29);
    this.nextAir = t;
  }

  _gain(target, value = 1) {
    const g = this.ctx.createGain();
    g.gain.value = value;
    if (target) g.connect(target);
    return g;
  }

  _filter(target, type, frequency, q = .7) {
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = frequency;
    f.Q.value = q;
    f.connect(target);
    return f;
  }

  _envelope(out, t, level, attack, hold, release, pan) {
    if (pan && this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = pan;
      p.connect(out);
      out = p;
    }
    const e = this._gain(out, 0);
    const peak = t + attack;
    const v = Math.max(.00001, level);
    e.gain.setValueAtTime(0, t);
    e.gain.linearRampToValueAtTime(v, peak);
    if (hold) e.gain.linearRampToValueAtTime(v * .89, peak + hold);
    e.gain.exponentialRampToValueAtTime(v * .001, peak + hold + release);
    return e;
  }

  _tone(out, t, type, start, end, volume, attack, hold, release, pan = 0, sweep) {
    const osc = this.ctx.createOscillator();
    if (this.waves[type]) osc.setPeriodicWave(this.waves[type]);
    else osc.type = type;
    osc.frequency.setValueAtTime(start, t);
    if (end !== start) osc.frequency.exponentialRampToValueAtTime(end, t + (sweep || (attack + hold + release) * .63));
    osc.connect(this._envelope(out, t, volume, attack, hold, release, pan));
    osc.start(t);
    osc.stop(t + attack + hold + release + .008);
    return osc;
  }

  _noise(out, t, type, start, end, q, volume, attack, hold, release, pan = 0) {
    const e = this._envelope(out, t, volume, attack, hold, release, pan);
    const f = this._filter(e, type, start, q);
    if (end !== start) {
      f.frequency.setValueAtTime(start, t);
      f.frequency.exponentialRampToValueAtTime(end, t + attack + hold + release * .45);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = this.white;
    src.loop = true;
    src.connect(f);
    src.start(t, Math.random() * 2.8);
    src.stop(t + attack + hold + release + .008);
    return f;
  }

  _vibrato(param, t, rate, cents, duration, delay = .05) {
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = rate;
    const depth = this._gain(param, 0);
    depth.gain.setValueAtTime(0, t);
    depth.gain.linearRampToValueAtTime(cents, t + delay);
    lfo.connect(depth);
    lfo.start(t);
    lfo.stop(t + duration);
  }

  _beginTrack() {
    const t = this.ctx.currentTime;
    this.battle = this.mode === 'boss' || this.mode === 'battle';
    if (this.track) {
      this.track.gain.setTargetAtTime(0, t, this.battle ? .108 : .26);
      this.oldTracks.push({ track: this.track, expires: t + 2.4 });
    }
    this.track = this._gain(this.score, .001);
    this.track.gain.setTargetAtTime(1, t, this.battle || this.mode === 'victory' ? .032 : .34);
    this.step = this.mode === 'field' ? this.fieldBar * 6 : this.mode === 'vault' ? this.vaultBar * 6 : 0;
    this.next = t + .026;
  }

  _pump() {
    const t = this.ctx.currentTime;
    if (this.next < t - .08) this.next = t + .01;
    const score = SCORE[this.mode];
    while (this.next < t + .40) {
      const section = Math.floor(this.step / 48) % score.form.length;
      const bar = Math.floor(this.step / 6) % 8;
      if (this.music > 0 && this.volume > 0) {
        this._scoreBeat(this.next, score.beat, score.form[section], section, bar, this.step % 6);
      }
      this.step++;
      this.next += score.beat;
    }
    while (this.oldTracks.length && this.oldTracks[0].expires < t) this.oldTracks.shift().track.disconnect();
    if (t >= this.nextAir) this._weather(t + .01);
  }

  _bow(t, note, level, duration, pan = 0, short = false) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.bows;
    src.loop = true;
    src.playbackRate.value = hz(note) / 220;
    const a = Math.min(short ? .026 : .32, duration * .27);
    const r = short ? .34 : 1.54;
    const e = this._envelope(this.track, t, level, a, duration - a, r, pan);
    if (short || note >= 55) {
      const lp = this._filter(e, 'lowpass', short ? 3200 : 1450, -.75);
      lp.frequency.setValueAtTime(short ? 3200 : 1450, t);
      lp.frequency.exponentialRampToValueAtTime(short ? 950 : 3200, t + duration);
      src.connect(lp);
    } else src.connect(e);
    src.start(t, Math.random() * 2.9);
    src.stop(t + duration + r + .01);
  }

  _pluck(out, t, note, v, pan, duration = 1.94) {
    const f = hz(note);
    this._tone(out, t, 'harp', f * 1.004, f, v, .005, .018, duration, pan, .037);
    this._tone(out, t, 'sine', f * 2.009, f * 2.004, v * .32, .004, 0, duration * .44, pan);
    this._noise(out, t, 'bandpass', f * 4, f * 2, 1.5, .23 * v, .002, 0, .073, pan);
  }

  _flute(t, note, level, duration, pan) {
    const f = hz(note);
    const a = Math.min(.099, duration * .29);
    const reed = this._tone(this.track, t, 'reed', f * .984, f, level, a,
      Math.max(.02, duration - a - .04), .48, pan, .09);
    this._vibrato(reed.detune, t, random(4.8,5.55), random(10,18), duration + .37, .39);
    this._noise(this.track, t, 'bandpass', f * 3.2, f * 2.6, 1.45, level * .22,
      a * .6, duration * .54, .47, pan);
  }

  _brass(t, note, level, duration, pan) {
    const f = hz(note);
    const lp = this._filter(this.track, 'lowpass', 525, -.81);
    lp.frequency.setValueAtTime(525, t);
    lp.frequency.exponentialRampToValueAtTime(2350, t + .07);
    lp.frequency.exponentialRampToValueAtTime(870, t + duration + .041);
    for (const n of [-.0034, .0034]) {
      const horn = this._tone(lp, t, 'horn', f * .978, f * (1 + n),
        level * .64, .062, Math.max(.015, duration - .135), .51, pan + n * 70, .059);
      this._vibrato(horn.detune, t, random(4,5), 7, duration + .48, .29);
    }
  }

  _drum(t, v, pitch, pan) {
    this._tone(this.track, t, 'sine', pitch * 2.33, pitch, v, .004, .018, 1.16, pan, .079);
    this._tone(this.track, t, 'sine', pitch * 2.89, pitch * 1.51, v * .58, .002, .01, .54, pan, .059);
    this._noise(this.track, t, 'lowpass', 2600, 200, .7, v * .86, .003, .014, .34, pan);
  }

  _chime(out, t, note, volume, duration, pan, bell = false) {
    const ratios = bell ? [1,2.012,2.407,3.16,4.14,5.49] : [1,2.009,3.017,4.12];
    const levels = [1,.52,.29,.18,.11,.064];
    const f = hz(note);
    ratios.forEach((ratio, i) => {
      const pitch = f * ratio;
      if (pitch < 12000) this._tone(out, t + .001 * i, 'sine', pitch, pitch,
        volume * levels[i], .006, .01, duration / (1 + i * .4), pan);
    });
  }

  _vaultBeat(t, beat, phrase, section, bar, step) {
    const line = phrase[bar], chord = VOICE[line[0]];
    const hush = phrase === ASH, high = phrase === LANTERN;
    const length = beat * 6;
    if (step === 0) {
      this._bow(t, chord[0], hush ? .107 : .149, length + .26, -.11);
      this._bow(t + .047, chord[1], .083, length + .09, -.4);
      const pitch = hz(chord[2] - 12);
      for (const sign of [-1,1]) {
        const voice = this._tone(this.track, t + .016, 'choir', pitch * .982,
          pitch * (1 + sign * .0041), .042, .74, length - .56, 1.88, sign * .53, .38);
        this._vibrato(voice.detune, t, random(3.3,4.9), 11, length + 2.05, 1.23);
      }
      if (high || phrase === WELL) this._bow(t + .11, chord[3], .077, length, .47);
      if (bar === 0 || (bar === 4 && high)) {
        this._chime(this.track, t, chord[1] - 12, .044, 5.74, -.38, true);
        this._drum(t, .081, 46, -.1);
      }
      let offset = 0;
      for (let i=1; i<line.length; i+=2) {
        const key = line[i], duration = line[i+1] * beat;
        if (key) {
          const at = t + offset + .039;
          const f = hz(key);
          const side = ((bar + section) % 2 ? -.19 : .19);
          const intensity = (hush ? .68 : 1) * (duration > beat ? 1 : .73);
          // A muted glass strike and a slow bowed answer on opposite sides.
          this._chime(this.track, at, key, .057 * intensity, 3.46, side);
          this._tone(this.track, at + .049, 'sine', f * 1.004, f,
            .038 * intensity, .142, duration * .47, 1.38, side, .32);
          if (duration > .72) {
            this._tone(this.track, at + .294, 'sine', f * 2, f * 2,
              .016, .071, .049, 2.16, -side * 2.9);
            if (high) this._flute(at + .073, key, .038, duration - .08, -.12);
          }
        }
        offset += duration;
      }
    }
    if ((step === 3 || (step === 5 && bar % 2 && !hush)) && (!hush || bar % 2 === 0)) {
      this._pluck(this.track, t, chord[step === 3 ? 1 : 3], .056, .5, 2.56);
    }
    if (step === 4 && (bar === 3 || bar === 7)) {
      this._noise(this.track, t, 'bandpass', 260, 910, .74, .068, beat * 1.85, 0, 1.64, -.38);
    }
  }

  _scoreBeat(time, beat, phrase, section, bar, step) {
    const t = time + random(0,.009);
    if (this.mode === 'vault') {
      this._vaultBeat(t, beat, phrase, section, bar, step);
      return;
    }
    const line = phrase[bar];
    const chord = VOICE[line[0]];
    const fight = this.battle;
    const boss = this.mode === 'boss';
    const field = this.mode === 'field';
    const grand = phrase === SKY || this.mode === 'victory';
    const quiet = phrase === VALLEY || (field && section === 4);
    const strength = (fight ? 1.03 : quiet ? .81 : grand ? 1 : .94) * (bar === 7 ? .87 : 1);
    if (step === 0) {
      // Bass and sustained divisi share a long bow across each downbeat.
      const length = beat * 6;
      this._bow(t, chord[0], .226 * strength, length + .18, -.08);
      for (let i = 1; i < 5; i++) {
        if ((i === 2 && fight) || (quiet && i === 4)) continue;
        this._bow(t + .012 * i, chord[i], strength * [.0,.139,.105,.119,.088][i],
          length + .095, [0,.47,-.58,.22,-.39][i]);
      }
      if (boss) this._brass(t, chord[0] + 12, .138, length * .81, -.14);
      if (bar === 0 && !fight && !quiet) {
        this._chime(this.track, t + .026, chord[3] + 12, .061, 4.8, .53);
      }
      if ((fight || grand) && (bar === 0 || bar === 4)) {
        this._noise(this.track, t, 'highpass', 5350, 8750, .33, .051, .014, .06, 2.21, .44);
      }
      // Lead and answer voices. Durations are written as tied eighth notes.
      let offset = 0;
      for (let i = 1; i < line.length; i += 2) {
        const key = line[i], hold = line[i + 1] * beat;
        const at = t + offset + random(.009,.037);
        const v = strength * random(.95,1.05) * (line[i + 1] > 1 ? 1 : .83);
        if (key) {
          if (fight) {
            this._brass(at, key - (phrase === HILLS ? 12 : 0), v * .161, hold, -.16);
            if (line[i + 1] > 1) this._bow(at, key, v * .164, hold * .86, .25);
          } else if (quiet || (field && this.town && phrase === THEME)) {
            this._pluck(this.track, at, key, v * .193, -.19, 3.43);
            if (line[i + 1] >= 3) this._flute(at + .085, key, v * .047, hold, .29);
          } else {
            this._flute(at, key, v * (grand ? .104 : .116), hold, -.17);
            if (grand) this._brass(at + .022, key - 12, v * .108, hold, .14);
            else if (line[i + 1] > 1) this._pluck(this.track, at, key, v * .067, .23, 2.1);
          }
        }
        offset += hold;
      }
    }
    if (fight) {
      const tone = chord[[1,2,3,1,3,2][step]];
      this._bow(t, tone, (step % 3 === 0 ? .24 : .167) * strength, beat * .44, -.37, true);
      if (boss || step % 3 === 0) this._bow(t + beat * .51, chord[1] + 12, .13, beat * .2, .38, true);
      if (step === 0 || step === 3) this._drum(t, step ? .19 : .258, step ? 77 : 56, step ? .19 : -.09);
      if (step === 2 || (step === 5 && (boss || bar % 2))) {
        this._drum(t + beat * .49, .12, 99, -.39);
      }
      if (step === 3 || (bar % 4 === 3 && step >= 4)) {
        this._noise(this.track, t, 'bandpass', 2900, 1100, .8, .119, .002, .022, .34, -.22);
      }
      if (step === 5 && bar % 4 === 3) {
        this._noise(this.track, t, 'highpass', 7800, 2800, .22, .063, beat, 0, .24, .33);
      }
    } else {
      const pattern = bar % 2 ? [1,3,4,2,3,4] : [1,2,3,4,3,2];
      if (!quiet || step === 0 || step === 3 || (bar % 2 === 1 && step === 4)) {
        const note = chord[pattern[step]] + (step === 5 && bar % 2 ? 12 : 0);
        this._pluck(this.track, t, note, [ .142,.095,.077,.113,.089,.061 ][step] * strength,
          step % 2 ? .31 : -.31);
      }
      if (grand && step % 3 === 0) this._drum(t, step ? .094 : .141, step ? 87 : 65, .09);
      if (field && this.town && !quiet) {
        if (step % 3 === 0) this._drum(t, .084, 97, -.31);
        else this._noise(this.track, t, 'highpass', 5100, 7850, .47, .015, .019, .007, .124, .38);
      }
    }
  }

  _atmosphere() {
    const layer = (type, freq, q) => {
      const node = this.ctx.createBufferSource();
      node.buffer = this.white;
      node.loop = true;
      const gain = this._gain(this.outdoor, 0);
      const filter = this._filter(gain, type, freq, q);
      node.connect(filter);
      node.start(0, random(0,2.9));
      return { gain: gain.gain, frequency: filter.frequency };
    };
    this.wind = layer('lowpass', 216, .31);
    this.leaves = layer('bandpass', 1480, .86);
    this.fountain = layer('highpass', 3300, .2);
    this.nextAir = 0;
    this.nextBird = this.ctx.currentTime + 2.8;
    this.nextTown = this.ctx.currentTime + 5.3;
    this.nextBell = this.ctx.currentTime + 23;
    this.nextDrop = this.ctx.currentTime + 2.8;
    this.nextStone = this.ctx.currentTime + 9.6;
  }

  _weather(t) {
    const gust = .78 + .22 * Math.sin(t * .82) + .24 * Math.sin(t * 1.77) + Math.min(.45, this.speed * .042);
    const bed = this.battle ? .41 : 1;
    if (this.indoor) {
      this.wind.gain.setTargetAtTime(.114 * bed, t, .53);
      this.wind.frequency.setTargetAtTime(91 + 22 * gust, t, .66);
      this.leaves.gain.setTargetAtTime(.013 * gust * bed, t, .45);
      this.leaves.frequency.setTargetAtTime(458 + 61 * gust, t, .49);
      this.fountain.gain.setTargetAtTime(.0023 * bed, t, .65);
      this.nextAir = t + .45;
      if (!this.battle && t >= this.nextDrop) {
        const f = random(560,1150), pan = random(-.78,.78);
        this._tone(this.outdoor, t, 'sine', f, f * 1.88, .033, .003, .013, .182, pan, .044);
        this._tone(this.outdoor, t + .008, 'sine', f * .52, f * .75, .019, .002, .008, .218, pan, .065);
        this._noise(this.outdoor, t, 'bandpass', 2450, 980, 1.5, .051, .003, .009, .121, pan);
        this.nextDrop = t + random(4.9,13);
      }
      if (!this.battle && t >= this.nextStone) {
        const pan = random(-.66,.66);
        this._noise(this.outdoor, t, 'lowpass', 174, 68, .5, .162, .134, .26, 2.61, pan);
        this._tone(this.outdoor, t + .1, 'sine', 61, 47, .017, .182, .11, 1.81, pan, .72);
        this.nextStone = t + random(16,31);
      }
      return;
    }
    this.wind.gain.setTargetAtTime((this.town ? .124 : .209) * gust * bed, t, .62);
    this.wind.frequency.setTargetAtTime(143 + 172 * gust, t, .48);
    this.leaves.gain.setTargetAtTime((this.town ? .021 : .048) * gust * bed, t, .45);
    this.leaves.frequency.setTargetAtTime(935 + 714 * gust, t, .53);
    this.fountain.gain.setTargetAtTime(this.town ? .011 : 0, t, .81);
    this.nextAir = t + .42;
    if (!this.battle && t >= this.nextBird) {
      const base = random(1340,2350), pan = random(-.82,.82);
      const count = 2 + Math.floor(Math.random() * 4);
      for (let i = 0; i < count; i++) {
        const f = base * random(.89,1.20);
        const start = t + i * .169 + random(0,.03);
        const chirp = this._tone(this.outdoor, start, 'sine', f * .77, f * 1.18,
          random(.008,.019), .019, .024, .157, pan, .046);
        chirp.frequency.exponentialRampToValueAtTime(f * .92, start + .132);
        this._vibrato(chirp.detune, start, 27.7, 44, .17);
      }
      this.nextBird = t + random(5.4,13.2);
    }
    if (!this.battle && this.town && t >= this.nextTown) {
      const pan = random(-.87,.87);
      for (let i = 0; i < 3; i++) {
        const at = t + i * random(.38,.58);
        this._chime(this.outdoor, at, i === 2 ? 78 : 76, random(.007,.013), .57, pan, true);
        this._noise(this.outdoor, at, 'lowpass', 1400, 340, .45, .066, .001, .002, .134, pan);
      }
      this.nextTown = t + random(6.3,15.8);
    }
    if (this.town && t >= this.nextBell) {
      this._chime(this.outdoor, t, 50, .045, 6.5, -.44, true);
      this._chime(this.outdoor, t + 1.38, 45, .029, 5.43, -.41, true);
      this.nextBell = t + random(37,64);
    }
  }

  play(name, volume = 1) {
    if (!this.ctx || this.volume === 0 || !(volume > 0)) return;
    const out = this.fx, t = this.ctx.currentTime + .004;
    const v = Math.min(2, volume), k = random(.92,1.08);
    const noise = (at, type, from, to, q, level, a, h, r, pan = 0) =>
      this._noise(out, t + at, type, from * k, to * k, q, level * v, a, h, r, pan);
    const tone = (at, type, from, to, level, a, h, r, pan = 0, sweep) =>
      this._tone(out, t + at, type, from * k, to * k, level * v, a, h, r, pan, sweep);
    const chime = (at, note, level, len, pan = 0, bell = false) =>
      this._chime(out, t + at, note, level * v, len, pan, bell);
    const impact = (power, pan) => {
      tone(0, 'sine', 176, 54, .37 * power, .003, .014, .53, pan, .073);
      tone(.009, 'triangle', 278, 83, .14 * power, .003, .006, .23, pan, .056);
      noise(0, 'lowpass', 5100, 330, .31, .5 * power, .002, .014, .23, pan);
    };
    switch (name) {
      case 'loot':
        noise(0, 'lowpass', 1640, 358, .6, .35, .002, .009, .21, -.12);
        tone(.006, 'triangle', 210, 114, .137, .002, .008, .19, 0, .052);
        tone(.062, 'reed', 395, 184, .039, .021, .018, .29, -.09, .138);
        [74,78,81,86,90].forEach((note,i) => {
          chime(.127 + i*.069, note, .076 / (1 + i * .09), 1.36, (i-2)*.119);
        });
        for (let i=0; i<5; i++) {
          const f = random(1140,1940);
          tone(.162 + .05*i, 'sine', f, f*.97, .043, .001, .003, .142, random(-.27,.27));
        }
        break;
      case 'seal':
        noise(0, 'bandpass', 220, 1800, 1.3, .21, .25, .026, 1.45);
        tone(0, 'sine', 56, 112, .124, .214, .04, .76, 0, .31);
        for (const side of [-1,1]) {
          this._tone(out, t, 'choir', 196 + side*6, 293.66 + side*.72,
            .064*v, .34, .121, 1.36, side*.37, .38);
        }
        chime(.379, 50, .13, 3.25, -.09, true);
        [69,74,78,81].forEach((note,i)=>chime(.432+.08*i,note,.068,2.55,(i-1.5)*.22));
        break;
      case 'travel':
        noise(0, 'bandpass', 334, 4120, 1.12, .26, .203, .046, .82, -.39);
        noise(.14, 'bandpass', 3600, 152, .77, .27, .201, .01, 1.19, .43);
        tone(.031, 'sine', 93, 181, .127, .19, .039, .59, .16, .29);
        tone(.287, 'sine', 171, 48, .218, .023, .04, .86, -.18, .188);
        for (const side of [-1,1]) {
          this._tone(out, t + .04, 'sine', 220 + side*5, 880 + side*10,
            .048*v, .174, .015, .47, side*.67, .43);
        }
        [86,81,78,74].forEach((note,i)=>chime(.316+i*.063,note,.062,2.14,(1.5-i)*.22));
        break;
      case 'step':
      case 'grass': {
        const pan = (this.foot *= -1) * .115;
        const power = random(.85,1.10) * (this.speed >= 5.5 ? 1.1 : .83);
        const grass = name === 'grass';
        tone(.006, 'sine', grass ? 117 : 152, 62, .146 * power, .004, .012, .183, pan, .04);
        noise(0, 'lowpass', grass ? 1380 : 2650, 157, .34, .35 * power, .003, .006, .14, pan);
        noise(.046, 'bandpass', grass ? 2980 : 1380, 482, .67, .14 * power, .006, .007, .16, pan);
        if (grass) noise(.015, 'highpass', 2950, 7680, .44, .057 * power, .027, .016, .21, pan);
        else tone(.002, 'triangle', 612, 360, .037 * power, .001, .001, .045, pan);
        break;
      }
      case 'swing':
      case 'heavy': {
        const hard = name === 'heavy';
        const dir = Math.random() > .5 ? 1 : -1;
        const a = hard ? .148 : .076;
        noise(0, 'bandpass', hard ? 189 : 317, 3170, 1.26, .60, a, .013, .22, -.35 * dir);
        noise(a * .69, 'bandpass', 3610, hard ? 153 : 387, .82, .55, .017, .013, hard ? .51 : .34, .34 * dir);
        noise(.01, 'lowpass', 540, 117, .47, .71, a * .85, .02, .331);
        tone(.015, 'sine', hard ? 134 : 180, hard ? 39 : 66, hard ? .3 : .166, a * .81, .01, .35, .06, a * 1.52);
        tone(a, 'sine', 1450, 627, .03, .004, .002, .23, .27 * dir, .113);
        break;
      }
      case 'hit': {
        const pan = random(-.24,.24);
        impact(1, pan);
        noise(.01, 'highpass', 1730, 7740, .87, .166, .002, .008, .176, pan);
        for (const f of [1090,2180,3476]) tone(.006, 'sine', f, f * .91, .067, .002, 0, .25, pan);
        break;
      }
      case 'hurt':
        impact(1.17, 0);
        noise(.025, 'lowpass', 595, 94, .43, .65, .021, .034, .66);
        tone(.019, 'growl', 155, 82, .171, .027, .022, .34, 0, .13);
        tone(.157, 'sine', 82, 43, .18, .008, .017, .42);
        break;
      case 'dodge':
      case 'jump':
        noise(0, 'bandpass', 507, 2150, .68, .41, .051, .01, .28, -.26);
        noise(.04, 'bandpass', 1810, 245, .64, .44, .059, .031, .39, .33);
        tone(0, 'sine', 69, name === 'jump' ? 175 : 59, .128, .039, .01, .33);
        break;
      case 'land':
        impact(.56, .04);
        noise(.037, 'bandpass', 1740, 530, .3, .16, .012, .01, .43, .21);
        break;
      case 'parry':
        impact(.79, .06);
        noise(0, 'highpass', 3150, 8130, .41, .33, .001, .014, .33);
        chime(.005, 88, .185, 1.32, -.19, true);
        chime(.026, 95, .085, .72, .19);
        break;
      case 'kill':
        noise(0, 'highpass', 720, 8500, .58, .21, .026, .03, .64);
        tone(0, 'sine', 155, 43, .29, .012, .017, .63, 0, .165);
        [76,81,86,90,93,100,102].forEach((n, i) => {
          chime(.033 * i, n, .071 / (1 + .26 * i), 1.16, random(-.73,.73));
        });
        break;
      case 'quest':
        this._pluck(out, t, 62, v * .201, -.19);
        [69,74,78].forEach((n, i) => chime(.099 * (i + 1), n, .106, 2.1, (i - 1) * .23));
        break;
      case 'level':
        noise(0, 'highpass', 6500, 2600, .6, .094, .31, .013, 1.18, .32);
        [62,69,74,78,81,86].forEach((n, i) => {
          chime(.081 * i, n, .125, 2.9, (i % 2 ? 1 : -1) * .22);
        });
        [146.8,220,293.66].forEach(f => this._tone(out, t + .13, 'reed', f, f, .081 * v, .21, .33, 2));
        break;
      case 'click':
        noise(0, 'bandpass', 2010, 480, 1.1, .204, .001, 0, .049);
        tone(.004, 'sine', 1097, 760, .056, .003, 0, .11);
        break;
      case 'magic':
      case 'heal': {
        const notes = name === 'heal' ? [66,71,74,78,81] : [59,66,73,78,83];
        noise(0, 'bandpass', 379, 3700, .79, .137, .171, .03, .83);
        notes.forEach((n, i) => {
          const pitch = hz(n);
          this._tone(out, t + i * .089, 'reed', pitch * .966, pitch, v * .075, .093, .05, 1.35, (i - 2) * .18, .086);
          chime(.129 * i, n + 12, .038, 1.4, (.5 - i / 4) * .97);
        });
        break;
      }
      case 'roar':
        noise(0, 'lowpass', 750, 176, .82, 1.3, .132, .38, 1.33);
        noise(.084, 'bandpass', 1500, 410, 1.8, .44, .119, .31, 1.21);
        for (const f of [55,62,89]) {
          const voice = tone(0, 'growl', f, f * 1.62, .206, .083, .28, 1.51, random(-.23,.23), .193);
          voice.frequency.exponentialRampToValueAtTime(f * .67, t + .94);
          this._vibrato(voice.detune, t, random(17,32), 129, 1.93);
        }
        break;
      case 'bell':
        chime(0, 50, .168, 5.4, -.22, true);
        chime(.121, 62, .06, 4.3, .24, true);
        break;
      case 'wind':
        noise(0, 'lowpass', 711, 167, .72, .745, .45, .118, 2.04, -.36);
        noise(.197, 'bandpass', 1950, 615, 1.86, .186, .49, .071, 1.71, .46);
        break;
    }
  }
}

