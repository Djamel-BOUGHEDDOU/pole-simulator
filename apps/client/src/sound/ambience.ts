/* What the campus sounds like: steps, wind, birds, crickets. Made by the page itself, so there is nothing to download. */

export const GROUND = { stone: 0, soft: 1, road: 2, floor: 3 } as const;
/** filter Hz, how narrow, seconds, loudness */
const STEPS: Record<number, [number, number, number, number]> = { 0: [1700, 0.9, 0.05, 0.5], 1: [520, 0.5, 0.1, 0.75], 2: [1050, 0.7, 0.06, 0.5], 3: [2300, 1.4, 0.045, 0.45] };
const KEY = 'polelife-ambience';
/** Steps at once are one noise: not more than one every so many seconds, besides your own. */
const CROWDED = 0.07;

export function createAmbience(audio: () => AudioContext | null | undefined) {
  let on = true, noise: AudioBuffer, out: GainNode | null = null, wind: GainNode, tone: BiquadFilterNode, next = 0, breeze = 0, last = 0;
  try { on = localStorage.getItem(KEY) != 'off'; } catch { /* no storage: on */ }

  /** Everything goes through one volume. Null until the player has touched the page: before that a browser allows no sound. */
  function ready(): AudioContext | null {
    const ac = audio();
    if (!ac || ac.state != 'running') return null;
    if (out?.context == ac) return ac;
    noise = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate);
    const a = noise.getChannelData(0);
    for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
    out = ac.createGain(); out.gain.value = on ? 1 : 0; out.connect(ac.destination);
    const s = ac.createBufferSource(); s.buffer = noise; s.loop = true;
    tone = ac.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 320;
    wind = ac.createGain(); wind.gain.value = 0;
    s.connect(tone).connect(wind).connect(out); s.start();
    return ac;
  }

  function place(ac: AudioContext, g: AudioNode, side: number) {
    if (!ac.createStereoPanner) return g.connect(out!);
    const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, side));
    g.connect(p).connect(out!);
  }

  /** Notes that slide from f to f * k. */
  function call(ac: AudioContext, notes: number, f: number, k: number, each: number, gap: number, v: number) {
    const g = ac.createGain(), o = ac.createOscillator(), t0 = ac.currentTime + 0.02;
    g.gain.setValueAtTime(0, t0);
    for (let i = 0; i < notes; i++) {
      const t = t0 + i * (each + gap);
      o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * k, t + each);
      g.gain.linearRampToValueAtTime(v, t + each * 0.3); g.gain.linearRampToValueAtTime(0, t + each); g.gain.setValueAtTime(0, t + each + gap * 0.9);
    }
    o.connect(g); place(ac, g, Math.random() * 1.6 - 0.8);
    o.start(t0); o.stop(t0 + notes * (each + gap));
    o.onended = () => g.disconnect();
  }

  return {
    get on() { return on; },
    toggle() {
      on = !on;
      if (out) out.gain.value = on ? 1 : 0;
      try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* only for this visit then */ }
    },
    /** Once per picture. minute: of the day. */
    step(dt: number, minute: number, inside: boolean) {
      const ac = on && ready();
      if (!ac) return;
      breeze += dt;
      const gust = 0.5 + 0.3 * Math.sin(breeze * 0.37) + 0.2 * Math.sin(breeze * 0.91 + 1);
      wind.gain.setTargetAtTime(inside ? 0.006 : 0.02 + 0.03 * gust, ac.currentTime, 0.4);
      tone.frequency.setTargetAtTime(inside ? 160 : 240 + 260 * gust, ac.currentTime, 0.4);
      if ((next -= dt) > 0) return;
      const day = minute > 370 && minute < 1130;
      next = day ? 1.5 + Math.random() * 5 : 0.7 + Math.random() * 0.9;
      if (inside) return;
      if (day) call(ac, 2 + Math.floor(Math.random() * 4), 2600 + Math.random() * 1900, Math.random() < 0.5 ? 1.25 : 0.8, 0.07, 0.05, 0.012);
      else call(ac, 3, 4200 + Math.random() * 250, 1.01, 0.035, 0.025, 0.006);
    },
    /** One foot on the ground. near: 1 at the ear, 0 out of hearing. side: -1 left, 1 right. */
    foot(ground: number, near: number, side: number, own: boolean, hard = 1) {
      const ac = on && near > 0.03 && ready();
      if (!ac) return;
      const t = ac.currentTime;
      if (!own) { if (t - last < CROWDED) return; last = t; }
      const [f, q, d, v] = STEPS[ground], s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = noise; b.type = 'bandpass'; b.frequency.value = f * (0.85 + Math.random() * 0.3); b.Q.value = q;
      g.gain.setValueAtTime(v * 0.16 * near * near * hard * (own ? 1 : 0.7), t); g.gain.exponentialRampToValueAtTime(0.0004, t + d * (hard > 1 ? 1.6 : 1));
      s.connect(b).connect(g); place(ac, g, side);
      s.start(t, Math.random() * 2.5, d * 2);
      s.onended = () => g.disconnect();
    },
    /** For the tests. */
    get playing() { return !!out && on; },
  };
}
