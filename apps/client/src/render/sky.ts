/* The sky, coloured the way air colours it.

   Air scatters blue light about six times more than red (Rayleigh). Looking up, what is seen is sunlight that air sent sideways: blue.
   Towards the horizon there is so much air that every colour has been scattered: pale. At sunset the light has crossed forty times
   more air than at noon and the blue has been scattered out of it on the way: orange. Dust and water (Mie) add the white glow around
   the sun, ozone keeps the evening sky blue overhead.

   The model is one scattering in a flat layer of air, which has an exact answer and costs a phone a few exponentials per pixel.
   Two things are not physics and are said so below: the blue that light scattered twice adds, and the eye getting used to the evening.
   The same function runs here (the colour far things fade to, and the tests) and in the shader, which is written from the same numbers. */
import { ACES_GLSL, GRADE_GLSL, aces, dec } from './tone.ts';

type Vec3 = [number, number, number];

/** The minutes when the sun crosses the horizon. The lights of daylight.ts turn orange and then blue around the same minutes. */
export const RISE = 420, SET = 1150;
/** How high the sun stands in the middle of the day: the sine of 62 degrees. */
const TOP = 0.883;

// What each colour (red, green, blue) loses on the way straight down through the air.
/** The air itself: 5.8, 13.5 and 33.1 millionths per metre, through 8 km of it. */
const AIR: Vec3 = [0.0464, 0.108, 0.2648];
/** Dust and water: every colour alike. */
const HAZE = 0.012;
/** Ozone absorbs orange and green and scatters nothing. */
const OZONE: Vec3 = [0.0098, 0.0282, 0.0013];
const THROUGH = AIR.map(a => a + HAZE) as Vec3;
/** Haze sends light mostly straight on: 0 would be every direction alike, 1 only forward. */
const FORWARD = 0.85;
/** The ozone is a thin layer high up: sunlight never crosses more than this many times its depth. */
const OZONE_PATH = 11;
/** The horizon is drawn as the sky is a few degrees above it: lower than that it is only white. */
const HORIZON = 0.1;

/** How bright the sun is for the curve of tone.ts. */
const SUN = 1.45;
/** Not physics: the evening sky is twenty times darker than at noon and the eye opens up. This much more light when the sun is low. */
const EVENING = 1.1;
/** Not physics: light scattered more than once, which one scattering leaves out. It is blue, and it is what fills the side away from the sun.
 *  Towards a low sun it has crossed as much air as the rest and lost its blue too. */
const FILL = 0.35, BLUE: Vec3 = [0.3, 0.52, 1];
/** The night, at the horizon and overhead. Not from the model: starlight and a town. */
const NIGHT_LOW: Vec3 = [0.0088, 0.02, 0.084], NIGHT_TOP: Vec3 = [0.0012, 0.0072, 0.0625], NIGHT_CLOUD: Vec3 = [0.022, 0.03, 0.055];
/** Clouds are high: the light on them has crossed half the air that the light on the ground has, and never more than 7 times its depth. */
const CLOUD_HEIGHT = 0.5, CLOUD_PATH = 14, CLOUD = 1.12, CLOUD_FILL = 0.25;

const smooth = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
/** How many times more air than straight up, looking this high (the sine of the angle). Rozenberg's formula: 40 at the horizon. */
const mass = (up: number) => 1 / (up + 0.025 * Math.exp(-11 * up));
/** 1 by day, 0 by night, and the twilight in between. */
const daylight = (up: number) => smooth(-0.16, 0.02, up);
const strengthOf = (up: number) => SUN * (1 + EVENING * (1 - smooth(0, 0.22, up))) * daylight(up);

/** The sine of the sun's height above the horizon. Negative at night. */
export function sunHeight(minute: number): number {
  return TOP * Math.sin(Math.PI * (minute - RISE) / (SET - RISE));
}

/** Where the sun is: as high as the minute says, on the side the light comes from (east and south, any length), so that shadows point away from it. */
export function sunDirection(minute: number, east: number, south: number): Vec3 {
  const y = sunHeight(minute), flat = Math.sqrt(1 - y * y) / (Math.hypot(east, south) || 1);
  return [east * flat, y, south * flat];
}

/** What depends on the sun alone: worked out once per picture, here and for the shader. */
export function sunState(up: number) {
  const m = mass(Math.max(up, 0)), strength = strengthOf(up);
  return {
    mass: m,
    /** the sunlight that is left after the air, by colour */
    left: THROUGH.map(t => Math.exp(-t * m)) as Vec3,
    /** how strong it is, less what the ozone took */
    strength: OZONE.map(o => strength * Math.exp(-o * Math.min(m, OZONE_PATH))) as Vec3,
    fill: FILL * smooth(-0.2, 0.35, up) * strength,
    night: 1 - daylight(up),
    /** 1 when the sun is at the horizon, 0 when it is high */
    low: 1 - smooth(0, 0.35, up),
  };
}

/** (1 - e^-x) / x: what is left of the light scattered along the way, when the air of the view and the air of the sun differ by x.
 *  Written out this way there is no division by that difference: near zero the first terms of the series say the same. */
const NEAR = 0.02;
const along = (x: number) => Math.abs(x) <= NEAR ? 1 - x / 2 + x * x / 6 : (1 - Math.exp(-x)) / x;

/** The dome of the sky has this many rows of corners from top to bottom: one every 2.8 degrees. */
export const ROWS = 64;

/** The part of the sky's light that changes slowly across the sky: it is worked out at the corners of the dome only and stretched
 *  between them, which saves a dozen exponentials for every pixel of sky. Both directions are of length 1, y is up.
 *  through: sunlight scattered once towards the eye, before it is known how much goes that way. rest: the blue fill and the night. */
export function skyParts(d: Vec3, s: Vec3, sun = sunState(s[1])): { through: Vec3; rest: Vec3 } {
  const m = mass(Math.max(d[1], 0) + HORIZON), c = d[0] * s[0] + d[1] * s[1] + d[2] * s[2], up = Math.sqrt(Math.max(d[1], 0)), warm = sun.low * (0.5 + 0.5 * c);
  return {
    through: THROUGH.map((t, i) => m * sun.left[i] * along(t * (m - sun.mass)) * sun.strength[i] * Math.exp(-OZONE[i] * m)) as Vec3,
    rest: THROUGH.map((t, i) => {
      const seen = Math.exp(-t * m);
      return sun.fill * BLUE[i] * (1 - seen) * (1 + (Math.sqrt(seen) - 1) * warm) + (NIGHT_LOW[i] + (NIGHT_TOP[i] - NIGHT_LOW[i]) * up) * sun.night;
    }) as Vec3,
  };
}

/** The part that is worked out for every pixel: air scatters a little more along the light than across it, and haze far more towards
 *  the sun, within a few degrees. c: the cosine of the angle between the view and the sun. */
export function towards(through: Vec3, rest: Vec3, c: number): Vec3 {
  const air = 0.75 * (1 + c * c), haze = HAZE * (1 - FORWARD * FORWARD) / Math.pow(1 + FORWARD * FORWARD - 2 * FORWARD * c, 1.5);
  return through.map((v, i) => (AIR[i] * air + haze) * v + rest[i]) as Vec3;
}

/** The light that comes from this direction of the sky, before the eye. Both are of length 1, y is up. */
export function skyLight(d: Vec3, s: Vec3, sun = sunState(s[1])): Vec3 {
  const { through, rest } = skyParts(d, s, sun);
  return towards(through, rest, d[0] * s[0] + d[1] * s[1] + d[2] * s[2]);
}

/** The same as it is shown, between 0 and 1. */
export function skyColour(d: Vec3, s: Vec3, sun = sunState(s[1])): Vec3 {
  return aces(skyLight(d, s, sun)).map(Math.sqrt) as Vec3;
}

/** The light on the clouds: white at noon, orange when the sun is low, nearly nothing at night. */
export function cloudLight(up: number): Vec3 {
  const m = Math.min(mass(Math.max(up, 0)), CLOUD_PATH) * CLOUD_HEIGHT, strength = strengthOf(up) / SUN, fill = CLOUD_FILL * smooth(-0.2, 0.35, up), night = 1 - daylight(up);
  return THROUGH.map((t, i) => CLOUD * strength * (Math.exp(-t * m - OZONE[i] * Math.min(m, OZONE_PATH)) + fill * BLUE[i]) + NIGHT_CLOUD[i] * night) as Vec3;
}

const v3 = (v: number[]) => `vec3(${v.map(dec)})`;
/** skyParts for a vertex shader: void air(vec3 d, out vec3 through, out vec3 rest). The uniforms are the fields of sunState. */
export const AIR_GLSL = `uniform vec3 sun,left,strength;uniform vec4 state;
float mass(float u){return 1.0/(u+0.025*exp(-11.0*u));}
void air(vec3 d,out vec3 through,out vec3 rest){
float m=mass(max(d.y,0.0)+${dec(HORIZON)}),c=dot(d,sun);
vec3 t=${v3(AIR)}+${dec(HAZE)},seen=exp(-t*m),x=t*(m-state.x),near=step(abs(x),vec3(${dec(NEAR)}));
through=m*left*mix((1.0-exp(-x-near))/(x+near),1.0-x*0.5+x*x/6.0,near)*strength*exp(-${v3(OZONE)}*m);
rest=state.y*${v3(BLUE)}*(1.0-seen)*mix(vec3(1.0),sqrt(seen),state.w*(0.5+0.5*c))+mix(${v3(NIGHT_LOW)},${v3(NIGHT_TOP)},sqrt(max(d.y,0.0)))*state.z;}`;
/** towards for a fragment shader. */
export const TOWARDS_GLSL = `vec3 towards(vec3 through,vec3 rest,float c){return (${v3(AIR)}*(0.75*(1.0+c*c))+${dec(HAZE * (1 - FORWARD * FORWARD))}/pow(${dec(1 + FORWARD * FORWARD)}-${dec(2 * FORWARD)}*c,1.5))*through+rest;}`;

/** The picture of the sky that shiny surfaces reflect holds the light itself, not the colour shown: up to this many times white, in 8 bits. */
export const PROBE_RANGE = 4;
/** For a vec3 named q, looking along d: the ground below the horizon, then the light folded. Three.js unfolds it by squaring (GammaEncoding). */
export const PROBE_GLSL = `q*=mix(vec3(1.0),vec3(0.3,0.26,0.2),smoothstep(0.0,-0.06,d.y));q=sqrt(min(q,${dec(PROBE_RANGE)})/${dec(PROBE_RANGE)});`;

const VERTEX = `varying vec3 v,through,rest;
${AIR_GLSL}
void main(){v=normalize(position);air(v,through,rest);gl_Position=(projectionMatrix*modelViewMatrix*vec4(position,1.)).xyww;}`;
const FRAGMENT = `varying vec3 v,through,rest;uniform vec3 sun,disc,cloud;uniform vec4 state;uniform float t;uniform sampler2D cl;
${TOWARDS_GLSL}
void main(){vec3 d=normalize(v);float c=dot(d,sun),s=max(c,0.);vec3 q=towards(through,rest,c);
// the sun, and its glare
q+=disc*(smoothstep(.99972,.99988,s)*40.+pow(s,900.)*2.)*smoothstep(-.03,0.,d.y);
// stars: one in some of the little cubes the sky is cut into
if(state.z>.02&&d.y>0.){vec3 p=d*190.;float h=fract(sin(dot(floor(p),vec3(12.9898,78.233,37.719)))*43758.5453);
q+=vec3(.85,.9,1.)*(max(h-.9965,0.)*290.*smoothstep(.45,.05,length(fract(p)-.5))*state.z*smoothstep(0.,.25,d.y));}
// clouds, lit by what is left of the sun
if(d.y>.02){vec2 p=d.xz/(d.y+.18)*.16;float n=texture2D(cl,p+t*.0016).r*.66+texture2D(cl,p*2.7-t*.0009).r*.34;
float a=smoothstep(.52,.78,n)*smoothstep(.02,.22,d.y);q=mix(q,mix(cloud*mix(.55,1.,smoothstep(.5,.85,n+.12)),q,.18),a*.88);}
#ifdef PROBE
${PROBE_GLSL}
#else
${ACES_GLSL}q=sqrt(q);${GRADE_GLSL}
#endif
gl_FragColor=vec4(q,1.);}`;

/** The dome of the sky. clouds is a picture of noise that repeats. any: Three.js r128 has no types. */
export function createSky(T: any, clouds: any) {
  const vec = () => ({ value: new T.Vector3() });
  const u = { sun: vec(), left: vec(), strength: vec(), state: { value: new T.Vector4() }, disc: vec(), cloud: vec(), t: { value: 0 }, cl: { value: clouds } };
  const drawn = { side: T.BackSide, depthWrite: false, fog: false, uniforms: u, vertexShader: VERTEX, fragmentShader: FRAGMENT };
  const mesh = new T.Mesh(new T.SphereGeometry(1100, 32, ROWS), new T.ShaderMaterial(drawn)), probe = new T.Mesh(mesh.geometry, new T.ShaderMaterial({ ...drawn, defines: { PROBE: 1 } }));
  mesh.renderOrder = 5; mesh.frustumCulled = probe.frustumCulled = false;
  return {
    mesh,
    /** The same sky as light and not as colour, for the reflections of pbr.ts. It is not in the scene. */
    probe,
    /** Sets the sky for this minute, with the sun on the side the light comes from. Fills horizon (a Three.js colour) with the sky at the
     *  horizon where the camera looks: far things fade to it, so they fade into the sky behind them. Once per picture. */
    set(minute: number, east: number, south: number, camera: any, horizon: any) {
      const s = sunDirection(minute, east, south), sun = sunState(s[1]), c = cloudLight(s[1]);
      u.sun.value.set(s[0], s[1], s[2]); u.left.value.set(sun.left[0], sun.left[1], sun.left[2]); u.strength.value.set(sun.strength[0], sun.strength[1], sun.strength[2]);
      u.state.value.set(sun.mass, sun.fill, sun.night, sun.low); u.disc.value.set(sun.left[0] * sun.strength[0], sun.left[1] * sun.strength[1], sun.left[2] * sun.strength[2]);
      u.cloud.value.set(c[0], c[1], c[2]); u.t.value += 0.016;
      const e = camera.matrixWorld.elements, flat = Math.hypot(e[8], e[10]) || 1, far = skyColour([-e[8] / flat, 0, -e[10] / flat], s, sun);
      horizon.setRGB(far[0], far[1], far[2]);
    },
  };
}
