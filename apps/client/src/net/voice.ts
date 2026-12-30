import { loudness, type Signal, type VoiceMsg, type VoiceNews } from '@pole/shared';

export type Mic = 'off' | 'hold' | 'open';
interface Peer { pc: RTCPeerConnection; send: RTCRtpSender; audio: HTMLAudioElement; meter: AnalyserNode | null; early: Signal[]; ready: boolean; loud: number }
interface Hooks {
  /** My number. The smaller one of two calls the other. */
  id(): number;
  send(m: VoiceMsg): void;
  /** The body of a player, null when out of sight. */
  at(id: number): { x: number; z: number } | null | undefined;
  me: { x: number; z: number };
  muted(id: number): boolean;
  changed(): void;
  problem(text: string): void;
}
const LOUD = 0.012, STAY = 350; // how strong a voice must be to count as speaking, and how long the sign stays after it

/** Voices of nearby players, straight from phone to phone. The server says to whom; this connects, fades with distance and mutes. */
export function createVoice(h: Hooks) {
  const peers = new Map<number, Peer>(), lastLoud = new Map<number, number>();
  let mic: Mic = 'off', hear = true, held = false, track: MediaStreamTrack | null = null, ice: RTCIceServer[] = [], on = false, banned = false, ctx: AudioContext | null = null, mine: AnalyserNode | null = null, asking: Promise<boolean> | null = null;
  const buf = new Float32Array(512);

  const speaking = () => !!track && !banned && (mic == 'open' || (mic == 'hold' && held));
  function apply() {
    if (track) track.enabled = speaking();
    const want = !banned && (hear || mic != 'off');
    if (want != on) { on = want; h.send(['on', on ? 1 : 0]); if (!on) for (const id of [...peers.keys()]) drop(id); }
    h.changed();
  }

  function meter(s: MediaStream) {
    try {
      ctx ??= new AudioContext();
      void ctx.resume();
      const a = ctx.createAnalyser();
      a.fftSize = 512;
      ctx.createMediaStreamSource(s).connect(a); // only measured, not played from here
      return a;
    } catch { return null; }
  }
  function level(a: AnalyserNode | null) {
    if (!a) return 0;
    a.getFloatTimeDomainData(buf);
    let s = 0;
    for (const v of buf) s += v * v;
    return Math.sqrt(s / buf.length);
  }

  function drop(id: number) {
    const p = peers.get(id);
    if (!p) return;
    peers.delete(id);
    p.pc.onconnectionstatechange = p.pc.onicecandidate = p.pc.ontrack = null;
    p.pc.close();
    p.audio.srcObject = null;
    p.audio.remove();
  }

  function connect(id: number, call: boolean) {
    drop(id);
    const pc = new RTCPeerConnection({ iceServers: ice }), audio = new Audio();
    audio.autoplay = true;
    audio.volume = 0; // until the distance is known
    const p: Peer = { pc, audio, send: null!, meter: null, early: [], ready: false, loud: 0 };
    peers.set(id, p);
    pc.ontrack = e => { const s = new MediaStream([e.track]); audio.srcObject = s; void audio.play().catch(() => {}); p.meter = meter(s); };
    pc.onicecandidate = e => { if (e.candidate) h.send(['sig', id, { ice: e.candidate.candidate, mid: e.candidate.sdpMid ?? '0' }]); };
    pc.onconnectionstatechange = () => {
      h.changed();
      if (pc.connectionState == 'failed') setTimeout(() => { if (peers.get(id) == p) { if (call) void offer(id); else drop(id); } }, 2000);
    };
    if (call) p.send = pc.addTransceiver('audio', { direction: 'sendrecv' }).sender;
    return p;
  }
  /** The voice goes through the line that is already open, so nothing has to be agreed again. */
  async function feed(p: Peer) {
    if (!p.send) return;
    await p.send.replaceTrack(track);
    const q = p.send.getParameters();
    if (track && q.encodings?.length) { q.encodings[0].maxBitrate = 24000; await p.send.setParameters(q).catch(() => {}); }
  }
  async function offer(id: number) {
    const p = connect(id, true);
    await feed(p);
    await p.pc.setLocalDescription(await p.pc.createOffer());
    if (peers.get(id) == p) h.send(['sig', id, { type: 'offer', sdp: p.pc.localDescription!.sdp }]);
  }
  async function signal(id: number, s: Signal) {
    let p = peers.get(id);
    if ('sdp' in s) {
      if (s.type == 'offer') {
        p = connect(id, false);
        await p.pc.setRemoteDescription(s);
        const t = p.pc.getTransceivers()[0];
        t.direction = 'sendrecv';
        p.send = t.sender;
        await feed(p);
        await p.pc.setLocalDescription(await p.pc.createAnswer());
        if (peers.get(id) != p) return;
        h.send(['sig', id, { type: 'answer', sdp: p.pc.localDescription!.sdp }]);
      } else if (p && p.pc.signalingState == 'have-local-offer') await p.pc.setRemoteDescription(s); else return;
      p.ready = true;
      for (const e of p.early.splice(0)) await add(p, e);
    } else if (p) { if (p.ready) await add(p, s); else p.early.push(s); }
  }
  const add = (p: Peer, s: Signal) => 'ice' in s ? p.pc.addIceCandidate({ candidate: s.ice, sdpMid: s.mid }).catch(() => {}) : undefined;

  /** Asks for the microphone. The browser only allows it on https pages (and on localhost). */
  function getMic(): Promise<boolean> {
    if (track?.readyState == 'live') return Promise.resolve(true);
    return asking ??= (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) { h.problem('The microphone only works on an https address. You can still hear the others.'); return false; }
        const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
        track = s.getAudioTracks()[0];
        track.enabled = false;
        track.onended = () => { track = null; void setMic('off'); };
        mine = meter(s);
        for (const p of peers.values()) await feed(p);
        return true;
      } catch (e) {
        h.problem((e as Error).name == 'NotAllowedError' ? 'The microphone is blocked. Allow it in the browser settings of this page.' : 'No microphone found.');
        return false;
      } finally { asking = null; }
    })();
  }
  async function setMic(m: Mic) {
    if (m != 'off' && !await getMic()) m = 'off';
    mic = m; held = false;
    if (m == 'off' && track) { track.stop(); track = null; mine = null; for (const p of peers.values()) await feed(p); } // the red dot of the phone goes away
    apply();
  }

  return {
    async news(m: VoiceNews) {
      try {
        if (m[0] == 'ice') ice = m[1] as RTCIceServer[];
        else if (m[0] == 'banned') { banned = true; await setMic('off'); for (const id of [...peers.keys()]) drop(id); h.problem('You were removed from the voice chat.'); }
        else if (m[0] == 'near') {
          for (const id of [...peers.keys()]) if (!m[1].includes(id)) drop(id);
          for (const id of m[1]) if (!peers.has(id) && h.id() < id) await offer(id);
          h.changed();
        } else if (on) await signal(m[1], m[2]);
      } catch (e) { console.warn('voice', (e as Error).message); } // the other phone left in the middle: the server will say so
    },
    setMic,
    set hear(v: boolean) { hear = v; apply(); },
    get hear() { return hear; },
    get mic() { return mic; },
    hold(v: boolean) { if (held != v) { held = v; apply(); } },
    get live() { return speaking(); },
    get banned() { return banned; },
    /** After the connection came back, the server has to be told again. */
    again() { for (const id of [...peers.keys()]) drop(id); on = false; apply(); },
    /** Several times a second: volume by distance, and who is speaking. */
    update() {
      const now = performance.now();
      for (const [id, p] of peers) {
        const b = h.at(id), v = b && hear && !h.muted(id) ? loudness(Math.hypot(b.x - h.me.x, b.z - h.me.z)) : 0;
        if (Math.abs(p.audio.volume - v) > 0.01 || (!v && p.audio.volume)) p.audio.volume = v;
        p.audio.muted = !v;
        p.loud = level(p.meter);
        if (p.loud > LOUD) lastLoud.set(id, now);
      }
      if (speaking() && level(mine) > LOUD) lastLoud.set(0, now);
    },
    /** 0 is me. */
    speaks(id: number) { return performance.now() - (lastLoud.get(id) ?? -1e9) < STAY && (id == 0 ? speaking() : hear && !h.muted(id) && peers.has(id)); },
    get peers() { return [...peers].map(([id, p]) => ({ id, state: p.pc.connectionState, volume: p.audio.muted ? 0 : p.audio.volume, level: p.loud })); },
  };
}
