/* ACES, the curve cinema uses to bring real light down to what a screen can show: shadows keep their depth,
   bright parts roll off to white instead of being cut, and very bright colours lose colour as they do on film.
   The numbers are Stephen Hill's fit of the reference transform, the same that Three.js calls ACESFilmicToneMapping. */

type Rgb = [number, number, number];

/** Light is multiplied by this before the curve. 1 / 0.6 is the usual reference; the factor keeps a sunny wall as bright as it was painted. */
export const EXPOSURE = (1 / 0.6) * 0.92;

// From the colours of a screen into the space the curve was fitted in, and back. Column after column, as a shader wants them.
const INTO = [0.59719, 0.076, 0.0284, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777];
const BACK = [1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602];
const A = 0.0245786, B = 0.000090537, C = 0.983729, D = 0.432951, E = 0.238081;

const turn = (m: number[], [r, g, b]: Rgb): Rgb => [m[0] * r + m[3] * g + m[6] * b, m[1] * r + m[4] * g + m[7] * b, m[2] * r + m[5] * g + m[8] * b];
const fit = (v: number) => (v * (v + A) - B) / (v * (C * v + D) + E);

/** Linear light, any strength, to linear light between 0 and 1. The shader below does exactly this. */
export function aces(light: Rgb): Rgb {
  const q = turn(INTO, [light[0] * EXPOSURE, light[1] * EXPOSURE, light[2] * EXPOSURE]);
  return turn(BACK, [fit(q[0]), fit(q[1]), fit(q[2])]).map(v => Math.min(1, Math.max(0, v))) as Rgb;
}

/** A number as a shader wants it: it refuses 2 where it expects 2.0 */
export const dec = (n: number) => { const s = String(Number(n.toPrecision(9))); return /[.e]/.test(s) ? s : s + '.0'; };

/** The same, for a vec3 named q. */
export const ACES_GLSL = `q=mat3(${INTO.map(dec)})*(q*${dec(EXPOSURE)});q=(q*(q+${dec(A)})-${dec(B)})/(q*(${dec(C)}*q+${dec(D)})+${dec(E)});q=clamp(mat3(${BACK.map(dec)})*q,0.0,1.0);`;

/** The last touch on every picture: a little less colour, a little more contrast, a little warmer. For a vec3 named q, as it will be shown. */
export const GRADE_GLSL = 'q=clamp(q,0.,1.);q=mix(vec3(dot(q,vec3(.3,.59,.11))),q,.86);q=mix(q,q*q*(3.-2.*q),.2);q*=vec3(1.05,1.02,.97);';
