import { THEMES, FOOD_SPRITES, HEART_7X6, PET_SPRITES } from './sprites.js';
const clamp = (v) => Math.max(0, Math.min(100, v));
const get = (o, k) => Object.getOwnPropertyDescriptor(o, k)?.value;
const FOODS = { rice: { hunger: 28, clean: -6 }, berry: { hunger: 14, mood: 10, clean: -8 }, soup: { hunger: 22, energy: 8, clean: -3 } };
const NAMES = { egg: 'Œuf', baby: 'Boule', cat: 'Chaton', frog: 'Grenouille', dormouse: 'Loir', fox: 'Renard', duck: 'Canard', hedgehog: 'Hérisson' };
const BX = Array.of(14, 41, 68);
let s = { stage: 'egg', eggTaps: 0, hunger: 75, mood: 75, energy: 80, clean: 80, sleeping: false, boredCount: 0, wasBored: false, fedForBored: false, care: { feed: 0, play: 0, clean: 0, sleep: 0 }, pets: 0, theme: 0, lastSeen: Date.now() };
try { const saved = JSON.parse(localStorage.getItem('mochipocket_v1') || 'null'); if (saved) s = saved; } catch {}
const hrs = Math.min(48, Math.max(0, (Date.now() - s.lastSeen) / 3600000));
if (s.stage !== 'egg' && hrs > 0.01) {
  s.hunger = clamp(s.hunger - hrs * 3.5); s.mood = clamp(s.mood - hrs * 4);
  s.energy = clamp(s.sleeping ? s.energy + hrs * 18 : s.energy - hrs * 2); s.clean = clamp(s.clean - hrs * 2.5);
  if (hrs >= 1) s.pets = 0;
}
const lcd = document.getElementById('lcd'), ctx = lcd.getContext('2d');
ctx.imageSmoothingEnabled = false;
const foodMenu = document.getElementById('foodMenu'), playMenu = document.getElementById('playMenu');
let x = 42, dir = 1, walk = 0, tick = 0, food = null, foodT = 0, washT = 0, hearts = Array.of(), mg = null;
const drawM = (m, ox, oy, sc = 1, flip = false) => {
  const pal = THEMES.at(s.theme).c, w = m.at(0).length;
  for (let r = 0; r < m.length; r++) for (let c = 0; c < w; c++) {
    const ch = m.at(r).at(flip ? w - 1 - c : c);
    if (ch !== '0') { ctx.fillStyle = pal.at(Number(ch)); ctx.fillRect(Math.round(ox + c * sc), Math.round(oy + r * sc), sc, sc); }
  }
};
const applyTheme = () => {
  const t = THEMES.at(s.theme);
  t.c.forEach((hex, i) => document.documentElement.style.setProperty(`--c${i}`, hex));
  document.getElementById('themeBtn').textContent = t.name;
  foodMenu.querySelectorAll('button').forEach((b) => {
    const c = b.querySelector('canvas').getContext('2d');
    c.clearRect(0, 0, 10, 10);
    get(FOOD_SPRITES, b.dataset.food).forEach((row, r) => Array.from(row).forEach((ch, col) => {
      if (ch !== '0') { c.fillStyle = t.c.at(Number(ch)); c.fillRect(col, r, 1, 1); }
    }));
  });
};
const sync = () => {
  const bored = s.stage !== 'egg' && s.mood < 25;
  if (bored && !s.wasBored) { s.boredCount += 1; s.fedForBored = false; }
  s.wasBored = bored;
  const tot = s.care.feed + s.care.play + s.care.clean + s.care.sleep, rest = s.care.feed + s.care.sleep;
  if (s.stage === 'baby' && tot >= 8) {
    s.stage = s.boredCount >= 2 ? 'hedgehog' : Math.abs(s.care.play - s.care.feed) <= 1 && s.care.play >= 2 ? 'fox' : Math.abs(s.care.clean - s.care.play) <= 1 && s.care.clean >= 2 ? 'duck' : s.care.play >= s.care.clean && s.care.play >= rest ? 'cat' : s.care.clean >= rest ? 'frog' : 'dormouse';
  }
  document.getElementById('stage').textContent = get(NAMES, s.stage);
  document.getElementById('bHunger').style.width = `${s.hunger}%`; document.getElementById('bMood').style.width = `${s.mood}%`;
  document.getElementById('bEnergy').style.width = `${s.energy}%`; document.getElementById('bClean').style.width = `${s.clean}%`;
  document.getElementById('btnSleep').textContent = s.sleeping ? 'Réveil' : 'Dodo';
  s.lastSeen = Date.now(); localStorage.setItem('mochipocket_v1', JSON.stringify(s));
};
const endMG = (won) => {
  mg = null; s.mood = clamp(s.mood + (won ? 25 : 6)); s.energy = clamp(s.energy - (won ? 10 : 5));
  if (won) { s.care.play += 1; hearts.push({ hx: x + 5, hy: 22, life: 16 }); }
  sync();
};
const spawnP = (g) => { g.px = 98 + Math.random() * 36; g.spd = 24 + Math.random() * 14; g.pw = Math.random() < 0.45 ? 11 : 7; g.ok = false; };
const nextSwap = (g) => { const a = Math.floor(Math.random() * 3), b = (a + 1 + Math.floor(Math.random() * 2)) % 3; g.swap = { a, b, p: 0 }; g.ph = 'swap'; };
const startBush = (g) => { g.target = Math.floor(Math.random() * 3); g.slots = Array.of(0, 1, 2); g.ph = 'show'; g.t = 1.1; g.left = g.sc < 2 ? 2 : 3; g.swap = null; };
document.getElementById('themeBtn').onclick = () => { s.theme = (s.theme + 1) % THEMES.length; applyTheme(); sync(); };
document.getElementById('btnFeed').onclick = () => { if (s.stage !== 'egg' && !mg) { if (playMenu) playMenu.hidden = true; foodMenu.hidden = !foodMenu.hidden; } };
foodMenu.querySelectorAll('button').forEach((b) => { b.onclick = () => {
  if (s.stage === 'egg' || mg) return;
  const k = b.dataset.food, f = get(FOODS, k);
  s.sleeping = false; s.hunger = clamp(s.hunger + (f.hunger || 0)); s.mood = clamp(s.mood + (f.mood || 0));
  s.energy = clamp(s.energy + (f.energy || 0)); s.clean = clamp(s.clean + (f.clean || 0));
  s.care.feed += 1; if (s.wasBored) s.fedForBored = true; food = k; foodT = 25; foodMenu.hidden = true; sync();
}; });
document.getElementById('btnPlay').onclick = () => { if (s.stage !== 'egg' && !s.wasBored && !mg) { foodMenu.hidden = true; if (playMenu) playMenu.hidden = !playMenu.hidden; } };
if (playMenu) playMenu.querySelectorAll('button').forEach((b) => { b.onclick = () => {
  if (s.stage === 'egg' || s.wasBored) return;
  s.sleeping = false; foodMenu.hidden = true; playMenu.hidden = true;
  const type = b.dataset.game;
  if (type === 'berries') mg = { type, time: 25, sc: 0, goal: 8, px: 36, bx: 44, by: 4, flip: false };
  else if (type === 'puddle') { mg = { type, time: 25, sc: 0, goal: 6, y: 0, vy: 0, buf: 0, slow: 0 }; spawnP(mg); }
  else { mg = { type, time: 25, sc: 0, goal: 5, err: -1, errT: 0 }; startBush(mg); }
  sync();
}; });
document.getElementById('btnClean').onclick = () => { if (s.stage === 'egg' || mg) return; s.sleeping = false; s.clean = clamp(s.clean + 45); s.care.clean += 1; washT = 24; if (s.wasBored && s.fedForBored) { s.mood = Math.max(s.mood, 35); s.fedForBored = false; } sync(); };
document.getElementById('btnSleep').onclick = () => { if (s.stage === 'egg' || mg) return; foodMenu.hidden = true; if (playMenu) playMenu.hidden = true; s.sleeping = !s.sleeping; if (s.sleeping) s.care.sleep += 1; sync(); };
lcd.addEventListener('pointerdown', (e) => {
  const r = lcd.getBoundingClientRect(), lx = ((e.clientX - r.left) / r.width) * 96;
  if (mg) {
    if (mg.type === 'berries') { mg.flip = lx < 48; mg.px = Math.max(4, Math.min(68, mg.px + (lx < 48 ? -12 : 12))); }
    else if (mg.type === 'puddle') mg.buf = 0.25;
    else if (mg.type === 'bush' && mg.ph === 'pick') {
      const i = lx < 32 ? 0 : lx < 64 ? 1 : 2;
      if (mg.slots.at(i) === mg.target) { mg.sc += 1; if (mg.sc >= mg.goal) endMG(true); else startBush(mg); }
      else { mg.time = Math.max(0, mg.time - 1.5); mg.err = i; mg.errT = 0.4; }
    }
    return;
  }
  if (s.stage === 'egg') { s.eggTaps += 1; if (s.eggTaps >= 3) s.stage = 'baby'; sync(); return; }
  if (s.pets < 3) { s.pets += 1; s.mood = clamp(s.mood + (s.wasBored ? 2 : 6)); }
  hearts.push({ hx: (s.wasBored ? 64 : x) + 5, hy: 22, life: 16 }); sync();
});
setInterval(() => {
  tick += 1;
  const pal = THEMES.at(s.theme).c;
  ctx.fillStyle = pal.at(0); ctx.fillRect(0, 0, 96, 64);
  ctx.fillStyle = pal.at(1); ctx.fillRect(0, 54, 96, 10);
  if (mg) {
    mg.time -= 0.1; if (mg.time <= 0) { endMG(false); return; }
    ctx.fillStyle = pal.at(3); ctx.font = 'bold 8px monospace';
    ctx.fillText(`${mg.sc}/${mg.goal}`, 4, 9); ctx.fillText(`${Math.ceil(mg.time)}s`, 74, 9);
    if (mg.type === 'berries') {
      mg.by += 2.2;
      if (mg.by >= 34 && mg.bx + 8 > mg.px + 2 && mg.bx < mg.px + 22) { mg.sc += 1; if (mg.sc >= mg.goal) { endMG(true); return; } mg.bx = 8 + Math.random() * 72; mg.by = 4; }
      else if (mg.by > 54) { mg.bx = 8 + Math.random() * 72; mg.by = 4; }
      drawM(FOOD_SPRITES.berry, mg.bx, mg.by, 1, false); drawM(get(PET_SPRITES, s.stage), mg.px, 30, 2, mg.flip);
    } else if (mg.type === 'puddle') {
      if (mg.buf > 0) mg.buf -= 0.1; if (mg.slow > 0) mg.slow -= 0.1;
      if (mg.buf > 0 && mg.y === 0) { mg.vy = 66; mg.buf = 0; }
      if (mg.y > 0 || mg.vy > 0) { mg.y += mg.vy * 0.1; mg.vy -= 12.5; if (mg.y <= 0) { mg.y = 0; mg.vy = 0; } }
      mg.px -= mg.slow > 0 ? mg.spd * 0.065 : mg.spd * 0.1;
      if (mg.px < 24 && mg.px + mg.pw > 16 && mg.y < 5) mg.slow = 0.8;
      if (!mg.ok && mg.px + mg.pw < 12) { mg.ok = true; mg.sc += 1; if (mg.sc >= mg.goal) { endMG(true); return; } }
      if (mg.px < -14) spawnP(mg);
      ctx.fillStyle = pal.at(3); ctx.fillRect(mg.px, 53, mg.pw, 3);
      drawM(get(PET_SPRITES, s.stage), 12, 30 - mg.y, 2, false);
    } else {
      if (mg.errT > 0) mg.errT -= 0.1;
      if (mg.ph === 'show') { mg.t -= 0.1; if (mg.t <= 0) nextSwap(mg); }
      else if (mg.ph === 'swap' && mg.swap) {
        mg.swap.p += 0.1 / (mg.sc < 2 ? 0.65 : 0.5);
        if (mg.swap.p >= 1) { const { a, b } = mg.swap, tmp = mg.slots.at(a); mg.slots.splice(a, 1, mg.slots.at(b)); mg.slots.splice(b, 1, tmp); mg.left -= 1; mg.swap = null; if (mg.left > 0) nextSwap(mg); else mg.ph = 'pick'; }
      }
      for (let i = 0; i < 3; i++) {
        let bx = BX.at(i), by = 42;
        if (mg.ph === 'swap' && mg.swap) { const { a, b, p } = mg.swap; if (i === a) { bx = BX.at(a) + (BX.at(b) - BX.at(a)) * p; by = 42 - Math.sin(p * Math.PI) * 6; } else if (i === b) { bx = BX.at(b) + (BX.at(a) - BX.at(b)) * p; by = 42 + Math.sin(p * Math.PI) * 4; } }
        if (mg.ph === 'show' && mg.slots.at(i) === mg.target) drawM(get(PET_SPRITES, s.stage), bx - 5, 22, 2, false);
        const sx = Math.round(bx + (mg.err === i && mg.errT > 0 ? (tick % 2 === 0 ? -2 : 2) : 0));
        ctx.fillStyle = pal.at(3); ctx.fillRect(sx + 2, by, 10, 2); ctx.fillRect(sx, by + 2, 14, 10);
        ctx.fillStyle = pal.at(2); ctx.fillRect(sx + 1, by + 3, 12, 8);
      }
    }
    return;
  }
  if (tick % 3 === 0 && s.stage !== 'egg' && !s.sleeping && !s.wasBored) {
    if (walk > 0) { x += dir * 2; if (x < 10) { x = 10; dir = 1; } if (x > 62) { x = 62; dir = -1; } walk -= 1; }
    else if (Math.random() < 0.25) { dir = Math.random() < 0.5 ? -1 : 1; walk = 4; }
  }
  const dx = s.wasBored ? 64 : x, bob = !s.sleeping && walk % 2 === 1 ? -1 : 0;
  drawM(get(PET_SPRITES, s.stage), dx, 30 + bob + (s.sleeping ? 3 : 0), 2, s.wasBored ? true : dir < 0);
  if (s.sleeping) { ctx.fillStyle = pal.at(3); ctx.fillRect(dx + 4, 42, 16, 2); ctx.fillRect(dx + 18, 22 - (tick % 6), 4, 4); }
  if (washT > 0) { ctx.fillStyle = pal.at(3); ctx.fillRect(dx + 2, 34 - ((24 - washT) % 10), 5, 5); ctx.fillRect(dx + 16, 28 - ((28 - washT) % 10), 5, 5); washT -= 1; }
  if (food && foodT > 0) { drawM(get(FOOD_SPRITES, food), Math.max(4, dx - 14), 42, 1, false); foodT -= 1; }
  hearts = hearts.filter((h) => h.life > 0);
  hearts.forEach((h) => { drawM(HEART_7X6, h.hx, h.hy, 1, false); if (tick % 2 === 0) h.hy -= 1; h.life -= 1; });
}, 100);
applyTheme();
sync();
