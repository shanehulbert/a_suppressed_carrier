// A Suppressed Carrier, website version. This file joins the world, the body and the sound to
// whatever the visitor is using: keyboard and mouse, a touch screen, or a headset.
import * as T from './lib/vendor.js';
import { settings } from './settings.js';
import { buildWorld } from './world.js';
import { Body, REACH } from './body.js';
import { Sound } from './sound.js';

const $ = id => document.getElementById(id);
const options = new URLSearchParams(location.search);
const inHeadset = /OculusBrowser|Quest/i.test(navigator.userAgent);
const byTouch = matchMedia('(pointer: coarse)').matches && !inHeadset;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

let renderer;
try {
  renderer = new T.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
} catch {
  $('loading').textContent = 'This browser can’t show 3D. Try a current version of Chrome, Safari, Edge or Firefox.';
  throw new Error('no WebGL');
}
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));

// rig = where the visitor stands; lift = the small rise of each step; camera = their head
const rig = new T.Group(), lift = new T.Group(), camera = new T.PerspectiveCamera(65, 1, 0.05, 400);
rig.add(lift); lift.add(camera);
const START = new T.Vector3(0, 0, settings.hornMouth + settings.gap / 2);

let world, body, state = 'title', yaw = 0, pitch = 0;
const sound = new Sound();
const keys = new Set(), head = new T.Vector3(), forward = new T.Vector3(), right = new T.Vector3(), up = new T.Vector3(), wish = new T.Vector3();
const turn = new T.Quaternion(), scratch = new T.Vector3();
if (options.has('test')) window.carrier = { get body() { return body; }, get world() { return world; }, sound, rig, camera, renderer, keys, look: (y, p = 0) => { yaw = y; pitch = p; }, tick: (...a) => frame(...a), T };

// ------------------------------------------------------------------ the title view

function titleView() {
  const wide = innerWidth / innerHeight > 1.05;
  rig.rotation.set(0, 0, 0); lift.position.set(0, 0, 0); camera.position.set(0, 0, 0);
  if (wide) {
    // from the side, so the two objects face each other across the frame
    rig.position.set(-44, 2.4, 18.6);
    camera.lookAt(0, 7, 18.6);
    camera.fov = 2 * T.MathUtils.radToDeg(Math.atan(Math.tan(T.MathUtils.degToRad(41)) / camera.aspect));
  } else {
    rig.position.set(0, 1.65, 13);
    camera.lookAt(0, 3.6, 0);
    camera.fov = 62;
  }
  camera.updateProjectionMatrix();
}

function resize() {
  if (renderer.xr.isPresenting) return;
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 1 ? 78 : 65;
  camera.updateProjectionMatrix();
  if (state === 'title') titleView();
}
addEventListener('resize', resize);

const hint = text => { const h = $('hint'); if (h.textContent !== text) h.textContent = text; h.classList.toggle('gone', !text); };
let hintUntil = 0;
const controls = byTouch
  ? 'Left thumb walks. Right thumb looks around.'
  : 'W A S D or arrow keys to walk. Move the mouse to look. Esc frees the mouse.';

function stand(at, facing) {
  body.feet.copy(at);
  body.feet.y = body.under(at.x, at.z, 1).y;
  body.onLadder = false; body.fall = 0;
  yaw = facing; pitch = 0;
}

const blink = () => new Promise(r => { $('fade').classList.add('on'); setTimeout(r, calm ? 0 : 450); });

let busy = false;
async function enter() {
  if (busy) return;
  busy = true;
  sound.start();
  if (!byTouch) lockMouse();
  await blink();
  stand(START, 0);
  state = 'walking';
  resize();
  $('title').hidden = true; $('walking').hidden = false;
  $('view').focus();
  hintUntil = performance.now() + 9000;
  $('fade').classList.remove('on');
  busy = false;
}

async function leave() {
  document.exitPointerLock?.();
  await blink();
  state = 'title'; keys.clear();
  sound.pause(true);
  resize();
  $('title').hidden = false; $('walking').hidden = true;
  $('fade').classList.remove('on');
  $('enter').focus();
}

// ------------------------------------------------------------------ keyboard, mouse, touch

const KEYS = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r' };
addEventListener('keydown', e => {
  if (state !== 'walking' || e.metaKey || e.ctrlKey || e.altKey) return;
  if (KEYS[e.code]) { keys.add(e.code); e.preventDefault(); }
  if (e.code === 'KeyM') toggleSound();
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

const locked = () => document.pointerLockElement === $('view');
function lockMouse() { try { $('view').requestPointerLock?.()?.catch?.(() => {}); } catch { /* dragging still works */ } }
function look(dx, dy, rate) {
  yaw -= dx * rate;
  pitch = T.MathUtils.clamp(pitch - dy * rate, -1.45, 1.45);
}
document.addEventListener('mousemove', e => { if (state === 'walking' && locked()) look(e.movementX, e.movementY, 0.0022); });
document.addEventListener('pointerlockchange', () => { if (!locked() && state === 'walking') hintUntil = performance.now() + 9000; });

const stick = { id: null, x: 0, y: 0, dx: 0, dy: 0 }, looking = { id: null, x: 0, y: 0 };
$('view').addEventListener('pointerdown', e => {
  if (state !== 'walking') return;
  if (e.pointerType === 'mouse') { if (!locked()) lockMouse(); }
  else if (e.clientX < innerWidth / 2 && stick.id === null) {
    Object.assign(stick, { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 });
    Object.assign($('stick').style, { left: e.clientX + 'px', top: e.clientY + 'px' });
    $('stick').firstElementChild.style.transform = '';
    $('stick').hidden = false;
    capture(e);
    return;
  }
  if (looking.id === null) { Object.assign(looking, { id: e.pointerId, x: e.clientX, y: e.clientY }); capture(e); }
});
const capture = e => { try { $('view').setPointerCapture(e.pointerId); } catch { /* already gone */ } };
$('view').addEventListener('pointermove', e => {
  if (e.pointerId === stick.id) {
    const dx = (e.clientX - stick.x) / 50, dy = (e.clientY - stick.y) / 50, far = Math.max(1, Math.hypot(dx, dy));
    stick.dx = dx / far; stick.dy = dy / far;
    $('stick').firstElementChild.style.transform = `translate(${stick.dx * 40}px, ${stick.dy * 40}px)`;
  } else if (e.pointerId === looking.id && !locked()) {
    look(e.clientX - looking.x, e.clientY - looking.y, 0.0045);
    looking.x = e.clientX; looking.y = e.clientY;
  }
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) $('view').addEventListener(type, e => {
  if (e.pointerId === stick.id) { stick.id = null; stick.dx = stick.dy = 0; $('stick').hidden = true; }
  if (e.pointerId === looking.id) looking.id = null;
});

function toggleSound() {
  sound.mute(!sound.muted);
  $('mute').setAttribute('aria-pressed', sound.muted);
  $('mute').textContent = sound.muted ? 'Sound on' : 'Sound off';
}
$('mute').onclick = () => { toggleSound(); $('view').focus(); };
$('leave').onclick = leave;
$('enter').onclick = enter;
document.addEventListener('visibilitychange', () => { if (state !== 'title') sound.pause(document.hidden); });

// ------------------------------------------------------------------ headset

const hands = [0, 1].map(i => ({ i, grip: renderer.xr.getControllerGrip(i), aim: renderer.xr.getController(i), source: null, pressed: 0, holding: false, last: 0, walk: false }));
let arrived = false, turned = false, comingDown = false, grabbed = null;

/** The nearest rung or rail to a hand: how far it is, and which ladder it belongs to. */
function reachOf(hand) {
  const p = place(hand).getWorldPosition(scratch);
  let best = { far: Infinity };
  for (const ladder of world.ladders) for (const b of ladder.holds) {
    const far = b.distanceToPoint(p);
    if (far < best.far) best = { far, ladder };
  }
  return best;
}
const place = hand => hand.grip.visible ? hand.grip : hand.aim;

for (const hand of hands) {
  hand.aim.addEventListener('connected', e => { hand.source = e.data; });
  hand.aim.addEventListener('disconnected', () => { hand.pressed = 0; release(hand); hand.source = null; });
  for (const button of ['select', 'squeeze']) {
    hand.aim.addEventListener(button + 'start', () => {
      hand.pressed++;
      if (hand.holding) return;
      const near = reachOf(hand);
      if (near.far <= REACH) {
        body.ladder = near.ladder;
        if (!hands.some(h => h.holding)) comingDown = body.feet.y > near.ladder.top.y - 0.2;
        hand.holding = true; hand.last = place(hand).position.y; grabbed = hand;
        hand.source?.gamepad?.hapticActuators?.[0]?.pulse?.(0.5, 40);
      } else if (button === 'select' && !(hand.source?.gamepad?.axes.length >= 4)) hand.walk = true;   // bare hands: pinch and hold to walk
    });
    hand.aim.addEventListener(button + 'end', () => { hand.pressed = Math.max(0, hand.pressed - 1); if (!hand.pressed) release(hand); });
  }
}

function release(hand) {
  hand.walk = false;
  if (!hand.holding) return;
  hand.holding = false;
  grabbed = hands.find(h => h.holding) ?? null;
  if (grabbed) grabbed.last = place(grabbed).position.y;
  else {
    const x = body.feet.x, z = body.feet.z;
    body.letGo(comingDown);
    rig.position.x += body.feet.x - x; rig.position.z += body.feet.z - z;
  }
}

async function enterVR() {
  if (busy) return;
  busy = true;
  sound.start();
  try {
    const session = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'] });
    arrived = false;
    if (state === 'title') stand(START, 0);
    session.addEventListener('visibilitychange', () => sound.pause(session.visibilityState === 'hidden'));
    session.addEventListener('end', () => {
      for (const h of hands) Object.assign(h, { pressed: 0, holding: false, walk: false });
      grabbed = null;
      state = 'title'; body.height = settings.eyeHeight;
      sound.pause(true);
      $('title').hidden = false; $('walking').hidden = true;
      setTimeout(resize);
    });
    state = 'headset';
    await renderer.xr.setSession(session);
  } catch (e) {
    console.error(e);
    state = 'title'; sound.pause(true);
    $('how').textContent = 'VR did not start. Check the headset is awake, then try again.';
  }
  busy = false;
}
$('enter-vr').onclick = enterVR;

function readSticks() {
  let walkX = 0, walkY = 0, side = 0;
  for (const { source } of hands) {
    const a = source?.gamepad?.axes;
    if (!a || a.length < 4) continue;
    const x = a[2], y = a[3];
    if (source.handedness === 'right') {
      // one stick at a time: sideways turns, up and down also walks
      if (Math.abs(x) > Math.abs(y)) side = x; else if (Math.abs(y) > Math.hypot(walkX, walkY)) { walkX = 0; walkY = y; }
    } else if (Math.hypot(x, y) > Math.hypot(walkX, walkY)) { walkX = x; walkY = y; }
  }
  const push = Math.hypot(walkX, walkY), dead = 0.15;
  const k = push > dead ? Math.min(1, (push - dead) / (1 - dead)) / push : 0;
  return { x: walkX * k, y: walkY * k, side };
}

/** Turns the visitor about their own head, not about the middle of their room. */
function turnBy(angle, headLocal) {
  const before = headLocal.clone().applyQuaternion(rig.quaternion);
  rig.rotateY(angle);
  rig.position.add(before).sub(headLocal.clone().applyQuaternion(rig.quaternion));
}

function headsetFrame(dt, xrFrame) {
  const pose = xrFrame?.getViewerPose(renderer.xr.getReferenceSpace());
  if (!pose) return;
  const p = pose.transform.position, o = pose.transform.orientation;
  const local = new T.Vector3(p.x, p.y, p.z), way = new T.Quaternion(o.x, o.y, o.z, o.w);

  if (!arrived) {
    // start on the right spot facing the right way, wherever they are in their room
    arrived = true;
    forward.set(0, 0, -1).applyQuaternion(way);
    rig.rotation.set(0, yaw - Math.atan2(-forward.x, -forward.z), 0);
    scratch.copy(local).applyQuaternion(rig.quaternion);
    rig.position.set(body.feet.x - scratch.x, body.feet.y, body.feet.z - scratch.z);
  }

  const sticks = readSticks();
  if (Math.abs(sticks.side) > 0.6 && !turned) { turned = true; turnBy(-Math.sign(sticks.side) * Math.PI / 4, local); }
  else if (Math.abs(sticks.side) < 0.3) turned = false;

  // walking around their own room moves the body too
  head.copy(local).applyQuaternion(rig.quaternion).add(rig.position);
  body.feet.x = head.x; body.feet.z = head.z;
  body.height = T.MathUtils.clamp(local.y, 0.8, 2.1);
  turn.copy(rig.quaternion).multiply(way);
  forward.set(0, 0, -1).applyQuaternion(turn); up.set(0, 1, 0).applyQuaternion(turn); right.set(1, 0, 0).applyQuaternion(turn);
  const facing = Math.atan2(-forward.x, -forward.z);
  wish.set(sticks.x, 0, hands.some(h => h.walk) ? -1 : sticks.y).applyAxisAngle(T.Object3D.DEFAULT_UP, facing).clampLength(0, 1);

  let pull = 0;
  if (grabbed) { const y = place(grabbed).position.y; pull = grabbed.last - y; grabbed.last = y; }
  const x = body.feet.x, z = body.feet.z;
  body.update(dt, wish, { held: !!grabbed, pull });
  if (grabbed && !body.onLadder) { for (const h of hands) h.holding = false; grabbed = null; }   // stepped off at the top
  rig.position.x += body.feet.x - x; rig.position.z += body.feet.z - z;
  rig.position.y = body.feet.y;
  head.x = body.feet.x; head.z = body.feet.z; head.y = rig.position.y + local.y;
}

// ------------------------------------------------------------------ every frame

function flatFrame(dt) {
  let x = stick.dx, z = stick.dy;
  for (const k of keys) { const d = KEYS[k]; if (d === 'f') z -= 1; if (d === 'b') z += 1; if (d === 'l') x -= 1; if (d === 'r') x += 1; }
  wish.set(x, 0, z).clampLength(0, 1).applyAxisAngle(T.Object3D.DEFAULT_UP, yaw);
  body.update(dt, wish);
  rig.position.copy(body.feet); rig.rotation.set(0, yaw, 0);
  camera.position.set(0, settings.eyeHeight, 0); camera.rotation.set(pitch, 0, 0);
  head.copy(rig.position).y += settings.eyeHeight;
  turn.setFromEuler(new T.Euler(pitch, yaw, 0, 'YXZ'));
  forward.set(0, 0, -1).applyQuaternion(turn); up.set(0, 1, 0).applyQuaternion(turn); right.set(1, 0, 0).applyQuaternion(turn);

  const now = performance.now();
  if (body.nearLadder() || body.onLadder) hint(byTouch ? 'Keep walking into the ladder to climb.' : 'Keep walking into the ladder to climb. Walk backwards to come down.');
  else if (now < hintUntil) hint(controls);
  else hint('');
}

let before = 0;
function frame(time, xrFrame) {
  const dt = Math.min(0.05, Math.max(0.001, (time - before) / 1000));
  before = time;
  if (state === 'walking') flatFrame(dt);
  else if (state === 'headset' && renderer.xr.isPresenting) headsetFrame(dt, xrFrame);
  if (state !== 'title') { lift.position.y = body.lift; sound.update(head, forward, up); }
  else camera.getWorldPosition(head);
  world.animate(time / 1000);
  world.sky.position.copy(head);
  renderer.render(world.scene, camera);
}

async function start() {
  const light = options.has('textures') ? options.get('textures') === 'light' : byTouch || navigator.deviceMemory < 4;
  world = await buildWorld(renderer, { light, onProgress: p => { $('loading').textContent = `Loading ${Math.round(p * 100)}%`; } });
  body = new Body(world, gravel => sound.step(gravel, body.feet, right));
  world.scene.add(rig, new T.HemisphereLight(0xffffff, 0x9a8f80, 3));   // the light is only for the controllers
  const models = new T.XRControllerModelFactory().setPath('controllers');
  for (const h of hands) { h.grip.add(models.createControllerModel(h.grip)); lift.add(h.grip, h.aim); }
  resize();
  await renderer.compileAsync(world.scene, camera);
  renderer.setAnimationLoop(frame);

  const vr = await navigator.xr?.isSessionSupported('immersive-vr').catch(() => false);
  $('enter-vr').hidden = !vr;
  if (vr) $('enter').textContent = 'Enter on this screen';
  $('how').textContent = vr
    ? 'Left stick walks, right stick turns. Headphones make the most of the sound.'
    : 'Best with headphones. For VR, open this page in the browser on a Meta Quest.';
  $('loading').hidden = true; $('buttons').hidden = false;
}
start().catch(e => {
  console.error(e);
  $('loading').textContent = 'The world did not load. Check your connection, then refresh the page.';
});
