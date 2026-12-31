/* Leaves, grass and flags that move. The graphics chip bends them: it costs the processor nothing. */

/** How far each kind of plant bends, from its own coordinates: a crown as a whole, a palm at the tips of its fronds, grass at the top. */
const BEND = {
  crown: '.05+.035*abs(transformed.y)',
  frond: '.028*dot(transformed.xz,transformed.xz)',
  grass: '.22*transformed.y',
} as const;

/** still: for people who asked their phone for less movement. any: Three.js r128 has no types. */
export function createWind(still: boolean) {
  const time = { value: 0 };
  const patch = (m: any, key: string, vertex: string, fragment?: (f: string) => string) => {
    m.onBeforeCompile = (h: any) => {
      h.uniforms.windT = time;
      if (!still) h.vertexShader = h.vertexShader.replace('#include <common>', '#include <common>\nuniform float windT;').replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vertex);
      if (fragment) h.fragmentShader = fragment(h.fragmentShader);
    };
    m.customProgramCacheKey = () => key; // two materials with the same text here share one program
    return m;
  };
  return {
    step(dt: number) { time.value = (time.value + dt) % 3600; },
    /** near: closer to the eye than this it is not drawn, so that a crown never fills the picture. */
    plant: (m: any, kind: keyof typeof BEND, near: string) => patch(m, `plant ${kind} ${near}`,
      `#ifdef USE_INSTANCING
{vec3 at=instanceMatrix[3].xyz;float gust=.6+.4*sin(windT*.37+at.x*.021+at.z*.013),far=windT*1.5+at.x*.31+at.z*.23,q=(${BEND[kind]})*gust;
transformed.x+=q*(sin(far)+.35*sin(far*2.7+transformed.z*2.));transformed.z+=q*(.7*cos(far*.83)+.35*sin(far*3.1+transformed.x*2.));}
#endif`, f => f.replace('#include <map_fragment>', `#include <map_fragment>\nif(1./gl_FragCoord.w<${near})discard;`)),
    /** A flag held at the left edge of its picture. */
    flag: (m: any) => patch(m, 'flag', 'transformed+=normal*(uv.x*.3*sin(windT*5.-uv.x*7.)+uv.x*.1*sin(windT*8.3-uv.x*11.+uv.y*2.));'),
  };
}
