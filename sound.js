// Two sounds on one line, and footsteps. At the horn you hear only the horn; walking to the wall, it softens
// as the wall rises. The fade is even in decibels, so it feels steady over the whole walk.
import { settings } from './settings.js';

const gain = away => 10 ** (-settings.fadeInDecibels * away / 20);

export class Sound {
  constructor() {
    this.muted = false; this.steps = 0; this.last = -1; this.failed = [];
    const far = settings.hornMouth + settings.gap;
    this.ends = [
      { file: settings.hornSound, at: [0, 1.6, 0] },
      { file: settings.wallSound, at: [0, 5, far] },
    ];
    this.near = settings.hornMouth + 1; this.far = far - 1;
    const get = f => fetch(f).then(r => { if (!r.ok) throw new Error(f + ' ' + r.status); return r.arrayBuffer(); });
    const list = (name, n) => Array.from({ length: n }, (_, i) => get(`sounds/step_${name}_${i + 1}.wav`));
    this.files = Promise.allSettled([...this.ends.map(e => get(e.file)), ...list('gravel', 8), ...list('concrete', 5)]);
  }

  /** Browsers allow sound only after a click, so call this from one. */
  async start() {
    if (this.context) return this.context.resume();
    if (navigator.audioSession) navigator.audioSession.type = 'playback';   // iPhone: play even when set to silent
    const c = this.context = new AudioContext();
    c.resume();
    this.master = c.createGain();
    this.master.gain.value = this.muted ? 0 : 1;
    this.master.connect(c.destination);
    const clips = await Promise.all((await this.files).map(async f => {
      try { if (f.status === 'rejected') throw f.reason; return await c.decodeAudioData(f.value); }
      catch (e) { this.failed.push(String(e)); console.error('Sound did not load:', e); return null; }
    }));
    this.gravel = clips.slice(2, 10).filter(Boolean);
    this.concrete = clips.slice(10).filter(Boolean);
    this.ends.forEach((end, i) => {
      if (!clips[i]) return;
      end.level = c.createGain(); end.level.gain.value = 0;
      const source = c.createBufferSource();
      source.buffer = clips[i]; source.loop = true;
      source.connect(end.level).connect(this.place(...end.at)).connect(this.master);
      source.start();
    });
  }

  /** You hear which direction it comes from; how loud is set by the walk, not by real distance. */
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
    this.between = Math.min(1, Math.max(0, (head.z - this.near) / (this.far - this.near)));
    this.ends.forEach((end, i) => end.level?.gain.setTargetAtTime(
      settings.loudness * gain(i ? 1 - this.between : this.between), now, 0.03));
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

  pause(on) { if (this.context) on ? this.context.suspend() : this.context.resume(); }
}
