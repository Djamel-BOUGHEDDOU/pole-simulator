/* Light that adds up as in reality, and its colour for each minute of the day. */
import { ACES_GLSL } from './tone.ts';

/** Three.js r128 adds light to the painted colours as they are, and whatever passes white is cut off. Here every lit surface goes to linear light
 *  first (squared: close to the real curve, and cheap) and comes back at the end through the ACES film curve. Fog, sky, signs and everything unlit
 *  stay as painted. The shiny surfaces of pbr.ts go the same way. Call it once, before the first picture. any: Three.js r128 has no types. */
export function linearLight(T: any) {
  const IN = '\ndiffuseColor.rgb*=diffuseColor.rgb;', GLOW = '\ntotalEmissiveRadiance*=totalEmissiveRadiance;';
  const OUT = `{vec3 q=gl_FragColor.rgb;${ACES_GLSL}gl_FragColor.rgb=sqrt(q);}`;
  // the step after which the painted colour is complete is not the same in the physical shader, which both of its names use
  for (const [k, painted] of [['lambert', 'specularmap'], ['phong', 'specularmap'], ['standard', 'roughnessmap'], ['physical', 'roughnessmap']]) {
    let f: string = T.ShaderLib[k].fragmentShader;
    for (const [at, code] of [[painted, IN], ['emissivemap', GLOW], ['tonemapping', OUT]]) {
      const chunk = `#include <${at}_fragment>`;
      if (!f.includes(chunk)) throw new Error(`Three.js changed its ${k} shader: ${chunk}`);
      f = f.replace(chunk, at == 'tonemapping' ? code : chunk + code);
    }
    T.ShaderLib[k].fragmentShader = f;
  }
}

/** minute of the day, sun (or moon) colour and strength, light from the sky, light from the ground, their strength.
 *  The film curve deepens what is dark, so the night is lit a little more than it looks. */
type Hour = [number, number, number, number, number, number];
const HOURS: Hour[] = [
  [0, 0x8fa8ff, 0.46, 0x6276b2, 0x343850, 0.6],
  [350, 0x8fa8ff, 0.46, 0x6276b2, 0x343850, 0.6],
  [420, 0xffb98c, 0.9, 0xc3bcd2, 0x94867a, 0.58],
  [490, 0xffe2c0, 1.3, 0xc9dcf5, 0xc4b59c, 0.6],
  [780, 0xfff1da, 1.5, 0xcfe1f7, 0xc9bda8, 0.61],
  [1010, 0xffdfb4, 1.4, 0xcbd8ee, 0xc4b196, 0.6],
  [1115, 0xffae78, 1.15, 0xc4b8cc, 0x94806f, 0.62],
  [1180, 0xd98a9c, 0.6, 0x8f8cb8, 0x574d5e, 0.56],
  [1240, 0x8fa8ff, 0.46, 0x6276b2, 0x343850, 0.6],
  [1440, 0x8fa8ff, 0.46, 0x6276b2, 0x343850, 0.6],
];

/** Sets the lights for this minute. Nothing is allocated: it runs once per picture. */
export function createDaylight(T: any, sun: any, hemi: any) {
  const other = new T.Color(), mix = (c: any, a: number, b: number, k: number) => c.setHex(a).lerp(other.setHex(b), k);
  // the lights are tinted as they are seen, but they multiply linear light
  const linear = (c: any) => { c.r *= c.r; c.g *= c.g; c.b *= c.b; };
  return (minute: number) => {
    let i = 0;
    while (i < HOURS.length - 2 && HOURS[i + 1][0] <= minute) i++;
    const a = HOURS[i], b = HOURS[i + 1], k = Math.max(0, Math.min(1, (minute - a[0]) / (b[0] - a[0])));
    mix(sun.color, a[1], b[1], k); linear(sun.color); sun.intensity = a[2] + (b[2] - a[2]) * k;
    mix(hemi.color, a[3], b[3], k); linear(hemi.color);
    mix(hemi.groundColor, a[4], b[4], k); linear(hemi.groundColor); hemi.intensity = a[5] + (b[5] - a[5]) * k;
  };
}
