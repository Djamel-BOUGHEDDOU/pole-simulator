/* Surfaces that shine the way real ones do (PBR): glass walls, metal, the paint of cars.

   Three.js r128 has the material (roughness and metalness, and a mirror image that gets stronger at a flat angle). What it needs is
   something to reflect: here it is the sky of sky.ts, photographed into a small cube about once a minute of the game, so a glass
   wall is blue at noon and orange in the evening. The ground in the picture is a flat colour.

   It costs more for each pixel than the old shine, so the two lower quality levels keep the old one: size 0. */
import { PROBE_RANGE } from './sky.ts';

/** From the old shine (Blinn-Phong, 0 is dull) to roughness (1 is dull, 0 a mirror): the two describe the same spread of light when
 *  roughness to the power of 4 is 2 / (shininess + 2). */
export const roughnessOf = (shininess: number) => Math.pow(2 / (Math.max(shininess, 0) + 2), 0.25);

/** The old materials said how much light they reflect (a grey, as 0xrrggbb). Paint reflects little, metal much. */
export function metalnessOf(specular: number): number {
  const grey = (0.3 * (specular >> 16 & 255) + 0.59 * (specular >> 8 & 255) + 0.11 * (specular & 255)) / 255;
  return Math.min(1, Math.max(0, (grey - 0.13) / 0.5));
}

/** This many minutes of the game between two pictures of the sky. */
const MINUTES = 1.5;

/** size: the width of the picture of the sky, 0 for the old shine. any: Three.js r128 has no types. */
export function createShine(T: any, size: number) {
  const target = size ? new T.WebGLCubeRenderTarget(size, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, encoding: T.GammaEncoding }) : null;
  const eye = target && new T.CubeCamera(1, 3000, target), world = target && new T.Scene();
  const mirror = target ? { envMap: target.texture, envMapIntensity: PROBE_RANGE } : {};
  let seen = -1e9;
  return {
    physical: !!target,
    /** Anything plain that shines: the arguments of the old MeshPhongMaterial. */
    solid(color: any, shininess: number, specular: number) {
      return target ? new T.MeshStandardMaterial({ color, roughness: roughnessOf(shininess), metalness: metalnessOf(specular), side: T.DoubleSide, ...mirror })
        : new T.MeshPhongMaterial({ color, shininess, specular, side: T.DoubleSide });
    },
    /** A wall of glass. Its picture stays, and the sky is reflected over it. */
    glass(map: any) {
      return target ? new T.MeshStandardMaterial({ map, roughness: 0.1, metalness: 0.55, side: T.DoubleSide, ...mirror })
        : new T.MeshPhongMaterial({ map, shininess: 95, specular: 0x8fa6b8, side: T.DoubleSide });
    },
    /** The body of a car, coloured by its corners. Without reflections it is a small, tight glint: on a rounded body a broad one washes
     *  over a whole side, and the windows are lost in it. */
    paint() {
      return target ? new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.5, ...mirror })
        : new T.MeshPhongMaterial({ vertexColors: true, shininess: 160, specular: 0x14161a });
    },
    /** probe: the sky as sky.ts draws it for reflections. */
    watch(probe: any) { if (world) world.add(probe); },
    /** Takes a new picture of the sky when the minute has moved. Call it before the picture of the game is drawn. */
    update(renderer: any, minute: number) {
      if (!eye || Math.abs(minute - seen) < MINUTES) return;
      seen = minute;
      eye.update(renderer, world);
    },
  };
}
