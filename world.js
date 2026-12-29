// The place itself: horn and bunker, loudspeaker wall, ground, sky, haze, and the invisible solid shapes.
import * as T from './lib/vendor.js';
import { settings } from './settings.js';

const HAZE = 0xe1e9f2, HIGH = 0xb8cdec;
export const wallCentre = settings.hornMouth + settings.gap + 2;
const WALL_SINK = 0.03;   // settles the wall's base into the ground

const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const toBox = (x, z, x0, x1, z0, z1) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
const perlin = new T.ImprovedNoise();
const noise = (x, z) => 0.5 + 0.5 * perlin.noise(x, 7.3, z);

const nearness = (x, z) => Math.min(
  toBox(x, z, -2.3, 2.3, -4.2, 0.6),                          // horn platform
  toBox(x, z, -3.4, 4.5, -10.5, -4.15),                       // bunker
  toBox(x, z, -6, 6, wallCentre - 3.9, wallCentre + 5.1));    // wall base

export function groundHeight(x, z) {
  const roll = noise(x * 0.11 + 50, z * 0.11 + 50) * 0.16 + noise(x * 0.024 + 90, z * 0.024 + 90) * 0.3;
  return -0.012 - roll * smooth(1, 7, nearness(x, z));
}

function makeSky() {
  const material = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: { horizon: { value: new T.Color(HAZE) }, high: { value: new T.Color(HIGH) } },
    vertexShader: `varying vec3 dir; void main() { dir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 horizon, high; varying vec3 dir;
      void main() {
        gl_FragColor = vec4(mix(horizon, high, smoothstep(0.02, 0.6, normalize(dir).y)), 1.0);
        #include <colorspace_fragment>
        // a trace of noise hides the bands a smooth sky shows in a headset
        gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
      }`,
  });
  const sky = new T.Mesh(new T.SphereGeometry(300, 32, 24), material);
  sky.renderOrder = -10; sky.frustumCulled = false;
  return sky;
}

/** Even steps in the middle, growing steps out to the edges. */
function steps(start, from, to, end, step) {
  const s = [start, end];
  for (let v = from; v < to; v += step) s.push(v);
  for (let v = to, d = step; v < end; v += d, d *= 1.25) s.push(v);
  for (let v = from - step, d = step; v > start; v -= d, d *= 1.25) s.push(v);
  return s.sort((a, b) => a - b);
}

function makeGround(texture) {
  const across = steps(-200, -12, 12, 200, 0.75), along = steps(-200, -16, wallCentre + 9, 240, 0.75);
  const position = [], uv = [], color = [], index = [];
  for (const z of along) for (const x of across) {
    position.push(x, groundHeight(x, z), z);
    uv.push(-x / 3, z / 3);
    const shade = 0.5 + 0.5 * smooth(0, 1, nearness(x, z) / 2.2);   // darker where something heavy stands
    color.push(shade, shade, shade);
  }
  const n = across.length;
  for (let j = 0; j < along.length - 1; j++) for (let i = 0; i < n - 1; i++) {
    const a = j * n + i, b = a + n;
    index.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new T.Float32BufferAttribute(color, 3));
  g.setIndex(index);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  const material = new T.MeshBasicMaterial({ map: texture, vertexColors: true });
  material.onBeforeCompile = s => {
    // the same earth again, larger and turned, so the repeat does not show
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `
      vec2 turned = vec2(vMapUv.x * 0.8 - vMapUv.y * 0.6, vMapUv.x * 0.6 + vMapUv.y * 0.8) * 0.137;
      diffuseColor.rgb *= mix(texture2D(map, vMapUv).rgb, texture2D(map, turned).rgb, 0.45);`);
  };
  return new T.Mesh(g, material);
}

const NAMES = ['Belt', 'Desk', 'Equipment', 'Ground', 'Horn', 'Outside_Front', 'Outside_Rear', 'Room_Floor_Ceiling', 'Room_Walls',
  'Walkway', 'Wall_Front', 'Wall_Holes', 'Wall_Metal', 'Wall_Rear', 'Wall_Sides', 'Wall_Speakers'];

export async function buildWorld(renderer, { light, onProgress }) {
  const scene = new T.Scene();
  scene.fog = new T.Fog(HAZE, 45, 170);
  scene.background = new T.Color(HAZE);

  const jobs = NAMES.length + 4;
  let done = 0;
  const track = p => p.then(v => { onProgress(++done / jobs); return v; });

  const ktx = new T.KTX2Loader().setTranscoderPath('lib/basis/').detectSupport(renderer);
  const gltf = new T.GLTFLoader().setMeshoptDecoder(T.MeshoptDecoder);
  const [horn, wall, solids, cables, ...pictures] = await Promise.all([
    track(gltf.loadAsync('models/horn.glb')), track(gltf.loadAsync('models/wall.glb')),
    track(fetch('models/solids.json').then(r => { if (!r.ok) throw new Error('solids ' + r.status); return r.json(); })),
    track(new T.TextureLoader().loadAsync('textures/cables.png')),
    ...NAMES.map(n => track(ktx.loadAsync(`textures/${light ? 'light' : 'full'}/${n}.ktx2`))),
  ]);
  ktx.dispose();

  const maps = Object.fromEntries(NAMES.map((n, i) => [n, pictures[i]]));
  for (const t of pictures) t.anisotropy = 4;
  // the cables use a small chart of flat colours, which must not blur together
  Object.assign(cables, { flipY: false, colorSpace: T.SRGBColorSpace, magFilter: T.NearestFilter, minFilter: T.NearestFilter, generateMipmaps: false });
  maps.Wall_Cables = cables;

  wall.scene.position.set(0, -WALL_SINK, wallCentre);
  wall.scene.rotation.y = Math.PI;
  const materials = {};
  for (const model of [horn.scene, wall.scene]) {
    model.traverse(o => {
      if (!o.isMesh) return;
      const name = o.material.name.replace('Quest_', '');
      if (!maps[name]) throw new Error('No picture for ' + name);
      // the light is already painted into the pictures
      o.material = materials[name] ??= new T.MeshBasicMaterial({ name, map: maps[name], side: T.DoubleSide });
    });
    scene.add(model);
    model.updateMatrixWorld(true);
  }

  // the machinery in the bunker, moving as it does in the headset version
  const part = name => horn.scene.getObjectByName(name);
  const wheels = part('Compressor_Flywheels'), needle = part('Radio_Needle'), belt = part('Compressor_Belt_Shape');
  const wheelAxis = new T.Vector3(0.99939, 0, -0.0349).normalize(), needleAxis = new T.Vector3(0.98163, 0, -0.19081).normalize();
  const sliding = maps.Belt.clone();       // its own copy, so the needle's colour stays put
  sliding.wrapS = sliding.wrapT = T.RepeatWrapping;
  belt.material = belt.material.clone(); belt.material.map = sliding;
  const animate = t => {
    wheels.quaternion.setFromAxisAngle(wheelAxis, t % 1 * Math.PI * 2);
    sliding.offset.y = 0.729 * t % 1;
    needle.quaternion.setFromAxisAngle(needleAxis, T.MathUtils.degToRad(-4 + 14 * Math.sin(1.7 * t) + 9 * Math.sin(4.1 * t + 1) + 6 * Math.sin(9.3 * t + 2)));
  };
  scene.add(makeGround(maps.Ground));
  const sky = makeSky();
  scene.add(sky);

  // solid shapes, all in one piece; the ladder's rungs are kept apart as things to hold
  const points = [], ladders = [];
  for (const [part, model] of [['horn', horn.scene], ['wall', wall.scene]]) {
    const holds = [], { Climb_Start: foot, Climb_Exit: top } = solids[part].marks;
    for (const s of solids[part].solids) {
      const box = new T.Box3(), v = new T.Vector3();
      for (let i = 0; i < s.points.length; i += 3) {
        v.fromArray(s.points, i).applyMatrix4(model.matrixWorld);
        box.expandByPoint(v);
        if (!s.name.startsWith('CLIMB_')) points.push(v.x, v.y, v.z);
      }
      if (s.name.startsWith('CLIMB_')) holds.push(box);
    }
    if (foot && top) {
      const ladder = { holds, foot: new T.Vector3(...foot).applyMatrix4(model.matrixWorld), top: new T.Vector3(...top).applyMatrix4(model.matrixWorld) };
      ladder.into = new T.Vector3().subVectors(ladder.top, ladder.foot).setY(0).normalize();
      ladders.push(ladder);
    }
  }
  const shape = new T.BufferGeometry();
  shape.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  const top = 10.2 - WALL_SINK;
  const roof = new T.Box3(new T.Vector3(-4.45, top, wallCentre - 1.95), new T.Vector3(4.45, top, wallCentre + 1.95));
  for (const t of [...pictures, sliding]) renderer.initTexture(t);

  return {
    scene, sky, solid: new T.MeshBVH(shape), ladders, roof, animate,
  };
}
