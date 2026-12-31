import type { Spot } from './benches.ts';
import { ACT } from './courier.ts';
import { edge, inP, type Pt } from './geom.ts';
import { roomAt, roomCentre, type Door, type Inside } from './rooms.ts';
import { turn } from './walk.ts';
import type { Body, Solid, World } from './world.ts';

/** What a dish looks like. A new kind of food needs one new model in the game (render/dishes.ts) and one line in packages/content. */
export const DISH_LOOKS = ['slice', 'cake', 'drink', 'tea', 'peanuts', 'mint', 'sweets', 'beans', 'skewer', 'rice'] as const;
export type DishLook = (typeof DISH_LOOKS)[number];
/** How the building looks: a pastry shop with an awning, a plain restaurant, a tent of the desert. Drawn in render/restaurant.ts. */
export const STYLES = ['shop', 'simple', 'tent'] as const;
export type Style = (typeof STYLES)[number];
/** The cook and the waiter. Colours like "#543524". What is left out is chosen by the game. */
export interface Staff { skin?: string; top?: string; cap?: string }
export interface Dish { name: string; price: number; look: DishLook }
/** places/<campus>/<name>/restaurant.json: everything that makes one restaurant different from another. How to: places/README.md */
export interface RestaurantFile {
  name: string; kind: string; color: string; /** 'shop' when left out. */ style?: Style; staff?: Staff;
  /** The middle of the shop, in units. */ at: [x: number, z: number];
  /** Where the door looks, in degrees: 0 south, 90 east, 180 north, 270 west. */ facing: number;
  /** Round tables outside, four chairs each. */ tables: number;
  menu: Dish[];
}
/** key: the name of its folder, and of its door. */
export interface Restaurant extends RestaurantFile { key: string; ry: number; style: Style; staff: Staff }

/** Outside, in units. From the middle of the shop, side: to the right of whoever comes out, ahead: away from the door. */
export const SHOP = { w: 9, d: 6, h: 4.3 };
export const TABLE_SET = { r: 0.9, /** Where people sit. */ ring: 1.65, /** Nobody walks nearer. */ around: 2.1, chairs: 4 };
const DOOR = SHOP.d / 2 + 1.6, FIRST = 8.2, ROW = 5.2, SIDE = 3, WAITS = { side: 3.9, ahead: 4.1 };
export const MOST_TABLES = 8;
/** The room: a counter with the food in it, the cook behind. */
export const EATERY: Inside = { w: 13, d: 14, h: 4.8, solids: [[0, -3, 9, 1.3, 1.3], [-5.6, 2.2, 1.2, 4, 0.6], [5.6, 2.2, 1.2, 4, 0.6]] };
export const COOK = { x: 0, z: -4.7 };
const COUNTER = { x: 5, from: -2.4, to: 0.8 };

/** A point of a restaurant on the map. */
export const siteAt = (r: { at: readonly [number, number]; ry: number }, side: number, ahead: number): Body =>
  ({ x: r.at[0] + Math.cos(r.ry) * side + Math.sin(r.ry) * ahead, z: r.at[1] - Math.sin(r.ry) * side + Math.cos(r.ry) * ahead });
const tableAt = (i: number) => ({ side: i % 2 ? SIDE : -SIDE, ahead: FIRST + (i >> 1) * ROW });
export const tablesOf = (r: Restaurant): Body[] => Array.from({ length: r.tables }, (_, i) => { const t = tableAt(i); return siteAt(r, t.side, t.ahead); });
/** The ground a restaurant takes: the shop and its terrace. */
export function groundOf(r: Restaurant): Pt[] {
  const half = SIDE + TABLE_SET.around, end = tableAt(r.tables - 1).ahead + TABLE_SET.around;
  return ([[-half, -SHOP.d / 2], [half, -SHOP.d / 2], [half, end], [-half, end]] as const).map(([s, a]) => { const p = siteAt(r, s, a); return [p.x, p.z]; });
}

const COLOUR = /^#[0-9a-f]{6}$/i;
/** Reads the files. A mistake is said at once, with the name of the folder. The order is the same everywhere: the server and the phones count seats. */
export function openRestaurants(files: Iterable<readonly [key: string, file: RestaurantFile]>): Restaurant[] {
  const text = (v: unknown, most: number) => typeof v == 'string' && v.trim().length > 0 && v.length <= most;
  return [...files].sort(([a], [b]) => (a < b ? -1 : 1)).map(([key, f]) => {
    const no = (why: string): never => { throw new Error(`Restaurant "${key}": ${why}`); };
    if (!text(f.name, 24) || !text(f.kind, 24)) no('name and kind are texts of 1 to 24 letters');
    if (!COLOUR.test(f.color)) no('color looks like "#f48fb1"');
    if (f.style != null && !STYLES.includes(f.style)) no(`style is one of: ${STYLES.join(', ')}`);
    for (const [k, v] of Object.entries(f.staff ?? {})) if (!['skin', 'top', 'cap'].includes(k) || !COLOUR.test(v)) no('staff has skin, top and cap, each a colour like "#543524"');
    if (!Array.isArray(f.at) || f.at.length != 2 || !f.at.every(Number.isFinite)) no('at is [x, z]');
    if (!Number.isFinite(f.facing)) no('facing is a number of degrees');
    if (!Number.isInteger(f.tables) || f.tables < 1 || f.tables > MOST_TABLES) no(`tables is 1 to ${MOST_TABLES}`);
    if (!Array.isArray(f.menu) || f.menu.length < 1 || f.menu.length > 8) no('the menu has 1 to 8 dishes');
    for (const d of f.menu) {
      if (!text(d.name, 20)) no('every dish has a name of 1 to 20 letters');
      if (!Number.isInteger(d.price) || d.price < 1) no(`the price of ${d.name} is a whole number of DA`);
      if (!DISH_LOOKS.includes(d.look)) no(`the look of ${d.name} is one of: ${DISH_LOOKS.join(', ')}`);
    }
    return { ...f, style: f.style ?? 'shop', staff: f.staff ?? {}, key, ry: (f.facing * Math.PI) / 180 };
  });
}

/** Their doors, always after those of the buildings: the number of a door is the number of its room. */
export function withRestaurants(doors: readonly Door[], list: readonly Restaurant[]): Door[] {
  for (const r of list) if (doors.some(d => d.key == r.key)) throw new Error(`Restaurant "${r.key}": there is already a door with this name, rename the folder`);
  return [...doors, ...list.map(r => ({ key: r.key, name: r.name, ...siteAt(r, 0, DOOR), nx: Math.sin(r.ry), nz: Math.cos(r.ry), room: EATERY }))];
}

const solidOf = (p: Pt[]): Solid => { const X = p.map(a => a[0]), Z = p.map(a => a[1]); return { p, x0: Math.min(...X), x1: Math.max(...X), z0: Math.min(...Z), z1: Math.max(...Z) }; };
/** The shop, and each table with its chairs as one obstacle. */
export const restaurantSolids = (list: readonly Restaurant[]): Solid[] => list.flatMap(r => [
  solidOf(([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([s, a]) => { const p = siteAt(r, (s * SHOP.w) / 2, (a * SHOP.d) / 2); return [p.x, p.z]; })),
  ...tablesOf(r).map(t => solidOf(Array.from({ length: 12 }, (_, i): Pt => [t.x + Math.sin((i / 6) * Math.PI) * TABLE_SET.around, t.z + Math.cos((i / 6) * Math.PI) * TABLE_SET.around]))),
]);

/** A chair: whoever gets up steps back from the table. */
export interface Chair extends Spot { back: true; of: number; table: number }
export const chairsOf = (list: readonly Restaurant[]): Chair[] => list.flatMap((r, of) => tablesOf(r).flatMap((t, table) => Array.from({ length: TABLE_SET.chairs }, (_, i): Chair => {
  const a = r.ry + ((i + 0.5) / TABLE_SET.chairs) * Math.PI * 2;
  return { x: t.x + Math.sin(a) * TABLE_SET.ring, z: t.z + Math.cos(a) * TABLE_SET.ring, ry: a + Math.PI, back: true, of, table };
})));

/** Which restaurant's counter somebody stands at, -1 for none. */
export function atCounter(doors: readonly Door[], list: readonly Restaurant[], b: Body, slack = 0): number {
  const i = roomAt(b.x, b.z), of = i < 0 ? -1 : list.findIndex(r => r.key == doors[i]?.key);
  if (of < 0) return -1;
  const m = roomCentre(i), x = Math.abs(b.x - m.x), z = b.z - m.z;
  return x < COUNTER.x + slack && z > COUNTER.from - slack && z < COUNTER.to + slack ? of : -1;
}

/** Why a restaurant cannot stand here, null when it can. w: the campus without restaurants. roads: their middle lines and widths. */
export function siteProblem(w: World, roads: readonly { p: Pt[]; w: number }[], r: Restaurant): string | null {
  const g = groundOf(r), H: number[] = [];
  const x0 = Math.min(...g.map(a => a[0])), x1 = Math.max(...g.map(a => a[0])), z0 = Math.min(...g.map(a => a[1])), z1 = Math.max(...g.map(a => a[1]));
  for (let x = x0; x <= x1; x += 0.5) for (let z = z0; z <= z1; z += 0.5) {
    if (!inP(g, x, z)) continue;
    H.push(w.height(x, z));
    for (const o of w.near(x, z)) if (o.low ? x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1 : inP(o.p!, x, z) || edge(o.p!, x, z).d < 0.3) return `something stands at ${x.toFixed(1)}, ${z.toFixed(1)}`;
    for (const q of roads) for (let i = 1; i < q.p.length; i++) if (toLine(x, z, q.p[i - 1], q.p[i]) < q.w / 2) return `a road passes at ${x.toFixed(1)}, ${z.toFixed(1)}`;
  }
  const steep = Math.max(...H) - Math.min(...H);
  return steep > MOST_SLOPE ? `the ground is too steep: ${steep.toFixed(1)} between the lowest and the highest point, at most ${MOST_SLOPE}` : null;
}
const MOST_SLOPE = 1.6;
function toLine(x: number, z: number, a: Pt, b: Pt) {
  const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
}

/** Seconds. cook: from sitting down until the waiter leaves with it. keep: how long an order waits for somebody to sit down. */
export const MEAL = { cook: 10, keep: 180, eat: 8, serve: 0.9 } as const;
const PACE = 4.6;
/** unseated: sit down first. cooking. coming: the waiter is on the way. eating. */
export type MealState = 'unseated' | 'cooking' | 'coming' | 'eating';
export const MEAL_STATES: readonly MealState[] = ['unseated', 'cooking', 'coming', 'eating'];
interface Order { of: number; dish: number; state: MealState; t: number; chair: number }
export interface MealNews { who: string; of: number; dish: number; what: 'served' | 'done' | 'cancelled' }
export interface Waiter { id: number; of: number; body: Body & { ry: number; sp: number }; act: number }
interface Round { waiter: Waiter; way: Body[]; to: string | null; t: number }
/** A plate in front of somebody: the number of the chair among all chairs, restaurant, dish. */
export type Plate = [chair: number, of: number, dish: number];

/** Orders and waiters of all restaurants. The server runs it for everybody, the page when somebody plays alone. */
export function createService(list: readonly Restaurant[], newId: () => number) {
  const chairs = chairsOf(list), orders = new Map<string, Order>();
  const post = (r: Restaurant) => siteAt(r, WAITS.side, WAITS.ahead);
  const rounds: Round[] = list.map((r, of) => ({ waiter: { id: newId(), of, body: { ...post(r), ry: r.ry, sp: 0 }, act: ACT.none }, way: [], to: null, t: 0 }));
  /** Out of the door, along the middle, then between the rows to the side of the table: never through a chair. */
  const wayTo = (r: Restaurant, table: number): Body[] => {
    const t = tableAt(table), before = t.ahead - ROW / 2, near = Math.sign(t.side);
    return [siteAt(r, 0, DOOR), siteAt(r, 0, before), siteAt(r, near * (Math.abs(t.side) - 0.2), before)];
  };
  const home = (o: Round) => { const r = list[o.waiter.of]; o.way = [siteAt(r, 0, along(r, o.waiter.body)), siteAt(r, 0, DOOR), post(r)]; o.to = null; o.waiter.act = ACT.none; };
  const along = (r: Restaurant, b: Body) => (b.x - r.at[0]) * Math.sin(r.ry) + (b.z - r.at[1]) * Math.cos(r.ry);

  /** One step on the way. True at the end of it. */
  function walk(o: Round, dt: number): boolean {
    const b = o.waiter.body, to = o.way[0];
    if (!to) { b.sp = 0; return true; }
    const dx = to.x - b.x, dz = to.z - b.z, d = Math.hypot(dx, dz), go = PACE * dt;
    if (d > 0.05) turn(b, Math.atan2(dx, dz), dt * 10);
    b.sp = PACE;
    if (d <= go) { b.x = to.x; b.z = to.z; o.way.shift(); } else { b.x += (dx / d) * go; b.z += (dz / d) * go; }
    return false;
  }

  return {
    chairs,
    waiters: rounds.map(o => o.waiter),
    /** False when this person already waits for something, or it is not on the menu. */
    order(who: string, of: number, dish: number): boolean {
      if (orders.has(who) || !list[of]?.menu[dish]) return false;
      orders.set(who, { of, dish, state: 'unseated', t: 0, chair: -1 });
      return true;
    },
    forget(who: string) { orders.delete(who); },
    /** What this person waits for. left: seconds, until it is brought, eaten or given up. */
    meal(who: string): { of: number; dish: number; state: MealState; left: number } | null {
      const o = orders.get(who);
      return o ? { of: o.of, dish: o.dish, state: o.state, left: Math.max(0, Math.ceil((o.state == 'unseated' ? MEAL.keep : o.state == 'cooking' ? MEAL.cook : o.state == 'eating' ? MEAL.eat : 0) - o.t)) } : null;
    },
    eats: (who: string) => orders.get(who)?.state == 'eating',
    plates: (): Plate[] => [...orders.values()].filter(o => o.state == 'eating').map(o => [o.chair, o.of, o.dish]),
    /** chairOf: the number of the chair somebody sits on, among all chairs, -1 for none. */
    step(dt: number, chairOf: (who: string) => number): MealNews[] {
      const news: MealNews[] = [];
      for (const [who, o] of orders) {
        const c = chairOf(who), sits = chairs[c]?.of == o.of, tell = (what: MealNews['what']) => news.push({ who, of: o.of, dish: o.dish, what });
        o.t += dt;
        if (o.state == 'eating') { if (!sits || c != o.chair || o.t >= MEAL.eat) { orders.delete(who); tell('done'); } continue; }
        if (!sits) {
          if (o.state != 'unseated') { o.state = 'unseated'; o.t = 0; }
          else if (o.t >= MEAL.keep) { orders.delete(who); tell('cancelled'); }
        } else if (o.state == 'unseated' || c != o.chair) { o.state = 'cooking'; o.t = 0; o.chair = c; }
      }
      for (const o of rounds) {
        const w = o.waiter, r = list[w.of], mine = o.to == null ? null : orders.get(o.to);
        if (o.to != null && mine?.state != 'coming') home(o); // they left: back with it
        else if (o.to != null && mine) {
          if (!walk(o, dt)) continue;
          const c = chairs[mine.chair];
          turn(w.body, Math.atan2(c.x - w.body.x, c.z - w.body.z), dt * 10);
          if ((o.t += dt) < MEAL.serve) continue;
          mine.state = 'eating'; mine.t = 0;
          news.push({ who: o.to, of: mine.of, dish: mine.dish, what: 'served' });
          home(o);
        } else {
          if (!walk(o, dt)) continue;
          turn(w.body, r.ry, dt * 6);
          const next = [...orders].filter(([, q]) => q.of == w.of && q.state == 'cooking' && q.t >= MEAL.cook).sort((a, b) => b[1].t - a[1].t)[0];
          if (!next) continue;
          next[1].state = 'coming'; next[1].t = 0;
          o.to = next[0]; o.t = 0; o.way = wayTo(r, chairs[next[1].chair].table); w.act = ACT.tray;
        }
      }
      return news;
    },
  };
}
export type Service = ReturnType<typeof createService>;
