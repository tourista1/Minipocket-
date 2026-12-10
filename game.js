import { THEMES, FOOD_SPRITES, HEART_7X6, PET_SPRITES } from './sprites.js';

const KEY = 'mochipocket_v1';
const clamp = (v) => Math.max(0, Math.min(100, v));
const FOODS = {
  rice: { hunger: 28, clean: -6 },
  berry: { hunger: 14, mood: 10, clean: -8 },
  soup: { hunger: 22, energy: 8, clean: -3 },
};
const NAMES = {
  egg: 'Œuf', baby: 'Boule', cat: 'Chaton', frog: 'Grenouille',
  dormouse: 'Loir', fox: 'Renard', duck: 'Canard', hedgehog: 'Hérisson',
};

const load = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (saved) return saved;
  } catch {}
  return {
    stage: 'egg', eggTaps: 0, hunger: 75, mood: 75, energy: 80, clean: 80,
    sleeping: false, boredCount: 0, wasBored: false, fedForBored: false,
    care: { feed: 0, play: 0, clean: 0, sleep: 0 }, pets: 0, theme: 0,
    lastSeen: Date.now(),
  };
};

const s = load();
const hrs = Math.min(48, Math.max(0, (Date.now() - s.lastSeen) / 3600000));
if (s.stage !== 'egg' && hrs > 0.01) {
  s.hunger = clamp(s.hunger - hrs * 3.5);
  s.mood = clamp(s.mood - hrs * 4);
  s.energy = clamp(s.sleeping ? s.energy + hrs * 18 : s.energy - hrs * 2);
  s.clean = clamp(s.clean - hrs * 2.5);
  if (hrs >= 1) s.pets = 0;
}

const lcd = document.getElementById('lcd');
const ctx = lcd.getContext('2d');
ctx.imageSmoothingEnabled = false;

let x = 42;
let dir = 1;
let walkTicks = 0;
let activeFood = null;
let foodTimer = 0;
let hearts = [];

const save = () => {
  s.lastSeen = Date.now();
  localStorage.setItem(KEY, JSON.stringify(s));
};

const drawMatrix = (m, ox, oy, scale = 1, flip = false) => {
  const pal = THEMES[s.theme].c;
  const w = m[0].length;
  for (let r = 0; r < m.length; r++) {
    for (let c = 0; c < w; c++) {
      const ch = m[r][flip ? w - 1 - c : c];
      if (ch === '0') continue;
      ctx.fillStyle = pal[Number(ch)];
      ctx.fillRect(Math.round(ox + c * scale), Math.round(oy + r * scale), scale, scale);
    }
  }
};

const paintFoodButtons = () => {
  document.querySelectorAll('#foodMenu button').forEach((btn) => {
    const c = btn.querySelector('canvas').getContext('2d');
    const pal = THEMES[s.theme].c;
    c.clearRect(0, 0, 10, 10);
    FOOD_SPRITES[btn.dataset.food].forEach((row, r) => {
      [...row].forEach((ch, col) => {
        if (ch === '0') return;
        c.fillStyle = pal[Number(ch)];
        c.fillRect(col, r, 1, 1);
      });
    });
  });
};

const applyTheme = () => {
  const t = THEMES[s.theme];
  t.c.forEach((hex, i) => document.documentElement.style.setProperty(`--c${i}`, hex));
  document.getElementById('themeBtn').textContent = t.name;
  paintFoodButtons();
};

const checkBored = () => {
  const bored = s.stage !== 'egg' && s.mood < 25;
  if (bored && !s.wasBored) {
    s.boredCount += 1;
    s.fedForBored = false;
  }
  s.wasBored = bored;
  return bored;
};

const evolve = () => {
  const total = s.care.feed + s.care.play + s.care.clean + s.care.sleep;
  if (s.stage !== 'baby' || total < 8) return;
  const rest = s.care.feed + s.care.sleep;
  if (s.boredCount >= 2) s.stage = 'hedgehog';
  else if (Math.abs(s.care.play - s.care.feed) <= 1 && s.care.play >= 2) s.stage = 'fox';
  else if (Math.abs(s.care.clean - s.care.play) <= 1 && s.care.clean >= 2) s.stage = 'duck';
  else if (s.care.play >= s.care.clean && s.care.play >= rest) s.stage = 'cat';
  else if (s.care.clean >= rest) s.stage = 'frog';
  else s.stage = 'dormouse';
};

const syncUI = () => {
  checkBored();
  evolve();
  document.getElementById('stage').textContent = NAMES[s.stage];
  document.getElementById('bHunger').style.width = `${s.hunger}%`;
  document.getElementById('bMood').style.width = `${s.mood}%`;
  document.getElementById('bEnergy').style.width = `${s.energy}%`;
  document.getElementById('bClean').style.width = `${s.clean}%`;
  document.getElementById('btnSleep').textContent = s.sleeping ? 'Réveil' : 'Dodo';
  save();
};

const feed = (key) => {
  if (s.stage === 'egg') return;
  const f = FOODS[key];
  s.sleeping = false;
  s.hunger = clamp(s.hunger + (f.hunger || 0));
  s.mood = clamp(s.mood + (f.mood || 0));
  s.energy = clamp(s.energy + (f.energy || 0));
  s.clean = clamp(s.clean + (f.clean || 0));
  s.care.feed += 1;
  if (s.wasBored) s.fedForBored = true;
  activeFood = key;
  foodTimer = 8;
  document.getElementById('foodMenu').hidden = true;
  syncUI();
};

const pet = () => {
  if (s.stage === 'egg') {
    s.eggTaps += 1;
    if (s.eggTaps >= 3) s.stage = 'baby';
    syncUI();
    return;
  }
  if (s.pets < 3) {
    s.pets += 1;
    s.mood = clamp(s.mood + (s.wasBored ? 2 : 6));
  }
  hearts.push({ hx: x + 5, hy: 22, life: 6 });
  syncUI();
};

document.getElementById('themeBtn').onclick = () => {
  s.theme = (s.theme + 1) % THEMES.length;
  applyTheme();
  save();
};
document.getElementById('btnFeed').onclick = () => {
  if (s.stage === 'egg') return;
  const menu = document.getElementById('foodMenu');
  menu.hidden = !menu.hidden;
};
document.querySelectorAll('#foodMenu button').forEach((btn) => {
  btn.onclick = () => feed(btn.dataset.food);
});
document.getElementById('btnClean').onclick = () => {
  if (s.stage === 'egg') return;
  s.sleeping = false;
  s.clean = clamp(s.clean + 45);
  s.care.clean += 1;
  if (s.wasBored && s.fedForBored) {
    s.mood = Math.max(s.mood, 35);
    s.fedForBored = false;
  }
  syncUI();
};
document.getElementById('btnSleep').onclick = () => {
  if (s.stage === 'egg') return;
  s.sleeping = !s.sleeping;
  if (s.sleeping) s.care.sleep += 1;
  syncUI();
};
document.getElementById('btnPlay').onclick = () => {
  if (s.stage === 'egg' || s.wasBored) return;
  s.sleeping = false;
  s.mood = clamp(s.mood + 15);
  s.energy = clamp(s.energy - 8);
  s.care.play += 1;
  syncUI();
};
lcd.addEventListener('pointerdown', pet);

setInterval(() => {
  const pal = THEMES[s.theme].c;
  ctx.fillStyle = pal[0];
  ctx.fillRect(0, 0, 96, 64);
  ctx.fillStyle = pal[1];
  ctx.fillRect(0, 54, 96, 10);

  if (s.stage !== 'egg' && !s.sleeping && !s.wasBored) {
    if (walkTicks > 0) {
      x += dir * 2;
      if (x < 10) { x = 10; dir = 1; }
      if (x > 62) { x = 62; dir = -1; }
      walkTicks -= 1;
    } else if (Math.random() < 0.25) {
      dir = Math.random() < 0.5 ? -1 : 1;
      walkTicks = 4;
    }
  }

  const drawX = s.wasBored ? 64 : x;
  const bob = walkTicks % 2 === 1 ? -1 : 0;
  drawMatrix(PET_SPRITES[s.stage], drawX, 30 + bob, 2, s.wasBored ? true : dir < 0);

  if (activeFood && foodTimer > 0) {
    drawMatrix(FOOD_SPRITES[activeFood], Math.max(4, drawX - 14), 42, 1, false);
    foodTimer -= 1;
  }

  hearts = hearts.filter((h) => h.life > 0);
  hearts.forEach((h) => {
    drawMatrix(HEART_7X6, h.hx, h.hy, 1, false);
    h.hy -= 2;
    h.life -= 1;
  });
}, 320);

applyTheme();
syncUI();
