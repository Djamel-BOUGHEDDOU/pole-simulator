/* Fur: a coat drawn as thin shells around a body, each a little further out, on which only the hairs are painted.
   The groom says for every corner of the body how long its hair is and where its tip lies: combed along the body, not standing on end.
   All shells of a part are one draw: copies of it that differ by one number, how far out they are. */

type Vec3 = [number, number, number];
/** One region of a coat. long: the length of its hair, in the units of the model. lay: how far it is combed down: 0 straight out of the skin, 1 flat on it. */
export interface Coat { long: number; lay: number }
interface Shader { vertexShader: string; fragmentShader: string; uniforms: Record<string, unknown> }

/** Hairs across one unit of the model. */
export const DENSITY = 90;
/** The shortest hair, as a part of the longest. */
const SHORT = 0.5;
/** How wide a hair is at its root and at its tip: its radius squared, where 0.25 fills the room one hair has. */
const ROOT = 0.5, TIP = 0.1;
/** Little light reaches the skin between the hairs: the painted colour is multiplied by this at the root and at the tip. */
const DEEP = 0.7, BRIGHT = 1.05;
/** From here to there from the camera, units, the hairs close into a smooth coat: smaller than a pixel they would only flicker. */
const CLOSE_FROM = 9, CLOSE_TO = 18;
const dec = (n: number) => (Number.isInteger(n) ? n.toFixed(1) : String(n));

/** The groom of a model made of parts: four numbers for each corner, where the tip of its hair lies from its root, and the length of the hair.
 *  normals: three numbers for each corner, of any length (packed ones are not of length 1). counts: how many corners each part has, in their order.
 *  coats: the coat of each part, null for none (a collar, an eye). comb: the way the hair is combed, in the space of the model. */
export function groom(normals: ArrayLike<number>, counts: readonly number[], coats: readonly (Coat | null)[], comb: Vec3): Float32Array {
  const corners = normals.length / 3, inParts = counts.reduce((sum, n) => sum + n, 0);
  if (counts.length != coats.length) throw new Error(`${coats.length} coats for ${counts.length} parts`);
  if (inParts != corners) throw new Error(`The parts have ${inParts} corners, the model has ${corners}`);
  const out = new Float32Array(corners * 4), c = Math.hypot(comb[0], comb[1], comb[2]) || 1, cx = comb[0] / c, cy = comb[1] / c, cz = comb[2] / c;
  let i = 0;
  counts.forEach((count, part) => {
    const coat = coats[part];
    for (const end = i + count; i < end; i++) {
      if (!coat) continue;
      const l = Math.hypot(normals[i * 3], normals[i * 3 + 1], normals[i * 3 + 2]) || 1, nx = normals[i * 3] / l, ny = normals[i * 3 + 1] / l, nz = normals[i * 3 + 2] / l;
      // the comb along the skin: what is left of it without the part that goes into the skin or out of it
      const into = cx * nx + cy * ny + cz * nz, tx = cx - into * nx, ty = cy - into * ny, tz = cz - into * nz, along = Math.hypot(tx, ty, tz);
      const lay = along > 1e-6 ? coat.lay : 0, k = lay / (along || 1), x = nx * (1 - lay) + tx * k, y = ny * (1 - lay) + ty * k, z = nz * (1 - lay) + tz * k, s = coat.long / Math.hypot(x, y, z);
      out[i * 4] = x * s; out[i * 4 + 1] = y * s; out[i * 4 + 2] = z * s; out[i * 4 + 3] = coat.long;
    }
  });
  return out;
}

/** Where a hair is, from its root, at the part s of its length (0 the skin, 1 the tip): it leaves the skin straight and bends to its tip. */
export function hairAt(normal: Vec3, tip: Vec3, long: number, s: number): Vec3 {
  const out = long * s * (1 - s), bent = s * s;
  return [normal[0] * out + tip[0] * bent, normal[1] * out + tip[1] * bent, normal[2] * out + tip[2] * bent];
}

/** hairAt for the vertex shader of a lit material: it moves the corner of a shell. */
export const FUR_VERTEX = 'vFur=vec4(position,furLayer);transformed+=objectNormal*(furGroom.w*furLayer*(1.0-furLayer))+furGroom.xyz*(furLayer*furLayer);';
/** Which pixels of a shell are hair. The hairs stand where they stand on the body itself, so they line up from shell to shell. */
export const FUR_FRAGMENT = `vec3 furCell=vFur.xyz*${dec(DENSITY)},furIn=fract(furCell)-0.5;
float furLong=fract(sin(dot(floor(furCell),vec3(12.9898,78.233,37.719)))*43758.5453);
// thick at the root and thin at the tip, and not every hair as long as the coat. furSolid: far away they close up
if(dot(furIn,furIn)>mix(${dec(ROOT)},${dec(TIP)},vFur.w)+furSolid||vFur.w>${dec(SHORT)}+${dec(1 - SHORT)}*furLong+furSolid)discard;
float furShade=mix(${dec(DEEP)},${dec(BRIGHT)},vFur.w)*mix(0.9+0.2*furLong,1.0,min(furSolid,1.0));
diffuseColor.rgb*=furShade;`;

/** onBeforeCompile of a coat. One function for all coats, so that Three.js r128 gives them one program: it tells programs apart by this text. */
export function furShader(this: { userData: { solid: { value: number } } }, shader: Shader): void {
  const put = (text: string, at: string, code: string) => {
    if (!text.includes(at)) throw new Error(`Three.js changed its lit shader: ${at}`);
    return text.replace(at, `${at}\n${code}`);
  };
  shader.uniforms.furSolid = this.userData.solid;
  // a part without hair has no shell: its corners are sent off the screen
  shader.vertexShader = put(put(put(shader.vertexShader, '#include <common>', 'attribute vec4 furGroom;attribute float furLayer;varying vec4 vFur;'), '#include <begin_vertex>', FUR_VERTEX), '#include <project_vertex>', 'if(furGroom.w<=0.0)gl_Position=vec4(2.0,2.0,2.0,1.0);');
  shader.fragmentShader = put(put(shader.fragmentShader, '#include <common>', 'varying vec4 vFur;uniform float furSolid;'), '#include <map_fragment>', FUR_FRAGMENT);
}

/** Coats of this many layers. any: Three.js r128 has no types. */
export function createFur(T: any, layers: number) {
  const same = new T.Matrix4();
  return {
    layers,
    /** The coat of one animal: the material of its shells, and near() to call for each picture with how far the camera is. */
    coat() {
      const solid = { value: 0 }, material = new T.MeshLambertMaterial({ vertexColors: true });
      material.userData.solid = solid;
      material.onBeforeCompile = furShader;
      return { material, near(far: number) { solid.value = Math.min(1.5, Math.max(0, (far - CLOSE_FROM) / (CLOSE_TO - CLOSE_FROM))); } };
    },
    /** The hair of one part of a body, to put where that part is. tips: its groom. longest: its longest hair. */
    shell(body: any, tips: Float32Array, longest: number, material: any) {
      const g = new T.BufferGeometry();
      for (const name of Object.keys(body.attributes)) g.setAttribute(name, body.attributes[name]); // the same corners, not a copy
      g.setIndex(body.index);
      g.setAttribute('furGroom', new T.BufferAttribute(tips, 4));
      g.setAttribute('furLayer', new T.InstancedBufferAttribute(Float32Array.from({ length: layers }, (_, i) => (i + 1) / layers), 1));
      if (!body.boundingSphere) body.computeBoundingSphere();
      g.boundingSphere = new T.Sphere(body.boundingSphere.center.clone(), body.boundingSphere.radius + longest);
      const shell = new T.InstancedMesh(g, material, layers);
      for (let i = 0; i < layers; i++) shell.setMatrixAt(i, same);
      shell.castShadow = false;
      shell.frustumCulled = true; // all copies are in one place
      return shell;
    },
    /** Gives back what shell() took from the graphics chip. The corners belong to the body, which other animals wear too: they are
     *  taken out first, so that only the hair is forgotten. */
    drop(shell: any) {
      const g = shell.geometry;
      for (const name of Object.keys(g.attributes)) if (name != 'furGroom' && name != 'furLayer') g.deleteAttribute(name);
      g.setIndex(null);
      g.dispose();
      shell.dispose();
    },
  };
}
