import { HEARD_FOR, hearing, type RTCIceServerLike, type VoiceMsg, type VoiceNews } from '@pole/shared';

interface Talker { id: number; name: string; body: { x: number; z: number }; send(m: VoiceNews): void }
/** Helps two phones find each other across the internet. Not needed on one Wi-Fi. ICE_SERVERS: JSON, for a relay server of our own later. */
const ICE: RTCIceServerLike[] = process.env.ICE_SERVERS ? JSON.parse(process.env.ICE_SERVERS) : [{ urls: 'stun:stun.cloudflare.com:3478' }];

/** Decides who hears whom, and passes the connection messages between those two only. The sound itself goes from phone to phone and is never here. */
export function createVoice(talker: (id: number) => Talker | undefined) {
  const on = new Set<number>(), banned = new Set<number>(), told = new Map<number, string>(), met = new Map<string, number>();
  let near = new Map<number, Set<number>>();
  return {
    message(t: Talker, m: VoiceMsg) {
      if (banned.has(t.id)) t.send(['banned']);
      else if (m[0] == 'on') {
        told.delete(t.id);
        if (m[1]) { on.add(t.id); t.send(['ice', ICE]); } else on.delete(t.id);
      } else if (near.get(t.id)?.has(m[1])) talker(m[1])?.send(['sig', t.id, m[2]]);
    },
    /** A few times a second. */
    step() {
      const all = [...on].map(id => talker(id)).filter(t => !!t);
      near = hearing(all.map(t => ({ id: t.id, x: t.body.x, z: t.body.z })), near);
      for (const t of all) {
        const list = [...near.get(t.id)!].sort((a, b) => a - b), key = list.join();
        for (const id of list) met.set(`${t.id} ${id}`, performance.now());
        if (told.get(t.id) != key) { told.set(t.id, key); t.send(['near', list]); }
      }
    },
    /** Could the first one hear the second in the last minutes? */
    heard: (by: number, about: number) => performance.now() - (met.get(`${by} ${about}`) ?? -1e9) < HEARD_FOR * 1000,
    /** Once a minute. */
    tidy() { for (const [k, t] of met) if (performance.now() - t > HEARD_FOR * 1000) met.delete(k); },
    /** Back after a cut: say everything again. */
    again(id: number) { told.delete(id); },
    forget(id: number) { on.delete(id); banned.delete(id); told.delete(id); },
    /** From the inspector: this player cannot speak or listen any more until they join again. */
    ban(id: number) { banned.add(id); on.delete(id); talker(id)?.send(['banned']); },
    state: (id: number) => banned.has(id) ? 'removed' : on.has(id) ? `on, ${near.get(id)?.size ?? 0} near` : 'off',
  };
}
