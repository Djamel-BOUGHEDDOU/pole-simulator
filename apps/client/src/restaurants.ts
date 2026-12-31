import { DISHES, SERVICE } from '@pole/content';
import { ACT, BENCH_SPOTS, COOK, MEAL_STATES, atCounter, createService, roomCentre, tablesOf, type Door, type MealMsg, type Plate, type Restaurant, type Service } from '@pole/shared';
import { dishOf, trayOf } from './render/dishes.ts';
import { parasolOf } from './render/restaurant.ts';

/** any: bodies and tools come from game.js and Three.js r128, which have no types. */
interface Game {
  T: any; scene: any; part: any; merge: any; box: any; cyl: any;
  list: readonly Restaurant[]; doors: readonly Door[]; seats: readonly { x: number; z: number }[];
  me: any; height(x: number, z: number): number;
  person(kind: string, x: number, z: number, look: any): any; drop(c: any): void; turn(c: any, a: number, s: number): void;
  say(c: any, t: string, s?: number): void; toast(t: string): void; beep(hz: number, s: number, wave?: string, loud?: number): void;
  choice(title: string, text: string, options: any[]): void;
  /** null when playing alone. */ net(): { meal(dish: number): void } | null;
  /** Alone only. */ cash(): number; pay(da: number): void; heal(n: number): void;
}
type Meal = { of: number; dish: number; state: (typeof MEAL_STATES)[number]; left: number } | null;

/** Arabic between Latin letters and numbers: keeps the price behind the name. */
const apart = (s: string) => (/[\u0600-\u06ff]/.test(s) ? `\u2068${s}\u2069` : s);

/** Everything a player does in a restaurant. Online the server decides, alone the same rules run here. */
export function createRestaurants(k: Game) {
  const solid = new k.T.MeshLambertMaterial({ vertexColors: true }), tray = trayOf(k), models = new Map<string, any>(), shown = new Map<string, any>();
  const uniform = (r: Restaurant) => ({ top: '#fffaf4', leg: '#3d3140', cap: r.color, ...r.staff });
  const cooks = k.list.map((r, i) => {
    const m = roomCentre(k.doors.findIndex(d => d.key == r.key)), c = k.person('friend', m.x + COOK.x, m.z + COOK.z, { ...uniform(r), name: r.name, st: 'seller' });
    return Object.assign(c, { ry: 0, staff: true, met: false, of: i });
  });
  const parasols = k.list.flatMap(r => { const g = parasolOf(k, r); return tablesOf(r).map(t => { const m = new k.T.Mesh(g, solid); m.castShadow = m.receiveShadow = true; m.position.set(t.x, k.height(t.x, t.z) + 0.04, t.z); m.rotation.y = r.ry; k.scene.add(m); return m; }); });
  /** Would it stand between the camera and me? */
  function inTheWay(p: { x: number; z: number }, eye: { x: number; z: number }) {
    const dx = eye.x - k.me.x, dz = eye.z - k.me.z, t = Math.max(0, Math.min(1, ((p.x - k.me.x) * dx + (p.z - k.me.z) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(k.me.x + dx * t - p.x, k.me.z + dz * t - p.z) < 2.5;
  }
  let service: Service | null = null, waiters: any[] = [], meal: Meal = null, sold = 0;

  const dish = (of: number, n: number) => k.list[of].menu[n];
  const model = (of: number, n: number) => { const r = k.list[of], key = r.menu[n].look + r.color; let g = models.get(key); if (!g) models.set(key, g = dishOf(k, r.menu[n].look, r.color)); return g; };
  const waiter = (of: number) => Object.assign(k.person('friend', 0, 0, uniform(k.list[of])), { st: 'waiter', ry: 0 });
  const counter = () => atCounter(k.doors, k.list, k.me);

  function plates(list: Plate[]) {
    const now = new Set(list.map(String));
    for (const [key, m] of shown) if (!now.has(key)) { k.scene.remove(m); shown.delete(key); }
    for (const p of list) {
      if (shown.has(String(p))) continue;
      const [chair, of, n] = p, c = k.seats[BENCH_SPOTS.length + chair];
      if (!c || !k.list[of]?.menu[n]) continue;
      const t = tablesOf(k.list[of]).reduce((a, b) => (Math.hypot(a.x - c.x, a.z - c.z) < Math.hypot(b.x - c.x, b.z - c.z) ? a : b)), m = new k.T.Mesh(model(of, n), solid);
      m.position.set(t.x + (c.x - t.x) * 0.33, k.height(t.x, t.z) + 1.08, t.z + (c.z - t.z) * 0.33);
      m.castShadow = true;
      k.scene.add(m);
      shown.set(String(p), m);
    }
  }
  /** What changed for me since the last time. */
  function tell(now: Meal) {
    const was = meal;
    meal = now;
    k.me.dining = now?.state == 'eating';
    if (now && !was) { k.say(cooks[now.of], SERVICE.ordered, 3); k.beep(760, 0.09, 'triangle', 0.1); }
    if (now?.state == 'eating' && was?.state != 'eating') { const d = dish(now.of, now.dish); k.beep(880, 0.14, 'triangle', 0.1); k.toast(`${DISHES[d.look].icon} ${apart(d.name)}. ${SERVICE.served}`); }
    if (!now && was?.state == 'unseated') k.toast(SERVICE.cancelled);
  }
  function order(of: number, n: number) {
    const d = dish(of, n), net = k.net();
    if (meal) return k.toast(SERVICE.busy);
    if (net) return net.meal(n);
    if (k.cash() < d.price) return k.toast('Not enough money');
    if (!service?.order('me', of, n)) return;
    k.pay(sold = d.price);
    tell(service.meal('me'));
  }
  function menu(of: number) {
    const r = k.list[of], alone = !k.net();
    k.choice(r.name, alone ? `You have ${k.cash()} DA. What would you like?` : 'What would you like? Online it is on the house.',
      [...r.menu.map((d, n) => [`${DISHES[d.look].icon} ${apart(d.name)}, ${d.price} DA`, () => order(of, n)]), ['Leave', null, 1]]);
  }

  return {
    /** Am I in the room of a restaurant? */
    inside: (room: number) => k.list.some(r => r.key == k.doors[room]?.key),
    /** The green button at the counter. */
    counter() { const of = counter(); return of >= 0 && ['Order', () => (meal ? k.toast(SERVICE.busy) : menu(of))]; },
    /** For the goal at the top of the screen, null when there is nothing to wait for. */
    get hint(): [string, string] | null {
      if (!meal) return null;
      const r = k.list[meal.of], name = dish(meal.of, meal.dish).name;
      return [`${apart(r.name)}: ${apart(name)}`, { unseated: 'Go outside and sit at a round table.', cooking: `Being prepared: ${meal.left} s`, coming: 'The waiter is coming.', eating: 'Enjoy your meal!' }[meal.state]];
    },
    /** Something is ordered and I do not sit yet. */
    get waits() { return meal?.state == 'unseated'; },
    colour: (key: string) => k.list.find(r => r.key == key)?.color,
    /** What a waiter carries. */
    tray: (act?: number) => (act == ACT.tray ? tray : null),
    waiter, plates,
    /** From the server, with every snapshot. */
    meal(m?: MealMsg) { tell(m ? { of: m[0], dish: m[1], state: MEAL_STATES[m[2]], left: m[3] } : null); },
    /** Going online: from here on the server runs the service. */
    close() { service = null; waiters = []; plates([]); tell(meal = null); },
    /** Once per picture. alone: playing without a server. eye: the camera. */
    step(dt: number, alone: boolean, eye: { x: number; z: number }) {
      for (const m of parasols) m.visible = Math.hypot(m.position.x - eye.x, m.position.z - eye.z) < 160 && !inTheWay(m.position, eye);
      for (const c of cooks) {
        const near = counter() == c.of;
        k.turn(c, near ? Math.atan2(k.me.x - c.x, k.me.z - c.z) : 0, dt * 4);
        c.sp = 0;
        if (near && !c.met && !meal) k.say(c, SERVICE.hello(apart(k.list[c.of].name)), 2.4);
        c.met = near;
      }
      if (!alone) return;
      if (!service) { let n = 0; service = createService(k.list, () => ++n); waiters = service.waiters.map(w => waiter(w.of)); }
      const chair = k.me.sit ? k.seats.indexOf(k.me.sit) - BENCH_SPOTS.length : -1;
      for (const n of service.step(dt, () => chair)) {
        if (n.what == 'served') k.heal(DISHES[dish(n.of, n.dish).look].health);
        if (n.what == 'cancelled') k.pay(-sold);
      }
      service.waiters.forEach((w, i) => { const c = waiters[i]; c.x = w.body.x; c.z = w.body.z; c.ry = w.body.ry; c.sp = w.body.sp; c.act = w.act; });
      plates(service.plates());
      tell(service.meal('me'));
    },
    /** For the tests. */
    get state() { return meal; }, get shown() { return shown.size; }, list: k.list,
  };
}
