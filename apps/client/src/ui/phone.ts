import { GROUPS, ITEMS, SONEX, type Item } from '@pole/content';
import './phone.css';

/** The logo as strokes, drawn after the Sonex poster. Also painted on the riders' boxes. */
export const LOGO = 'M18 3H2v9h15v9H0M26 3h14v18H26zM49 23V3L64 21V1M88 3H74v18h14M74 12h12M95 1l20 22M115 1L95 23M126 1L115 12l11 11';
const logo = `<svg class="sx" viewBox="-8 -2 142 28" role="img" aria-label="Sonex"><path transform="skewX(-14) translate(4 0)" d="${LOGO}"/></svg>`;

export interface PhoneHooks {
  clock(): string;
  place(): string;
  /** Game money, or null when there is none (online). */
  cash(): number | null;
  /** Returns why not, or nothing when the order is accepted. */
  order(i: Item): string | void;
  coming(): { item: Item; distance: number } | null;
  apps: { name: string; icon: string; open(): void }[];
  beep(): void;
}

const el = (html: string) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild as HTMLElement; };

export function createPhone(h: PhoneHooks) {
  const root = el(`<div id="phone" hidden role="dialog" aria-label="Phone"><div class="ph"><div class="bar"><b></b><i></i><span>5G</span></div><div class="scr"></div><button class="homeb" aria-label="Home screen"></button></div><button class="put">Put away</button></div>`);
  const pill = el(`<button id="coming" hidden><span></span><b></b></button>`);
  document.body.append(root);
  document.getElementById('hud')!.append(pill);
  const scr = root.querySelector('.scr') as HTMLElement, time = root.querySelector('.bar b') as HTMLElement;
  let page: 'home' | 'shop' | 'track' = 'home', timer = 0;

  const show = (p: typeof page) => {
    page = p;
    scr.className = 'scr ' + p;
    scr.scrollTop = 0;
    if (p == 'home') {
      scr.innerHTML = `<div class="apps"><button data-a="sonex"><i class="sonex">${logo}</i>Sonex</button>${h.apps.map((a, i) => `<button data-a="${i}"><i>${a.icon}</i>${a.name}</button>`).join('')}</div>
       <button class="ad" data-a="sonex">${logo}<b>${SONEX.slogan[0]}<br>${SONEX.slogan[1]}</b><span>Order now</span></button>`;
    } else if (p == 'shop') {
      const cash = h.cash();
      scr.innerHTML = `<header>${logo}<div>Deliver to <b class="place"></b></div><h2>${SONEX.slogan[0]} <em>${SONEX.slogan[1]}</em></h2></header>
       ${GROUPS.map(g => `<section><h3>${g.id}</h3><p>${g.text}</p><div class="items">${ITEMS.filter(i => i.group == g.id).map(i => `<button data-i="${i.id}" aria-label="Order ${i.name}"><i style="background:${g.color}">${i.icon}</i><b>${i.name}</b><span>${cash == null ? 'Order' : i.price + ' DA'}</span></button>`).join('')}</div></section>`).join('')}
       <footer>${cash == null ? '' : `You have ${cash} DA of game money. `}${SONEX.notice}<a href="${SONEX.url}" target="_blank" rel="noopener">Order for real: get the Sonex app</a></footer><p class="msg" role="status" hidden></p>`;
      (scr.querySelector('.place') as HTMLElement).textContent = h.place();
    } else {
      scr.innerHTML = `<header>${logo}</header><div class="way"><i></i><h2>Your rider is on the way</h2><p class="what"></p><div class="line"><span></span></div><p>Stay where you are. The rider comes to you.</p></div>
       <footer>${SONEX.notice}<a href="${SONEX.url}" target="_blank" rel="noopener">Order for real: get the Sonex app</a></footer>`;
      far = 0;
    }
  };
  let far = 0;
  const close = () => { clearTimeout(timer); root.hidden = true; };
  const open = () => { show(h.coming() ? 'track' : 'home'); root.hidden = false; h.beep(); };

  scr.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-a],[data-i]');
    if (!b) return;
    h.beep();
    if (b.dataset.a == 'sonex') return show(h.coming() ? 'track' : 'shop');
    if (b.dataset.a) { close(); return h.apps[+b.dataset.a].open(); }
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
