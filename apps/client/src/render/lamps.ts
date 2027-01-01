/* The light of the lamps at night: a halo around each globe (emission), a cone of lit air under it (volumetric light)
   and a pool of light on the ground.

   None of it is light that Three.js computes: a real light for each of the lamps of the campus is far more than a phone can pay.
   They are shapes that add light to the picture, drawn for all the lamps at once: two draw calls at night, none by day.
   The pool multiplies what is under it, so pale paving gets brighter than asphalt, as under a real lamp. */

import { dec } from './tone.ts';

/** A lamp: east, south, and the turn of its arm. */
export type Lamp = [number, number, number];

/** The ground under a pool of light never leans more than this: a wall next to the lamp is not a slope. */
export const STEEPEST = 0.3;

/** When the lamps come on, when they are fully on, and the same for going off in the morning: minutes of the day, as HOURS in daylight.ts. */
const DUSK = 1080, DARK = 1210, DAWN = 350, DAY = 430;
/** How much the lamps and the lit windows are on at this minute, 0 to 1. The whole night: online the clock goes on past midnight. */
export function nightOf(minute: number): number {
  const part = (v: number) => Math.min(1, Math.max(0, v));
  return Math.max(part((minute - DUSK) / (DARK - DUSK)), part((DAY - minute) / (DAY - DAWN)));
}

/** How the ground leans: what it rises for one unit east and one unit south, measured reach away on both sides. */
export function slopeAt(height: (x: number, z: number) => number, x: number, z: number, reach: number): [number, number] {
  const lean = (a: number, b: number) => Math.min(STEEPEST, Math.max(-STEEPEST, (a - b) / (2 * reach))) || 0;
  return [lean(height(x + reach, z), height(x - reach, z)), lean(height(x, z + reach), height(x, z - reach))];
}

/** The globes: how high they hang and how far from the pole, as game.js builds them. */
const GLOBE = 4.45, APART = 0.55;
/** Sizes, in units of 2 m: the halo around a globe, the cone at the ground, the pool. */
const HALO = 1.25, CONE = 2.3, POOL = 5.6;
/** The pool lies this much above the ground, so that the road painted on the ground does not cut it. */
const LIFT = 0.13;
const WARM = [1, 0.82, 0.55];

const FADE = 'uniform vec2 fade;uniform float power;';
/** A lamp that is wholly behind the end of the fog gives no light: put it outside the picture, so that not one pixel is worked out for it. */
const gone = (matrix: string, reach: number) => `if(-(${matrix}*instanceMatrix[3]).z-${dec(reach)}>fade.y){gl_Position=vec4(2.,2.,2.,1.);return;}`;
const GLOW_VERTEX = `attribute vec3 shape;varying vec3 k;varying float far;${FADE}
void main(){${gone('modelViewMatrix', GLOBE + CONE)}vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);p.xy+=shape.xy*shape.z;
// a halo is a square that faces the eye; the cone is brightest where the eye looks through most of it
vec3 n=normalize(normalMatrix*mat3(instanceMatrix)*normal);k=shape.z>0.?shape:vec3(abs(dot(n,normalize(p.xyz))),position.y/${GLOBE.toFixed(2)},0.);
far=1.-smoothstep(fade.x,fade.y,-p.z);gl_Position=projectionMatrix*p;}`;
const GLOW_FRAGMENT = `varying vec3 k;varying float far;${FADE}
void main(){float a;if(k.z>0.){float r=length(k.xy);a=pow(max(1.-r,0.),2.6)*.75+pow(max(1.-r*3.,0.),2.)*.8;}else a=pow(k.x,1.5)*k.y*(.25+.75*k.y)*(1.-smoothstep(.8,1.,k.y))*.55;
gl_FragColor=vec4(vec3(${WARM.map(dec)})*(a*power*far),1.);}`;
const POOL_VERTEX = `attribute vec2 slope;varying vec2 k;varying float far;${FADE}
void main(){${gone('viewMatrix', POOL)}vec4 w=instanceMatrix*vec4(position,1.);w.y+=dot(slope,w.xz-instanceMatrix[3].xz);vec4 p=viewMatrix*w;k=position.xz/${POOL.toFixed(1)};
far=1.-smoothstep(fade.x,fade.y,-p.z);gl_Position=projectionMatrix*p;}`;
const POOL_FRAGMENT = `varying vec2 k;varying float far;${FADE}
void main(){float r=min(dot(k,k),1.),a=(1.-r)*(1.-r);gl_FragColor=vec4(vec3(${WARM.map(dec)})*(a*power*far),1.);}`;

/** Two halos, and the cone if the phone can afford see-through surfaces that large. */
function glowShape(T: any, cones: boolean) {
  const at: number[] = [], normal: number[] = [], shape: number[] = [], index: number[] = [];
  for (const z of [APART, -APART]) {
    const first = at.length / 3;
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { at.push(0, GLOBE, z); normal.push(0, 1, 0); shape.push(x, y, HALO); }
    index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  if (cones) {
    const cone = new T.CylinderGeometry(0.3, CONE, GLOBE - 0.1, 14, 1, true).translate(0, (GLOBE - 0.1) / 2 + 0.05, 0).scale(1, 1, 1.25), first = at.length / 3;
    at.push(...cone.attributes.position.array); normal.push(...cone.attributes.normal.array);
    for (let i = 0; i < cone.attributes.position.count; i++) shape.push(0, 0, 0);
    for (const i of cone.index.array) index.push(first + i);
    cone.dispose();
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(at, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(normal, 3));
  g.setAttribute('shape', new T.Float32BufferAttribute(shape, 3)); g.setIndex(index);
  return g;
}

/** The lights of all these lamps. height gives the ground. any: Three.js r128 has no types. */
export function createLampLight(T: any, lamps: Lamp[], height: (x: number, z: number) => number, cones: boolean) {
  const uniforms = { power: { value: 0 }, fade: { value: new T.Vector2(100, 600) } };
  const see = { uniforms, transparent: true, depthWrite: false, fog: false, visible: false };
  const glow = new T.InstancedMesh(glowShape(T, cones), new T.ShaderMaterial({ ...see, vertexShader: GLOW_VERTEX, fragmentShader: GLOW_FRAGMENT, blending: T.AdditiveBlending, side: T.DoubleSide }), lamps.length);
  // what is already in the picture, times one plus the light
  const pools = new T.InstancedMesh(new T.CircleGeometry(POOL, 20).rotateX(-Math.PI / 2).translate(0, LIFT, 0), new T.ShaderMaterial({ ...see, vertexShader: POOL_VERTEX, fragmentShader: POOL_FRAGMENT,
    blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.DstColorFactor, blendDst: T.OneFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), lamps.length);
  const o = new T.Object3D(), slopes = new Float32Array(lamps.length * 2);
  lamps.forEach(([x, z, turn], i) => {
    o.position.set(x, height(x, z), z); o.rotation.y = turn; o.updateMatrix();
    glow.setMatrixAt(i, o.matrix); pools.setMatrixAt(i, o.matrix); slopes.set(slopeAt(height, x, z, POOL / 2), i * 2);
  });
  pools.geometry.setAttribute('slope', new T.InstancedBufferAttribute(slopes, 2));
  for (const m of [pools, glow]) { m.frustumCulled = false; m.matrixAutoUpdate = false; }
  pools.renderOrder = 6; glow.renderOrder = 7;
  let built = false;
  return {
    meshes: [pools, glow],
    /** night: 0 by day, when nothing is drawn, to 1. near and far: where the fog starts and ends, so that the lights drown in it as the lamps do.
     *  The very first picture draws them once, unlit: the two shaders are built while the game loads, not at dusk in the middle of a walk. */
    set(night: number, near: number, far: number) {
      glow.material.visible = pools.material.visible = night > 0.01 || !built;
      built = true;
      uniforms.power.value = night; uniforms.fade.value.set(near, far);
    },
  };
}
