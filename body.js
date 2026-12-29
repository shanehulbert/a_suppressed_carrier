// The visitor's body: walking, bumping into things, footsteps, and the ladder.
// `feet` is where they stand. Everything here works the same for keyboard, touch and headset.
import * as T from './lib/vendor.js';
import { settings } from './settings.js';
import { groundHeight } from './world.js';

const RADIUS = 0.22, STEP_UP = 0.35, STEP_DOWN = 0.45, CLIMB_SPEED = 1.1;
export const REACH = 0.25;   // how far from the ladder a hand can be and still take hold

export class Body {
  constructor(world, onStep) {
    Object.assign(this, { solid: world.solid, ladders: world.ladders, roof: world.roof, onStep });
    this.ladder = this.ladders[0];   // the one they are on, or were last near
    this.feet = new T.Vector3();
    this.height = settings.eyeHeight;
    this.safe = new T.Vector3();   // the last spot with something underfoot
    this.onLadder = false;
    this.fall = 0;
    this.lift = 0;              // how far the view is raised by the current step
    this.stride = 0.6; this.strength = 0;
    this._ray = new T.Ray(new T.Vector3(), new T.Vector3(0, -1, 0));
    this._seg = new T.Line3(); this._box = new T.Box3();
    this._a = new T.Vector3(); this._b = new T.Vector3();
  }

  /** What is underfoot: its height, and whether it is the gravel ground. */
  under(x, z, y) {
    const ground = groundHeight(x, z);
    this._ray.origin.set(x, y + 0.5, z);
    const hit = this.solid.raycastFirst(this._ray, T.DoubleSide);
    return hit && hit.point.y > ground ? { y: hit.point.y, gravel: false } : { y: ground, gravel: true };
  }

  /** Pushes the feet out of anything solid, sideways only. */
  pushOut() {
    const { _seg: seg, _box: box, _a: a, _b: b, feet } = this;
    for (let round = 0; round < 3; round++) {
      seg.start.set(feet.x, feet.y + STEP_UP + RADIUS, feet.z);
      seg.end.set(feet.x, Math.max(seg.start.y + 0.05, feet.y + this.height + 0.1 - RADIUS), feet.z);
      const x = seg.start.x, z = seg.start.z;
      box.makeEmpty().expandByPoint(seg.start).expandByPoint(seg.end).expandByScalar(RADIUS);
      this.solid.shapecast({
        intersectsBounds: b => b.intersectsBox(box),
        intersectsTriangle: t => {
          const d = t.closestPointToSegment(seg, a, b);
          if (d >= RADIUS) return;
          const dx = b.x - a.x, dz = b.z - a.z, flat = Math.hypot(dx, dz);
          if (flat < 1e-5) return;
          const push = RADIUS - d;
          for (const p of [seg.start, seg.end]) { p.x += dx / flat * push; p.z += dz / flat * push; }
        },
      });
      const moved = Math.hypot(seg.start.x - x, seg.start.z - z);
      feet.x = seg.start.x; feet.z = seg.start.z;
      if (moved < 1e-4) break;
    }
  }

  /** Where the feet are, seen from the foot of a ladder: x across, z towards it. */
  ladderPlace({ foot, into }) {
    const d = this._a.subVectors(this.feet, foot);
    return { x: d.x * into.z - d.z * into.x, z: d.x * into.x + d.z * into.z };
  }

  nearLadder() {
    return this.ladders.some(l => {
      const p = this.ladderPlace(l);
      return Math.abs(p.x) < 0.8 && p.z > -1 && p.z < 0.6 && this.feet.y < l.foot.y + 1;
    });
  }

  /** Gets on whichever ladder the visitor is walking into, or backing off the top of. */
  findLadder(wish) {
    for (const l of this.ladders) {
      const push = wish.dot(l.into), p = this.ladderPlace(l), y = this.feet.y;
      const up = push > 0.35 && y < l.foot.y + 0.5 && y > l.foot.y - 0.5 && p.z > -0.15 && p.z < 0.6;
      const across = Math.abs(wish.x * l.into.z - wish.z * l.into.x);   // wandering along the edge is not climbing down
      const down = push < -0.35 && across < -push * 0.6 && y > l.top.y - 0.3 && y < l.top.y + 0.5 && p.z > 0.2 && p.z < 0.85;
      if (Math.abs(p.x) < 0.45 && (up || down)) { this.ladder = l; this.onLadder = true; return; }
    }
  }

  /**
   * One moment of movement. `wish` is the direction the visitor pushes, up to length 1, level with the ground.
   * `held` is true while a hand holds the ladder, and `pull` is how far that hand pulled them up.
   */
  update(dt, wish, { held = false, pull = 0 } = {}) {
    const { feet } = this;
    if (held) this.onLadder = true;
    else if (!this.onLadder) this.findLadder(wish);

    if (this.onLadder) {
      const { ladder } = this, { into } = ladder, top = ladder.top.y, foot = ladder.foot.y;
      let push = wish.dot(into);
      if (Math.abs(push) <= 0.35) push = 0;
      // slide into line with the ladder, then up or down
      const tx = ladder.foot.x + into.x * 0.15 - feet.x, tz = ladder.foot.z + into.z * 0.15 - feet.z;
      const far = Math.hypot(tx, tz), slide = far > 0 ? Math.min(1, dt * 1.5 / far) : 0;
      feet.x += tx * slide; feet.z += tz * slide;
      feet.y += held ? pull : push * CLIMB_SPEED * dt;
      if (feet.y >= top && (held ? pull : push) > 0) this.stepOffAtTop();
      else if (feet.y <= foot) { feet.y = foot; if (!held && push <= 0) this.onLadder = false; }
      this.fall = 0;
      this.settle(dt);
      return;
    }

    const x = feet.x, z = feet.z, speed = settings.walkingSpeed * dt;
    const pieces = Math.max(1, Math.ceil(wish.length() * speed / 0.1));
    for (let i = 0; i < pieces; i++) {
      feet.x += wish.x * speed / pieces; feet.z += wish.z * speed / pieces;
      this.pushOut();
      this.stayOnRoof();
    }

    const under = this.under(feet.x, feet.z, feet.y), gap = under.y - feet.y;
    if (gap > -STEP_DOWN) {
      feet.y += gap * Math.min(1, dt * 15);   // soften kerbs
      this.fall = 0;
      this.safe.copy(feet);
    } else if (feet.y > 1 && Math.abs(this.safe.y - feet.y) < 0.5) {
      this.backFromEdge();   // the only way down from a platform is the ladder
    } else {
      this.fall += 9.8 * dt;
      feet.y = Math.max(under.y, feet.y - this.fall * dt);
    }
    this.walkRhythm(dt, wish.lengthSq() > 0.001 ? Math.hypot(feet.x - x, feet.z - z) : 0, under.gravel);
  }

  /** Undoes a step over an edge, keeping whatever part of it runs along the edge. */
  backFromEdge() {
    const { feet, safe } = this;
    for (const [x, z] of [[feet.x, safe.z], [safe.x, feet.z], [safe.x, safe.z]])
      if (this.under(x, z, feet.y).y - feet.y > -STEP_DOWN) { feet.x = x; feet.z = z; this.pushOut(); break; }
    if (this.under(feet.x, feet.z, feet.y).y - feet.y > -STEP_DOWN) safe.copy(feet); else { feet.x = safe.x; feet.z = safe.z; }
  }

  /** Nobody can walk off the top of the wall, whatever the rails look like. */
  stayOnRoof() {
    const { feet, roof } = this;
    if (!roof || feet.y < roof.min.y - 0.5) return;
    feet.x = T.MathUtils.clamp(feet.x, roof.min.x, roof.max.x);
    feet.z = T.MathUtils.clamp(feet.z, roof.min.z, roof.max.z);
  }

  stepOffAtTop() { this.feet.copy(this.ladder.top); this.safe.copy(this.feet); this.onLadder = false; }

  /** A hand let go. Near the top it helps you onto the walkway; anywhere else you stay put. */
  letGo(comingDown) {
    if (!this.onLadder) return;
    const gap = this.ladder.top.y - this.feet.y;
    if (gap <= (comingDown ? 0.1 : 0.9)) this.stepOffAtTop();
    else if (this.feet.y < this.ladder.foot.y + 0.15) this.onLadder = false;
  }

  settle(dt) {
    this.strength = Math.max(0, this.strength - dt * 5);
    if (this.strength === 0) this.stride = 0.6;   // the first footstep comes soon after setting off
    this.lift = settings.stepRise * this.strength * -0.5 * Math.cos(this.stride * Math.PI * 2);
  }

  walkRhythm(dt, distance, gravel) {
    if (distance / dt <= 0.3) return this.settle(dt);
    this.strength = Math.min(1, this.strength + dt * 5);
    this.stride += distance / settings.stepLength;
    if (this.stride >= 1) { this.stride %= 1; this.onStep(gravel); }
    this.lift = settings.stepRise * this.strength * -0.5 * Math.cos(this.stride * Math.PI * 2);
  }
}
