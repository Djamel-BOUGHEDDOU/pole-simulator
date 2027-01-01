/* Motion blur: a camera keeps its shutter open for a part of each frame, and what moves across the picture in that time is smeared along
   its way. When the view turns or the player runs, the world streaks a little, as on film, and a turn looks smooth instead of like a row
   of still pictures.

   It needs the finished picture and the distance of every point of it, so the frame is drawn into a picture first and a second pass
   smears it on the way to the screen. That is a whole screen of extra work for the graphics chip: only the highest level has it, and the
   first thing dropped when frames get slow. The way each point moved is worked out from where the camera was one frame ago; things that
   move by themselves are smeared as if they stood still. The player's own body moves with the camera and is kept sharp.

   The sums are functions here, tested without a browser; the shader is made of the same numbers and test_shaders.py runs it. */

/** Pictures read along the way of each point. */
export const SAMPLES = 8;
/** The part of a frame for which the shutter is open: 0.5 is the half turn of a film camera. */
export const SHUTTER = 0.5;
/** The longest smear, as a part of the size of the picture. */
export const LONGEST = 0.04;
/** A camera that moved further than this in one frame, or turned by more than this angle, did not travel: it was put somewhere else, and
 *  nothing is smeared. */
export const JUMP = 2.5, SWING = 0.6;
/** Around the player's body: the part of its height added above and below, and how far before and behind it counts as the body. */
const MARGIN = 0.12, DEEP = 1.4;

/** 16 numbers, column by column, as Three.js keeps a matrix. */
type Mat = ArrayLike<number>;
const through = (m: Mat, x: number, y: number, z: number, w: number): [number, number, number, number] =>
  [m[0] * x + m[4] * y + m[8] * z + m[12] * w, m[1] * x + m[5] * y + m[9] * z + m[13] * w, m[2] * x + m[6] * y + m[10] * z + m[14] * w, m[3] * x + m[7] * y + m[11] * z + m[15] * w];

/** The way a point of the picture came during the time the shutter was open, in parts of the picture's width and height.
 *  uv: where it is now, 0 to 1 from the left and from the bottom. depth: what the depth picture holds there, 0 near to 1 far.
 *  back: from the picture to the world, now. was: from the world to the picture, one frame ago. */
export function smear(uv: readonly [number, number], depth: number, back: Mat, was: Mat): [number, number] {
  const w = through(back, uv[0] * 2 - 1, uv[1] * 2 - 1, depth * 2 - 1, 1), o = through(was, w[0] / w[3], w[1] / w[3], w[2] / w[3], 1);
  if (o[3] <= 0) return [0, 0]; // it was behind the camera
  const v = [(uv[0] - (o[0] / o[3] * 0.5 + 0.5)) * SHUTTER, (uv[1] - (o[1] / o[3] * 0.5 + 0.5)) * SHUTTER], l = Math.hypot(v[0], v[1]);
  return l > LONGEST ? [v[0] * LONGEST / l, v[1] * LONGEST / l] : [v[0], v[1]];
}

export const SMEAR_GLSL = `uniform mat4 back,was;
vec2 smear(vec2 uv,float depth){vec4 w=back*vec4(uv*2.-1.,depth*2.-1.,1.);vec4 o=was*vec4(w.xyz/w.w,1.);if(o.w<=0.)return vec2(0.);
 vec2 v=(uv-(o.xy/o.w*.5+.5))*${SHUTTER.toFixed(3)};float l=length(v);return l>${LONGEST.toFixed(4)}?v*(${LONGEST.toFixed(4)}/l):v;}`;

/** How far in front of the camera a point is, from what the depth picture holds. */
export const away = (depth: number, near: number, far: number) => near * far / (far - depth * (far - near));

export interface Held { u: number; v: number; away: number; wide: number; high: number; deep: number }
/** Where the player's body is in the picture: its middle, how far it is, and half its width and height there. Nothing when it is behind
 *  the camera. at: the feet. view: from the world to the camera. lens: the camera's projection. */
export function bodyInPicture(at: { x: number; y: number; z: number }, tall: number, wide: number, view: Mat, lens: Mat): Held | null {
  const c = through(view, at.x, at.y + tall / 2, at.z, 1), far = -c[2];
  if (far <= 0.1) return null;
  const p = through(lens, c[0], c[1], c[2], 1);
  return { u: p[0] / p[3] * 0.5 + 0.5, v: p[1] / p[3] * 0.5 + 0.5, away: far, wide: wide / 2 * lens[0] / far / 2, high: tall * (0.5 + MARGIN) * lens[5] / far / 2, deep: DEEP };
}
/** Is this point of the picture a part of the player's body? */
export const isHeld = (uv: readonly [number, number], far: number, b: Held | null) =>
  !!b && ((uv[0] - b.u) / b.wide) ** 2 + ((uv[1] - b.v) / b.high) ** 2 <= 1 && Math.abs(far - b.away) <= b.deep;

/** The same two sums for the shader: how far a point is, and whether it is a part of the body. */
export const MASK_GLSL = `uniform vec4 body;uniform vec3 bodySize;uniform vec2 range;
float away(float depth){return range.x*range.y/(range.y-depth*(range.y-range.x));}
float held(vec2 uv,float depth){vec2 d=(uv-body.xy)/bodySize.xy;return step(dot(d,d),1.)*step(abs(away(depth)-body.z),bodySize.z);}`;

const VERTEX = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
/** Colours are added as light, not as the numbers of the picture: those are roots of it (render/daylight.ts). Each point starts its row of
 *  readings a little earlier or later than its neighbours: without that, the few readings show as so many copies of every edge.
 *  The depth picture is read with all its digits: a phone's chip is allowed to read a picture with 8 bits only when nothing is said, and
 *  then a wall 50 m away and one 60 m away are the same distance. */
export const BLUR_FRAGMENT = `uniform sampler2D picture;uniform highp sampler2D deep;uniform vec2 pixel;varying vec2 vUv;
${SMEAR_GLSL}
${MASK_GLSL}
void main(){
 float depth=texture2D(deep,vUv).x;vec3 here=texture2D(picture,vUv).rgb;vec2 v=smear(vUv,depth),steps=v/pixel;
 if(dot(steps,steps)<1.||held(vUv,depth)>.5){gl_FragColor=vec4(here,1.);return;}
 vec3 sum=vec3(0.);float n=0.,shift=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 for(int i=0;i<${SAMPLES};i++){vec2 at=vUv+v*((float(i)+shift)/${SAMPLES}.-.5);float keep=1.-held(at,texture2D(deep,at).x);vec3 c=texture2D(picture,at).rgb;sum+=c*c*keep;n+=keep;}
 gl_FragColor=vec4(n>0.?sqrt(sum/n):here,1.);}`;

/** rd: the renderer. Returns draw(scene, camera, moved, body): moved is false after a jump of the camera, when nothing is to be smeared;
 *  body is where the player's feet are, how tall and how wide the body is, or nothing. stop() gives everything back. */
export function createMotionBlur(T: any, rd: any) {
  const size = new T.Vector2(), now = new T.Matrix4(), before = new T.Matrix4(), stood = new T.Vector3(), looks = new T.Vector3(), looked = new T.Vector3(), near = Math.cos(SWING);
  rd.getDrawingBufferSize(size);
  const deep = new T.DepthTexture(size.x, size.y, T.UnsignedIntType);
  const picture = new T.WebGLMultisampleRenderTarget(size.x, size.y, { depthTexture: deep, stencilBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter });
  const uniforms = { picture: { value: picture.texture }, deep: { value: deep }, back: { value: new T.Matrix4() }, was: { value: new T.Matrix4() }, body: { value: new T.Vector4(-9, -9, 0, 0) }, bodySize: { value: new T.Vector3(1, 1, 0) }, range: { value: new T.Vector2(1, 2) }, pixel: { value: new T.Vector2(1, 1) } };
  const pane = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: BLUR_FRAGMENT, depthTest: false, depthWrite: false }));
  pane.frustumCulled = false;
  const flat = new T.Scene(), straight = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  flat.add(pane);
  let first = true;
  return {
    draw(scene: any, camera: any, moved: boolean, body: { x: number; y: number; z: number; tall: number; wide: number } | null) {
      rd.getDrawingBufferSize(size);
      const resized = size.x != picture.width || size.y != picture.height; // a phone turned on its side, or fewer points drawn to go faster
      if (resized) picture.setSize(size.x, size.y);
      camera.updateMatrixWorld();
      camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
      now.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      uniforms.back.value.copy(now).invert();
      camera.getWorldDirection(looks);
      uniforms.was.value.copy(moved && !first && !resized && camera.position.distanceTo(stood) < JUMP && looks.dot(looked) > near ? before : now);
      uniforms.range.value.set(camera.near, camera.far);
      uniforms.pixel.value.set(1 / size.x, 1 / size.y);
      const b = body && bodyInPicture(body, body.tall, body.wide, camera.matrixWorldInverse.elements, camera.projectionMatrix.elements);
      if (b) { uniforms.body.value.set(b.u, b.v, b.away, 0); uniforms.bodySize.value.set(b.wide, b.high, b.deep); } else uniforms.body.value.set(-9, -9, 0, 0);
      rd.setRenderTarget(picture); rd.render(scene, camera);
      // two passes make one frame: what the first drew is added to what the second drew, so that the counts are those of the frame.
      // Only when the renderer started to count again at the second pass: one that draws nothing, or that adds up by itself, is left alone
      const drawn = rd.info.render, { calls, triangles, points, lines, frame } = drawn;
      rd.setRenderTarget(null); rd.render(flat, straight);
      if (drawn.frame != frame) { drawn.calls += calls; drawn.triangles += triangles; drawn.points += points; drawn.lines += lines; drawn.frame = frame; }
      before.copy(now); stood.copy(camera.position); looked.copy(looks); first = false;
    },
    stop() { picture.dispose(); deep.dispose(); pane.geometry.dispose(); pane.material.dispose(); },
  };
}
