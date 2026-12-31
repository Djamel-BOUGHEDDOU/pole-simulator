import { GROUPS, ITEMS, SONEX, type Item } from '@pole/content';
import './phone.css';

/** The Sonex logo, traced from the owner's file: the letters, and the speed lines behind them. Units: 1660 x 238, starting at x = 60. */
export const LOGO = 'M449 0 653 0 638 57 504 57 495 82 635 71 601 197 396 197 412 141 546 141 553 119 415 128zM668 0 872 0 820 197 616 197zM708 64 701 139 765 139 789 64zM887 0 958 0 997 94 1021 0 1092 0 1039 197 969 197 930 103 905 197 835 197zM1105 0 1320 0 1356 57 1161 57 1157 71 1292 71 1277 128 1142 128 1139 141 1332 141 1266 197 1054 197zM1330 0 1429 0 1506 103 1330 238 1230 238 1397 103zM1539 0 1618 0 1505 77 1478 40zM1641 0 1719 0 1580 103 1650 201 1580 201 1511 103zM1502 125 1562 201 1485 201 1453 157zM1437 174 1444 180 1413 201 1394 201z';
const SPEED = 'M441 0 435 21 230 9 230 4zM434 25 425 59 60 36 60 33zM424 64 418 84 200 74 200 70z';
const logo = `<svg class="sx" viewBox="60 0 1660 238" role="img" aria-label="Sonex"><defs><linearGradient id="sxg" gradientUnits="userSpaceOnUse" x1="200" x2="441" y1="0" y2="0"><stop stop-color="currentColor" stop-opacity="0"/><stop offset="1" stop-color="currentColor" stop-opacity=".9"/></linearGradient></defs><path fill="url(#sxg)" d="${SPEED}"/><path fill="currentColor" d="${LOGO}"/></svg>`;

/** open: leaves the phone. mount: a page of its own on the phone, until leave. */
export interface PhoneApp { name: string; icon: string; cls?: string; open?(): void; mount?(scr: HTMLElement): void; leave?(): void }

export interface PhoneHooks {
  clock(): string;
  place(): string;
  /** Game money, or null when there is none (online). */
  cash(): number | null;
  /** Returns why not, or nothing when the order is accepted. */
  order(i: Item): string | void;
  coming(): { item: Item; distance: number } | null;
  apps: PhoneApp[];
  beep(): void;
}

const el = (html: string) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild as HTMLElement; };

export function createPhone(h: PhoneHooks) {
  const root = el(`<div id="phone" hidden role="dialog" aria-label="Phone"><div class="ph"><div class="bar"><b></b><i></i><span>5G</span></div><div class="scr"></div><button class="homeb" aria-label="Home screen"></button></div><button class="put">Put away</button></div>`);
  const pill = el(`<button id="coming" hidden><span></span><b></b></button>`);
  document.body.append(root);
  document.getElementById('hud')!.append(pill);
  const scr = root.querySelector('.scr') as HTMLElement, time = root.querySelector('.bar b') as HTMLElement;
  let page: 'home' | 'shop' | 'track' | 'app' = 'home', timer = 0, app: PhoneApp | null = null;
  const quit = () => { const a = app; app = null; a?.leave?.(); };
  const start = (a: PhoneApp) => { quit(); page = 'app'; scr.className = `scr ${a.cls}app`; scr.replaceChildren(); app = a; a.mount!(scr); };

  const show = (p: typeof page) => {
    quit();
    page = p;
    scr.className = 'scr ' + p;
    scr.scrollTop = 0;
    if (p == 'home') {
      scr.innerHTML = `<div class="apps"><button data-a="sonex"><i class="sonex">${logo}</i>Sonex</button>${h.apps.map((a, i) => `<button data-a="${i}"><i class="${a.cls ?? ''}">${a.icon}</i>${a.name}</button>`).join('')}</div>
       <button class="ad" data-a="sonex">${logo}<b>${SONEX.slogan[0]}<br>${SONEX.slogan[1]}</b><span>Order now</span></button>`;
    } else if (p == 'shop') {
      const cash = h.cash();
      scr.innerHTML = `<header>${logo}<div>Deliver to <b class="place"></b></div><h2>${SONEX.slogan[0]} <em>${SONEX.slogan[1]}</em></h2></header>
       ${GROUPS.map(g => `<section><h3>${g.id}</h3><p>${g.text}</p><div class="items">${ITEMS.filter(i => i.group == g.id).map(i => `<button data-i="${i.id}" aria-label="Order ${i.name}"><i style="background:${g.color}">${i.icon}</i><b>${i.name}</b><span>${cash == null ? 'Order' : i.price + ' DA'}</span></button>`).join('')}</div></section>`).join('')}
       <footer>${cash == null ? '' : `You have ${cash} DA of game money. `}${SONEX.notice}</footer><p class="msg" role="status" hidden></p>`;
      (scr.querySelector('.place') as HTMLElement).textContent = h.place();
    } else {
      scr.innerHTML = `<header>${logo}</header><div class="way"><i></i><h2>Your rider is on the way</h2><p class="what"></p><div class="line"><span></span></div><p>Stay where you are. The rider comes to you.</p></div>
       <footer>${SONEX.notice}</footer>`;
      far = 0;
    }
  };
  let far = 0;
  const close = () => { clearTimeout(timer); root.hidden = true; quit(); };
  const open = () => { show(h.coming() ? 'track' : 'home'); root.hidden = false; h.beep(); };

  scr.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-a],[data-i]');
    if (!b) return;
    h.beep();
    if (b.dataset.a == 'sonex') return show(h.coming() ? 'track' : 'shop');
    if (b.dataset.a) { const a = h.apps[+b.dataset.a]; if (a.mount) return start(a); close(); return a.open?.(); }
    const why = h.order(ITEMS.find(i => i.id == b.dataset.i)!);
    if (why) { const m = scr.querySelector('.msg') as HTMLElement; m.textContent = why; m.hidden = false; return; }
    show('track');
    timer = window.setTimeout(close, 2200); // put it away, so that the player sees the rider arrive
  });
  root.querySelector('.homeb')!.addEventListener('click', () => { clearTimeout(timer); show('home'); });
  root.querySelector('.put')!.addEventListener('click', close);
  root.addEventListener('pointerdown', e => { if (e.target == root) close(); });
  pill.addEventListener('click', open);

  return {
    open, close,
    /** Takes the phone out with this app on it. */
    openApp(a: PhoneApp) { root.hidden = false; h.beep(); start(a); },
    toggle() { root.hidden ? open() : close(); },
    get isOpen() { return !root.hidden; },
    /** Once per HUD refresh. */
    update() {
      const c = h.coming();
      pill.hidden = !c || !root.hidden;
      if (c) { pill.children[0].textContent = c.item.icon; pill.children[1].textContent = `Sonex rider: ${c.distance} m`; }
      if (root.hidden) return;
      time.textContent = h.clock();
      if (page == 'track' && c) {
        far = Math.max(far, c.distance);
        (scr.querySelector('.what') as HTMLElement).textContent = `${c.item.name}, ${c.distance} m away`;
        (scr.querySelector('.way>i') as HTMLElement).textContent = c.item.icon;
        (scr.querySelector('.line span') as HTMLElement).style.width = 100 - (90 * c.distance) / (far || 1) + '%';
      }
    },
  };
}
