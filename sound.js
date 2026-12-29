// All the sound. The longest recording streams, so a phone does not have to hold it in memory.
//  - The horn is loudest at its mouth. The wall's song is loudest across the open ground and near the wall.
//    Both fade evenly in decibels, so the change feels steady over the whole walk.
//  - Close to the wall the song gives way to two voices, one on each side. On the left you hear only
//    the left one, on the right only the right one, and in the middle both.
//  - Inside the bunker: a whisper and the hiss of compressed air, with the horn's broadcast turned down.
import { settings } from './settings.js';

const db = d => 10 ** (d / 20);
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const FACE = settings.hornMouth + settings.gap;                    // the front of the wall
const NEAR = settings.hornMouth + 1, FAR = FACE - 1;               // the two ends of the walk
const ROOM = { x: [-2.9, 4], y: [-1, 4.8], z: [-10.2, -4.65] };    // the inside of the bunker

/** How loud each thing is for someone standing at x, y, z. The voices are what is left and right of the visitor facing the wall. */
export function levels(x, y, z) {
  const between = Math.min(1, Math.max(0, (z - NEAR) / (FAR - NEAR)));
  const outside = Math.hypot(...[[x, ROOM.x], [y, ROOM.y], [z, ROOM.z]].map(([v, [a, b]]) => Math.max(a - v, 0, v - b)));
  const inside = 1 - smooth(0, 1.2, outside);
  const toFace = Math.hypot(Math.max(0, Math.abs(x) - 4.5), Math.max(0, FACE - z));
  const close = 1 - smooth(settings.songEnds[1], settings.songEnds[0], toFace);
  const behind = smooth(FACE + 0.5, FACE + 4.5, z);                 // round the back both voices are muffled
  const across = smooth(-1.3, 1.3, x);                              // 1 on the visitor's left
  const voice = close * db(-10 * behind);
  return {
    horn: db(-settings.fadeInDecibels * between + settings.hornInsideBunker * inside),
    song: db(-settings.songFadeInDecibels * (1 - between)) * (1 - close * (1 - db(settings.songUnderVoices))),
    left: voice * Math.sin(across * Math.PI / 2),
    right: voice * Math.cos(across * Math.PI / 2),
    whisper: inside,
    air: Math.max(inside, 0.3 * (1 - smooth(0, 9, outside))),
  };
}

export class Sound {
  constructor() {
    this.muted = false; this.steps = 0; this.last = -1; this.failed = []; this.level = {};
    this.players = {};
    const get = f => fetch(f).then(r => { if (!r.ok) throw new Error(f + ' ' + r.status); return r.arrayBuffer(); });
    this.loops = fetch('sounds/loops.json').then(r => r.json()).catch(() => ({}));
    this.loopFiles = {};
    for (const [name, { file, stream }] of Object.entries(settings.sounds)) {
      if (!stream) { this.loopFiles[name] = get(file); this.loopFiles[name].catch(() => {}); continue; }
      const a = this.players[name] = new Audio();
      a.loop = true; a.preload = 'auto'; a.src = file;
      a.addEventListener('error', () => this.fail(file));
    }
    const list = (name, n) => Array.from({ length: n }, (_, i) => get(`sounds/step_${name}_${i + 1}.wav`));
    this.files = Promise.allSettled([...list('gravel', 8), ...list('concrete', 5)]);
  }

  fail(what) { this.failed.push(String(what)); console.error('Sound did not load:', what); }

  play() { for (const a of Object.values(this.players)) a.play().catch(e => { if (e.name !== 'AbortError') console.warn(a.src, e.message); }); }

  /** Browsers allow sound only after a click, so call this from one. */
  async start() {
    if (this.context) { this.pause(false); return; }
    if (navigator.audioSession) navigator.audioSession.type = 'playback';   // iPhone: play even when set to silent
    const c = this.context = new AudioContext();
    c.resume();
    this.master = c.createGain();
    this.master.gain.value = this.muted ? 0 : 1;
    // catches the rare moment when several loud things line up
    const limit = new DynamicsCompressorNode(c, { threshold: -4, knee: 3, ratio: 12, attack: 0.003, release: 0.2 });
    this.master.connect(limit).connect(c.destination);

    const apart = settings.voicesApart;
    const wire = (from, name, at, output = 0) => {
      const g = this.level[name] = c.createGain();
      g.gain.value = 0;
      from.connect(g, output);
      g.connect(this.place(...at)).connect(this.master);
    };
    const source = name => {
      if (this.players[name]) return c.createMediaElementSource(this.players[name]);
      const s = c.createBufferSource(), { file } = settings.sounds[name];
      Promise.all([this.loopFiles[name].then(d => c.decodeAudioData(d)), this.loops]).then(([buffer, loops]) => {
        const part = loops[file.split('/').pop()] ?? { start: 0, length: buffer.duration };
        Object.assign(s, { buffer, loop: true, loopStart: part.start, loopEnd: part.start + part.length });
        s.start(0, part.start);
      }).catch(e => this.fail(e));
      return s;
    };
    wire(source('song'), 'song', [0, 5, FACE]);
    wire(source('horn'), 'horn', [0, 1.6, 0]);
    wire(source('whisper'), 'whisper', [0, 1.4, -5.2]);     // at the narrow end of the horn
    wire(source('air'), 'air', [2, 1.2, -5.8]);             // at the tank and valve
    const sides = c.createChannelSplitter(2);
    source('voices').connect(sides);
    wire(sides, 'left', [apart, 2, FACE], 0);
    wire(sides, 'right', [-apart, 2, FACE], 1);
    this.play();

    const clips = await Promise.all((await this.files).map(async f => {
      try { if (f.status === 'rejected') throw f.reason; return await c.decodeAudioData(f.value); }
      catch (e) { this.fail(e); return null; }
    }));
    this.gravel = clips.slice(0, 8).filter(Boolean);
    this.concrete = clips.slice(8).filter(Boolean);
  }

  /** You hear which direction it comes from; how loud is set by where you stand, not by real distance. */
  place(x, y, z) {
    return new PannerNode(this.context, { panningModel: 'HRTF', distanceModel: 'linear', rolloffFactor: 0, positionX: x, positionY: y, positionZ: z });
  }

  update(head, forward, up) {
    if (!this.context) return;
    const l = this.context.listener, now = this.context.currentTime;
    if (l.positionX) {
      const set = (p, v) => p.setTargetAtTime(v, now, 0.02);
      set(l.positionX, head.x); set(l.positionY, head.y); set(l.positionZ, head.z);
      set(l.forwardX, forward.x); set(l.forwardY, forward.y); set(l.forwardZ, forward.z);
      set(l.upX, up.x); set(l.upY, up.y); set(l.upZ, up.z);
    } else {
      l.setPosition(head.x, head.y, head.z);
      l.setOrientation(forward.x, forward.y, forward.z, up.x, up.y, up.z);
    }
    const loud = levels(head.x, head.y, head.z);
    for (const [name, g] of Object.entries(this.level)) {
      const own = settings.sounds[name === 'left' || name === 'right' ? 'voices' : name].loudness;
      g.gain.setTargetAtTime(own * loud[name], now, 0.05);
    }
  }

  step(gravel, feet, right) {
    this.steps++;
    const clips = gravel ? this.gravel : this.concrete;
    if (!clips?.length || this.context.state !== 'running') return;
    let choice = Math.floor(Math.random() * clips.length);
    if (choice === this.last) choice = (choice + 1) % clips.length;
    this.last = choice;
    const side = this.steps % 2 ? -0.15 : 0.15;
    const source = this.context.createBufferSource(), level = this.context.createGain();
    source.buffer = clips[choice];
    source.playbackRate.value = 0.93 + Math.random() * 0.14;
    level.gain.value = settings.footstepLoudness * (0.8 + Math.random() * 0.2);
    source.connect(level).connect(this.place(feet.x + right.x * side, feet.y, feet.z + right.z * side)).connect(this.master);
    source.start();
  }

  mute(on) {
    this.muted = on;
    this.master?.gain.setTargetAtTime(on ? 0 : 1, this.context.currentTime, 0.05);
  }

  pause(on) {
    if (!this.context) return;
    if (on) { this.context.suspend(); for (const a of Object.values(this.players)) a.pause(); }
    else { this.context.resume(); this.play(); }
  }
}
