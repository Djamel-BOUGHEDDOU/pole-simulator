// The same room boundaries and switch uniforms drive both the architecture
// and the people in it, including remote players in a different classroom.
export const teachingRoom = `
  vec2 teachingRoom(vec2 p) {
    if (p.x > 11.0 && p.y > -2.0 && p.y < 12.0) return vec2(1.0, schoolSwitches.x);
    if (p.x < -11.0 && p.y > -16.0 && p.y < -2.0) return vec2(1.0, schoolSwitches.y);
    if (abs(p.x) < 22.0 && p.y < -24.0) return vec2(1.0, schoolSwitches.z);
    return vec2(0.0);
  }
`;
export const personLights = {
  origin: { value: new Float32Array([0, -10000]) },
  switches: { value: new Float32Array(3) },
};
