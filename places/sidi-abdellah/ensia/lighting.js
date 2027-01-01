import { teachingRoom, personLights } from './person-light.js';
// Project from each floor fragment toward the court roof. At each opening,
// the same ray passes through the arch, piers, or the gallery window.
const sunlight = `
  uniform vec2 schoolSunRay;
  uniform vec3 schoolSunColor;
  uniform float schoolSunStrength;
  uniform float tdDoorOpen;

  float opening(float p, float lo, float hi, float edge) {
    return smoothstep(lo - edge, lo + edge, p) * (1.0 - smoothstep(hi - edge, hi + edge, p));
  }

  // Closest approach to a pier across the part of the ray inside its depth.
  float pierLight(vec2 p, vec2 roof, float z, float depth, float x, float width) {
    vec2 span = clamp((vec2(z - depth, z + depth) - p.y) / (roof.y - p.y), 0.0, 1.0);
    float depthGap = max(p.y - z, z - roof.y);
    float overlap = 1.0 - smoothstep(depth - 0.10, depth + 0.24, depthGap);
    if (overlap <= 0.001) return 1.0;
    vec2 at = mix(vec2(p.x), vec2(roof.x), span);
    float lo = min(at.x, at.y);
    float hi = max(at.x, at.y);
    float gap = max(lo - x, x - hi);
    return mix(1.0, smoothstep(width - 0.10, width + 0.24, gap), overlap);
  }

  float courtSun(vec2 p) {
    vec2 roof = p + schoolSunRay * 7.95;
    float amount = opening(roof.x, -11.0, 11.0, 0.32) * opening(roof.y, -16.0, 12.0, 0.32);
    if (amount <= 0.002) return 0.0;
    if (p.x > 11.0 && tdDoorOpen < 0.5) return 0.0;
    if (abs(p.x) > 11.0) {
      float delta = roof.x - p.x;
      if (abs(roof.x) >= 11.0 || abs(delta) < 0.001) return 0.0;
      float t = (sign(p.x) * 11.0 - p.x) / delta;
      amount *= opening(mix(p.y, roof.y, t), 3.0, 7.0, 0.17) * (1.0 - smoothstep(3.75, 4.12, t * 7.95));
    }
    if (p.y < -16.0) {
      float t = (-16.0 - p.y) / (roof.y - p.y);
      float x = abs(mix(p.x, roof.x, t));
      float height = t * 7.95;
      float sideDoor = opening(x, 4.90, 9.20, 0.16) * (1.0 - smoothstep(3.80, 4.14, height));
      float windowPane = (1.0 - smoothstep(4.48, 4.70, x)) * opening(height, 1.34, 3.05, 0.17);
      windowPane *= mix(0.42, 1.0, smoothstep(0.04, 0.19, abs(mod(x + 0.75, 1.50) - 0.75)));
      amount *= sideDoor + windowPane * 0.62;
      amount *= pierLight(p, roof, -17.0, 0.44, -4.2, 0.39) * pierLight(p, roof, -17.0, 0.44, 4.2, 0.39);
      amount *= pierLight(p, roof, -17.0, 0.44, -10.0, 0.39) * pierLight(p, roof, -17.0, 0.44, 10.0, 0.39);
    }
    if (abs(p.y + 2.0) < 12.0) {
      amount *= pierLight(p, roof, -2.0, 1.52, -3.45, 0.47) * pierLight(p, roof, -2.0, 1.52, 3.45, 0.47);
      amount *= pierLight(p, roof, -2.0, 1.52, -9.65, 0.29) * pierLight(p, roof, -2.0, 1.52, 9.65, 0.29);
    }
    if (p.y > 7.0) {
      amount *= pierLight(p, roof, 12.0, 1.52, -3.45, 0.47) * pierLight(p, roof, 12.0, 1.52, 3.45, 0.47);
    }
    return amount;
  }
`;

const roomTint = `
  uniform vec3 schoolAmbient;
  uniform vec3 schoolSwitches;
  uniform float schoolDay;
  varying vec3 schoolPoint;

${teachingRoom}
`;

// The merged room geometry uses baked face shading. These uniforms supply
// the changing light without re-uploading its colours or touching campus lights.
export function schoolLighting(T, lobbySky, glassColor) {
  const ambient = { value: new T.Color() };
  const switches = personLights.switches;
  const day = { value: 1 };
  const skyTop = { value: new T.Color() };
  const skyEdge = { value: new T.Color() };
  const sunRay = { value: new T.Vector2() };
  const sunColor = { value: new T.Color() };
  const tdDoorOpen = { value: 0 };
  const sunStrength = { value: 0 };
  const sunDawn = new T.Color('#ffc085'), sunDay = new T.Color('#fff2d7');
  const nightAmbient = new T.Color('#565979'), dayAmbient = new T.Color('#e1dfdf');
  const twilightAmbient = new T.Color('#ba9da0');
  const nightTop = new T.Color('#121c43'), dayTop = new T.Color('#6cb3e8');
  const nightEdge = new T.Color('#343f6d'), dayEdge = new T.Color('#d6ebf7');
  const twilightTop = new T.Color('#5b73aa'), dawnEdge = new T.Color('#f7c0a5');
  const duskEdge = new T.Color('#ef9a81');

  function material(mat, surface, clip) {
    const floor = surface === 'floor', shell = surface === 'shell', fixtures = surface === 'walls';
    const point = floor ? 'vec3(position.x, 0.025, -position.y)' : 'position';
    mat.customProgramCacheKey = () => `ensia-${surface}`;
    mat.onBeforeCompile = shader => {
      if (clip) clip(shader);
      shader.uniforms.schoolAmbient = ambient;
      shader.uniforms.schoolSwitches = switches;
      shader.uniforms.schoolDay = day;
      if (floor) {
        shader.uniforms.schoolSunRay = sunRay;
        shader.uniforms.schoolSunColor = sunColor;
        shader.uniforms.schoolSunStrength = sunStrength;
        shader.uniforms.tdDoorOpen = tdDoorOpen;
      }
      if (shell) {
        shader.uniforms.schoolSkyTop = skyTop;
        shader.uniforms.schoolSkyEdge = skyEdge;
      }
      const emitter = fixtures ? 'varying float schoolEmitter;\n' : '';
      shader.vertexShader = 'varying vec3 schoolPoint;\n' + emitter
        + (fixtures ? 'attribute float schoolFixture;\n' : '')
        + shader.vertexShader.replace('#include <begin_vertex>', `
          #include <begin_vertex>
          schoolPoint = ${point};
          ${fixtures ? 'schoolEmitter = schoolFixture;' : ''}
        `);
      shader.fragmentShader = roomTint + emitter + (floor ? sunlight : '')
        + (shell ? 'uniform vec3 schoolSkyTop;\nuniform vec3 schoolSkyEdge;\n' : '')
        + shader.fragmentShader.replace('#include <color_fragment>', `
          #include <color_fragment>
          vec2 p = schoolPoint.xz;
          vec2 room = teachingRoom(p);
          float court = (1.0 - smoothstep(9.0, 11.0, abs(p.x))) *
            smoothstep(-17.0, -15.0, p.y) * (1.0 - smoothstep(11.0, 14.0, p.y));
          vec3 daylight = schoolAmbient * (1.0 + court * (0.13 + schoolDay * 0.03) - room.x * 0.16);
          vec3 tint = mix(daylight, vec3(1.04, 0.98, 0.87), room.y * 0.87);
          ${surface === 'signs' ? 'tint = mix(tint, vec3(1.0), 0.32);' : ''}
          vec3 paint = diffuseColor.rgb;
          diffuseColor.rgb *= tint;
          ${fixtures ? 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.97, 0.85), room.y * schoolEmitter * 0.92);' : ''}
          ${floor ? `
            if (schoolSunStrength > 0.01) {
              float direct = courtSun(p) * schoolSunStrength;
              diffuseColor.rgb += paint * schoolSunColor * direct * (1.0 - room.y * 0.24);
            }
          ` : ''}
          ${shell ? `
            if (schoolPoint.y > 7.96 && abs(p.x) < 11.01 && p.y > -16.01 && p.y < 12.01) {
              float zenith = 1.0 - max(abs(p.x) / 11.0, abs(p.y + 2.0) / 14.0);
              diffuseColor.rgb = mix(schoolSkyEdge, schoolSkyTop, smoothstep(0.0, 0.86, zenith));
            }
          ` : ''}
        `);
    };
    return mat;
  }

  function update(minute, lights = {}, doors = {}) {
    tdDoorOpen.value = doors.td ? 1 : 0;
    const morning = minute < 780;
    const { smoothstep } = T.MathUtils;
    const daylight = smoothstep(minute, 355, 490) * (1 - smoothstep(minute, 1045, 1220));
    const twilight = morning
      ? smoothstep(minute, 345, 410) * (1 - smoothstep(minute, 415, 510))
      : smoothstep(minute, 1035, 1130) * (1 - smoothstep(minute, 1155, 1240));
    day.value = daylight;
    ambient.value.copy(nightAmbient).lerp(dayAmbient, daylight).lerp(twilightAmbient, twilight * 0.48);
    skyTop.value.copy(nightTop).lerp(dayTop, daylight).lerp(twilightTop, twilight * 0.68);
    skyEdge.value.copy(nightEdge).lerp(dayEdge, daylight).lerp(morning ? dawnEdge : duskEdge, twilight * 0.87);
    lobbySky.copy(skyEdge.value).lerp(dayEdge, daylight * 0.55);
    glassColor.copy(skyTop.value).lerp(skyEdge.value, 0.36);
    switches.value[0] = lights.td === false ? 0 : 1;
    switches.value[1] = lights.lab === false ? 0 : 1;
    switches.value[2] = lights.amphi === false ? 0 : 1;

    // Same east-west travel and southern angle as the campus sun.
    const hour = (minute - 780) / 420;
    const elevation = 48 - 18 * Math.min(1, hour * hour);
    sunRay.value.set((-hour * 45 - 22) / elevation, 36 / elevation);
    sunColor.value.copy(sunDay).lerp(sunDawn, twilight);
    sunStrength.value = 0.35 * smoothstep(minute, 385, 505) * (1 - smoothstep(minute, 1050, 1170));
  }

  update(780);
  return { material, update };
}
