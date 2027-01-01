/* Small shaders made of the very text the game draws with, numbers to feed them, and the colours the tested functions give for
   those numbers. test_shaders.py runs them on a real graphics chip: the unit tests can only read the text of a shader, not run it.

     node tests/online/shader_cases.ts      prints all of it as JSON

   Node runs this file as it is, so nothing here may need a build: types only. */
import { AIR_GLSL, TOWARDS_GLSL, createSky, skyColour, sunDirection } from '../../apps/client/src/render/sky.ts';
import { ACES_GLSL, aces } from '../../apps/client/src/render/tone.ts';
import { LONGEST, MASK_GLSL, SMEAR_GLSL, away, bodyInPicture, isHeld, smear } from '../../apps/client/src/render/blur.ts';

type Vec3 = [number, number, number];
interface Case { uniforms: Record<string, number[]>; expect: number[] }
interface Program { name: string; vertex: string; fragment: string; cases: Case[] }

const PRECISION = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n';
/** One triangle that covers the picture. */
const COVER = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';

/** The film curve: light of any strength in, the colour shown out. */
function film(): Program {
  const lights: Vec3[] = [[0, 0, 0], [0.02, 0.01, 0.03], [0.18, 0.18, 0.18], [1, 1, 1], [4, 4, 4], [1, 0, 0], [0, 1, 0], [0, 0, 1], [0.9, 0.5, 0.1], [0.05, 0.2, 0.6], [3, 0.2, 0.1], [0.3, 2.5, 0.4]];
  return {
    name: 'the film curve',
    vertex: COVER,
    fragment: `${PRECISION}uniform vec3 light;void main(){vec3 q=light;${ACES_GLSL}gl_FragColor=vec4(sqrt(q),1.);}`,
    cases: lights.map(light => ({ uniforms: { light }, expect: aces(light).map(Math.sqrt) })),
  };
}

/** Three.js, as far as createSky uses it: what set() sends to the shader is read back from here. */
class Sent { value: number[] = []; set(...v: number[]) { this.value = v; } }
class Kept { given: any[]; constructor(...given: any[]) { this.given = given; } }
const THREE = { Vector3: Sent, Vector4: Sent, Mesh: Kept, SphereGeometry: Kept, ShaderMaterial: Kept, BackSide: 1 };

/** The sky: the slow part in the vertex shader, the fast part and the film curve in the fragment shader, as sky.ts draws it. */
function sky(): Program {
  const made = createSky(THREE, null), sent = made.mesh.given[1].given[0].uniforms as Record<string, { value: Sent }>;
  const camera = { matrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] } }, horizon = { setRGB() {} };
  const unit = (x: number, y: number, z: number): Vec3 => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
  const cases: Case[] = [];
  for (const minute of [405, 430, 520, 780, 1000, 1120, 1150, 1170, 1320]) {
    const east = -(minute - 780) / 420 * 45 - 22, south = 36, s = sunDirection(minute, east, south); // as light() in game.js places the sun
    made.set(minute, east, south, camera, horizon);
    const uniforms = Object.fromEntries(['sun', 'left', 'strength', 'state'].map(name => [name, [...sent[name].value.value]]));
    const looks: Vec3[] = [[0, 1, 0], unit(s[0], 0, s[2]), unit(-s[0], 0, -s[2]), unit(s[0], 0.12, s[2]), unit(s[2], 0.5, -s[0]), unit(-s[0], 0.8, -s[2]), unit(1, 0.02, 0.3), unit(s[0], Math.max(s[1], 0) + 0.03, s[2]), unit(0.3, -0.4, 0.2)];
    for (const d of looks) cases.push({ uniforms: { ...uniforms, d }, expect: skyColour(d, s) });
  }
  return {
    name: 'the sky',
    vertex: `attribute vec2 p;uniform vec3 d;varying vec3 through,rest;\n${AIR_GLSL}\nvoid main(){air(d,through,rest);gl_Position=vec4(p,0.,1.);}`,
    fragment: `${PRECISION}varying vec3 through,rest;uniform vec3 d,sun;\n${TOWARDS_GLSL}\nvoid main(){vec3 q=towards(through,rest,dot(d,sun));${ACES_GLSL}gl_FragColor=vec4(sqrt(q),1.);}`,
    cases,
  };
}

/** Motion blur: the way each point of the picture came since the last frame, painted as a colour: red for its width, green for its height. */
async function blur(): Promise<Program> {
  // the real Three.js, for its cameras: by a path that is not a literal, so that the types of the build are not asked for
  const T: any = await import(['..', '..', 'apps', 'client', 'node_modules', 'three', 'build', 'three.module.js'].join('/'));
  const camera = (x: number, y: number, z: number, yaw: number, pitch: number) => {
    const c = new T.PerspectiveCamera(68, 390 / 844, 0.6, 600);
    c.position.set(x, y, z); c.rotation.set(pitch, yaw, 0, 'YXZ'); c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert();
    const to = new T.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    return { to: [...to.elements] as number[], back: [...to.clone().invert().elements] as number[] };
  };
  // the camera one frame ago and now: turning while it steps, running forward, rising, backing away, each with its own turn. Then the
  // three that give one answer whatever the point: standing still, a turn alone, and a turn too fast to follow
  const moves = [[[0, 2, 0, 0, 0], [0.04, 2, 0, 0.012, 0]], [[0, 2, 0, 0.3, -0.2], [-0.05, 2.02, 0.01, 0.29, -0.19]], [[0, 2, 0, 0, 0], [0.06, 2, 0, 0, 0]],
    [[5, 2, 5, 1, -0.1], [5 - Math.sin(1) * 0.1, 2, 5 - Math.cos(1) * 0.1, 1, -0.1]], [[0, 2, 0, 0, 0], [0.03, 2.01, -0.05, 0.006, 0.004]], [[0, 2, 0, -0.7, 0.1], [0.02, 1.97, 0.08, -0.71, 0.09]],
    [[-3, 4, 2, 2.2, -0.4], [-3.05, 4.05, 2.05, 2.215, -0.41]], [[0, 2, 0, 0, 0], [0, 2.08, 0, 0, 0.01]], [[1, 2, 1, 0.5, 0], [1.02, 2, 0.93, 0.5, -0.006]]];
  const same = [[[0, 2, 0, 0, 0], [0, 2, 0, 0, 0]], [[0, 2, 0, 0, 0], [0, 2, 0, 0.012, 0]], [[0, 2, 0, 0, 0], [0, 2, 0, 0.5, 0]], [[0, 2, 0, 0, 0], [0, 2, 0, 3, 0]]]; // the last: what is seen now was behind the camera
  const cases: Case[] = [], look = (a: number[], b: number[], uv: [number, number], depth: number) => {
    const before = camera(a[0], a[1], a[2], a[3], a[4]), now = camera(b[0], b[1], b[2], b[3], b[4]), v = smear(uv, depth, now.back, before.to);
    cases.push({ uniforms: { uv, depth: [depth], back: now.back, was: before.to }, expect: [0.5 + v[0] / LONGEST / 2, 0.5 + v[1] / LONGEST / 2, 0.5] });
  };
  for (const [a, b] of moves) for (const uv of [[0.5, 0.5], [0.12, 0.8], [0.9, 0.15], [0.33, 0.4]] as [number, number][]) for (const depth of [0.72, 0.93, 0.985]) look(a, b, uv, depth);
  for (const [a, b] of same) for (const depth of [0.9, 1]) look(a, b, [0.4, 0.6], depth);
  return {
    name: 'the way of a point in one frame',
    vertex: COVER,
    fragment: `${PRECISION}uniform vec2 uv;uniform float depth;\n${SMEAR_GLSL}\nvoid main(){gl_FragColor=vec4(.5+smear(uv,depth)/${LONGEST.toFixed(4)}*.5,.5,1.);}`,
    cases,
  };
}

/** Motion blur: what stays sharp. Red where a point of the picture is a part of the player's body, green for how far away it is, 0 to 60. */
async function body(): Promise<Program> {
  const T: any = await import(['..', '..', 'apps', 'client', 'node_modules', 'three', 'build', 'three.module.js'].join('/'));
  const NEAR = 0.6, FAR = 600, cases: Case[] = [];
  // the player stands at the origin; the camera behind, at several distances and heights
  for (const [back, up] of [[6, 2], [9, 4], [13, 3], [18, 7]]) {
    const c = new T.PerspectiveCamera(60, 390 / 844, NEAR, FAR);
    c.position.set(0.8, up, back); c.lookAt(0, 1.5, 0); c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert();
    const b = bodyInPicture({ x: 0, y: 0, z: 0 }, 2.8, 1.5, c.matrixWorldInverse.elements, c.projectionMatrix.elements)!;
    // points of the picture: on the body, at its head, at its side, then beside it and above it. Each a little nearer or further than
    // the last, so that no two of them are painted alike
    [[0, 0], [0.1, 0.7], [0.6, -0.2], [1.5, 0.1], [-0.3, 1.4]].forEach(([fx, fy], k) => {
      // as far as the body, a little before and behind it, then a wall far behind and a post in front
      for (const step of [-0.75, -0.28, 0.31, 0.8, -3.2, 4.5, 9.1]) {
        const far = b.away + step + (k - 2) * 0.21, depth = FAR * (far - NEAR) / (far * (FAR - NEAR)), uv: [number, number] = [b.u + fx * b.wide, b.v + fy * b.high];
        cases.push({ uniforms: { uv, depth: [depth], body: [b.u, b.v, b.away, 0], bodySize: [b.wide, b.high, b.deep], range: [NEAR, FAR] }, expect: [isHeld(uv, away(depth, NEAR, FAR), b) ? 1 : 0, Math.min(1, away(depth, NEAR, FAR) / 60), 0.5] });
      }
    });
  }
  return {
    name: "the player's body in the picture",
    vertex: COVER,
    fragment: `${PRECISION}uniform vec2 uv;uniform float depth;\n${MASK_GLSL}\nvoid main(){gl_FragColor=vec4(held(uv,depth),min(1.,away(depth)/60.),.5,1.);}`,
    cases,
  };
}

process.stdout.write(JSON.stringify([film(), sky(), await blur(), await body()]));
