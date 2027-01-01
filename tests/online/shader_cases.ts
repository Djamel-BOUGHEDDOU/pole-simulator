/* Small shaders made of the very text the game draws with, numbers to feed them, and the colours the tested functions give for
   those numbers. test_shaders.py runs them on a real graphics chip: the unit tests can only read the text of a shader, not run it.

     node tests/online/shader_cases.ts      prints all of it as JSON

   Node runs this file as it is, so nothing here may need a build: types only. */
import { AIR_GLSL, TOWARDS_GLSL, createSky, skyColour, sunDirection } from '../../apps/client/src/render/sky.ts';
import { ACES_GLSL, aces } from '../../apps/client/src/render/tone.ts';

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

process.stdout.write(JSON.stringify([film(), sky()]));
