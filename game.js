import { THEMES, FOOD_SPRITES, HEART_7X6, PET_SPRITES } from './sprites.js';

const KEY = 'mochipocket_v1';
const clamp = (v) => Math.max(0, Math.min(100, v));
const get = (obj, k) => Object.getOwnPropertyDescriptor(obj, k)?.value;
const FOODS = {
  rice: { hunger: 28, clean: -6 },
  berry: { hunger: 14, mood: 10, clean: -8 },
  soup: { hunger: 22, energy: 8, clean: -3 },
};
const NAMES = {
  egg: 'Œuf', baby: 'Boule', cat: 'Chaton', frog: 'Grenouille',
  dormouse: 'Loir', fox: 'Renard', duck: 'Canard', hedgehog: 'Hérisson',
};
const BUSH_X = Array.of(14, 41, 68);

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
const foodMenu = document.getElementById('foodMenu');
const playMenu = document.getElementById('playMenu');

let x = 42, dir = 1, walkTicks = 0, tick = 0;
let activeFood = null, foodTimer = 0, washTimer = 0;
let hearts = Array.of();
let mg = null;

const save = () => {
  s.lastSeen = Date.now();
  localStorage.setItem(KEY, JSON.stringify(s));
};

const drawMatrix = (m, ox, oy, scale = 1, flip = false) => {
  const pal = THEMES.at(s.theme).c;
  const w = m.at(0).length;
  for (let r = 0; r < m.length; r++) {
    for (let c = 0; c < w; c++) {
      const ch = m.at(r).at(flip ? w - 1 - c : c);
      if (ch === '0') continue;
      ctx.fillStyle = pal.at(Number(ch));
      ctx.fillRect(Math.round(ox + c * scale), Math.round(oy + r * scale), scale, scale);
    }
  }
};

const drawBubble = (bx, by, pal) => {
  ctx.fillStyle = pal.at(3);
  ctx.fillRect(bx, by, 5, 5);
  ctx.fillStyle = pal.at(0);
  ctx.fillRect(bx + 1, by + 1, 3, 3);
  ctx.fillStyle = pal.at(2);
  ctx.fillRect(bx + 1, by + 1, 1, 1);
};

const drawZ = (zx, zy, pal) => {
  ctx.fillStyle = pal.at(3);
  ctx.fillRect(zx, zy, 4, 1);
  ctx.fillRect(zx + 2, zy + 1, 1, 1);
  ctx.fillRect(zx + 1, zy + 2, 1, 1);
  ctx.fillRect(zx, zy + 3, 4, 1);
};

const drawBush = (bx, by, pal, shake = 0) => {
  const sx = Math.round(bx + shake);
  ctx.fillStyle = pal.at(3);
  ctx.fillRect(sx + 2, by, 10, 2);
  ctx.fillRect(sx, by + 2, 14, 10);
  ctx.fillStyle = pal.at(2);
  ctx.fillRect(sx + 1, by + 3, 12, 8);
  ctx.fillStyle = pal.at(1);
  ctx.fillRect(sx + 3, by + 4, 3, 2);
  ctx.fillRect(sx + 8, by + 6, 3, 2);
};

const paintFoodButtons = () => {
  foodMenu.querySelectorAll('button').forEach((btn) => {
    const c = btn.querySelector('canvas').getContext('2d');
    const pal = THEMES.at(s.theme).c;
    c.clearRect(0, 0, 10, 10);
    get(FOOD_SPRITES, btn.dataset.food).forEach((row, r) => {
      Array.from(row).forEach((ch, col) => {
        if (ch === '0') return;
        c.fillStyle = pal.at(Number(ch));
        c.fillRect(col, r, 1, 1);
      });
    });
  });
};

const applyTheme = () => {
  const t = THEMES.at(s.theme);
  t.c.forEach((hex, i) => document.documentElement.style.setProperty(`--c${i}`, hex));
  document.getElementById('themeBtn').textContent = t.name;
  paintFoodButtons();
};

const syncUI = () => {
  const bored = s.stage !== 'egg' && s.mood < 25;
  if (bored && !s.wasBored) { s.boredCount += 1; s.fedForBored = false; }
  s.wasBored = bored;
  const total = s.care.feed + s.care.play + s.care.clean + s.care.sleep;
  if (s.stage === 'baby' && total >= 8) {
    const rest = s.care.feed + s.care.sleep;
    if (s.boredCount >= 2) s.stage = 'hedgehog';
    else if (Math.abs(s.care.play - s.care.feed) <= 1 && s.care.play >= 2) s.stage = 'fox';
    else if (Math.abs(s.care.clean - s.care.play) <= 1 && s.care.clean >= 2) s.stage = 'duck';
    else if (s.care.play >= s.care.clean && s.care.play >= rest) s.stage = 'cat';
    else if (s.care.clean >= rest) s.stage = 'frog';
    else s.stage = 'dormouse';
  }
  document.getElementById('stage').textContent = get(NAMES, s.stage);
  document.getElementById('bHunger').style.width = `${s.hunger}%`;
  document.getElementById('bMood').style.width = `${s.mood}%`;
  document.getElementById('bEnergy').style.width = `${s.energy}%`;
  document.getElementById('bClean').style.width = `${s.clean}%`;
  document.getElementById('btnSleep').textContent = s.sleeping ? 'Réveil' : 'Dodo';
  save();
};

const finishGame = (won) => {
  mg = null;
  s.mood = clamp(s.mood + (won ? 25 : 6));
  s.energy = clamp(s.energy - (won ? 10 : 5));
  if (won) {
    s.care.play += 1;
    hearts.push({ hx: x + 5, hy: 22, life: 16 });
  }
  syncUI();
};

const spawnPuddle = (game) => {
  game.px = 98 + Math.random() * 36;
  game.spd = 24 + Math.random() * 14;
  game.pw = Math.random() < 0.45 ? 11 : 7;
  game.counted = false;
};

const startBushSwap = (game) => {
  const a = Math.floor(Math.random() * 3);
  const b = (a + 1 + Math.floor(Math.random() * 2)) % 3;
  game.swap = { a, b, p: 0 };
  game.phase = 'swap';
};

const startBushRound = (game) => {
  game.target = Math.floor(Math.random() * 3);
  game.slots = Array.of(0, 1, 2);
  game.phase = 'show';
  game.timer = 1.1;
  game.swapsLeft = game.score < 2 ? 2 : 3;
  game.swap = null;
};

const startGame = (type) => {
  if (s.stage === 'egg' || s.wasBored) return;
  s.sleeping = false;
  foodMenu.hidden = true;
  if (playMenu) playMenu.hidden = true;
  if (type === 'berries') {
    mg = { type, time: 25, score: 0, goal: 8, px: 36, berry: { x: 44, y: 4 }, flip: false };
  } else if (type === 'puddle') {
    mg = { type, time: 25, score: 0, goal: 6, y: 0, vy: 0, buf: 0, slow: 0, px: 102, spd: 28, pw: 8, counted: false };
    spawnPuddle(mg);
  } else {
    mg = { type, time: 25, score: 0, goal: 5, target: 0, slots: Array.of(0, 1, 2), phase: 'show', timer: 1, swapsLeft: 2, swap: null, errSlot: -1, errT: 0 };
    startBushRound(mg);
  }
  syncUI();
};
    document.getElementById('themeBtn').onclick = () => {
  s.theme = (s.theme + 1) % THEMES.length;
  applyTheme();
  save();
};
document.getElementById('btnFeed').onclick = () => {
  if (s.stage === 'egg' || mg) return;
  if (playMenu) playMenu.hidden = true;
  foodMenu.hidden = !foodMenu.hidden;
};
foodMenu.querySelectorAll('button').forEach((btn) => {
  btn.onclick = () => {
    if (s.stage === 'egg' || mg) return;
    const key = btn.dataset.food;
    const f = get(FOODS, key);
    s.sleeping = false;
    s.hunger = clamp(s.hunger + (f.hunger || 0));
    s.mood = clamp(s.mood + (f.mood || 0));
    s.energy = clamp(s.energy + (f.energy || 0));
    s.clean = clamp(s.clean + (f.clean || 0));
    s.care.feed += 1;
    if (s.wasBored) s.fedForBored = true;
    activeFood = key;
    foodTimer = 25;
    foodMenu.hidden = true;
    syncUI();
  };
});
document.getElementById('btnPlay').onclick = () => {
  if (s.stage === 'egg' || s.wasBored || mg) return;
  foodMenu.hidden = true;
  if (playMenu) playMenu.hidden = !playMenu.hidden;
};
if (playMenu) {
  playMenu.querySelectorAll('button').forEach((btn) => {
    btn.onclick = () => startGame(btn.dataset.game);
  });
}
document.getElementById('btnClean').onclick = () => {
  if (s.stage === 'egg' || mg) return;
  s.sleeping = false;
  s.clean = clamp(s.clean + 45);
  s.care.clean += 1;
  washTimer = 24;
  if (s.wasBored && s.fedForBored) { s.mood = Math.max(s.mood, 35); s.fedForBored = false; }
  syncUI();
};
document.getElementById('btnSleep').onclick = () => {
  if (s.stage === 'egg' || mg) return;
  foodMenu.hidden = true;
  if (playMenu) playMenu.hidden = true;
  s.sleeping = !s.sleeping;
  if (s.sleeping) s.care.sleep += 1;
  syncUI();
};

lcd.addEventListener('pointerdown', (e) => {
  const rect = lcd.getBoundingClientRect();
  const lx = ((e.clientX - rect.left) / rect.width) * 96;
  if (mg) {
    if (mg.type === 'berries') {
      mg.flip = lx < 48;
      mg.px = Math.max(4, Math.min(68, mg.px + (lx < 48 ? -12 : 12)));
    } else if (mg.type === 'puddle') {
      mg.buf = 0.25;
    } else if (mg.type === 'bush' && mg.phase === 'pick') {
      const idx = lx < 32 ? 0 : lx < 64 ? 1 : 2;
      if (mg.slots.at(idx) === mg.target) {
        mg.score += 1;
        if (mg.score >= mg.goal) finishGame(true);
        else startBushRound(mg);
      } else {
        mg.time = Math.max(0, mg.time - 1.5);
        mg.errSlot = idx;
        mg.errT = 0.4;
      }
    }
    return;
  }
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
  hearts.push({ hx: (s.wasBored ? 64 : x) + 5, hy: 22, life: 16 });
  syncUI();
});

const stepMiniGame = (dt) => {
  mg.time -= dt;
  if (mg.time <= 0) { finishGame(false); return; }
  if (mg.type === 'berries') {
    mg.berry.y += 22 * dt;
    const hitX = mg.berry.x + 8 > mg.px + 2 && mg.berry.x < mg.px + 22;
    if (mg.berry.y >= 34 && hitX) {
      mg.score += 1;
      if (mg.score >= mg.goal) { finishGame(true); return; }
      mg.berry = { x: 8 + Math.random() * 72, y: 4 };
    } else if (mg.berry.y > 54) {
      mg.berry = { x: 8 + Math.random() * 72, y: 4 };
    }
  } else if (mg.type === 'puddle') {
    if (mg.buf > 0) mg.buf -= dt;
    if (mg.slow > 0) mg.slow -= dt;
    if (mg.buf > 0 && mg.y === 0) { mg.vy = 66; mg.buf = 0; }
    if (mg.y > 0 || mg.vy > 0) {
      mg.y += mg.vy * dt;
      mg.vy -= 125 * dt;
      if (mg.y <= 0) { mg.y = 0; mg.vy = 0; }
    }
    mg.px -= (mg.slow > 0 ? mg.spd * 0.65 : mg.spd) * dt;
    if (mg.px < 24 && mg.px + mg.pw > 16 && mg.y < 5) mg.slow = 0.8;
    if (!mg.counted && mg.px + mg.pw < 12) {
      mg.counted = true;
      mg.score += 1;
      if (mg.score >= mg.goal) { finishGame(true); return; }
    }
    if (mg.px < -14) spawnPuddle(mg);
  } else if (mg.type === 'bush') {
    if (mg.errT > 0) mg.errT -= dt;
    if (mg.phase === 'show') {
      mg.timer -= dt;
      if (mg.timer <= 0) startBushSwap(mg);
    } else if (mg.phase === 'swap' && mg.swap) {
      mg.swap.p += dt / (mg.score < 2 ? 0.65 : 0.5);
      if (mg.swap.p >= 1) {
        const { a, b } = mg.swap;
        const tmp = mg.slots.at(a);
        mg.slots.splice(a, 1, mg.slots.at(b));
        mg.slots.splice(b, 1, tmp);
        mg.swapsLeft -= 1;
        mg.swap = null;
        if (mg.swapsLeft > 0) startBushSwap(mg);
        else mg.phase = 'pick';
      }
    }
  }
};

setInterval(() => {
  tick += 1;
  const pal = THEMES.at(s.theme).c;
  ctx.fillStyle = pal.at(0);
  ctx.fillRect(0, 0, 96, 64);
  ctx.fillStyle = pal.at(1);
  ctx.fillRect(0, 54, 96, 10);

  if (mg) {
    stepMiniGame(0.1);
    if (!mg) return;
    ctx.fillStyle = pal.at(3);
    ctx.font = 'bold 8px monospace';
    ctx.fillText(`${mg.score}/${mg.goal}`, 4, 9);
    ctx.fillText(`${Math.ceil(mg.time)}s`, 74, 9);
    if (mg.type === 'berries') {
      drawMatrix(FOOD_SPRITES.berry, mg.berry.x, mg.berry.y, 1, false);
      drawMatrix(get(PET_SPRITES, s.stage), mg.px, 30, 2, mg.flip);
    } else if (mg.type === 'puddle') {
      ctx.fillStyle = pal.at(3);
      ctx.fillRect(mg.px, 53, mg.pw, 3);
      ctx.fillStyle = pal.at(2);
      ctx.fillRect(mg.px + 1, 54, mg.pw - 2, 1);
      drawMatrix(get(PET_SPRITES, s.stage), 12, 30 - mg.y, 2, false);
    } else if (mg.type === 'bush') {
      for (let i = 0; i < 3; i++) {
        let bx = BUSH_X.at(i);
        let by = 42;
        if (mg.phase === 'swap' && mg.swap) {
          const { a, b, p } = mg.swap;
          if (i === a) {
            bx = BUSH_X.at(a) + (BUSH_X.at(b) - BUSH_X.at(a)) * p;
            by = 42 - Math.sin(p * Math.PI) * 6;
          } else if (i === b) {
            bx = BUSH_X.at(b) + (BUSH_X.at(a) - BUSH_X.at(b)) * p;
            by = 42 + Math.sin(p * Math.PI) * 4;
          }
        }
        if (mg.phase === 'show' && mg.slots.at(i) === mg.target) {
          drawMatrix(get(PET_SPRITES, s.stage), bx - 5, 22, 2, false);
        }
        const shake = mg.errSlot === i && mg.errT > 0 ? (tick % 2 === 0 ? -2 : 2) : 0;
        drawBush(bx, by, pal, shake);
      }
    }
    return;
  }

  if (tick % 3 === 0 && s.stage !== 'egg' && !s.sleeping && !s.wasBored) {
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
  const bob = !s.sleeping && walkTicks % 2 === 1 ? -1 : 0;
  const sleepY = s.sleeping ? 3 : 0;
  drawMatrix(get(PET_SPRITES, s.stage), drawX, 30 + bob + sleepY, 2, s.wasBored ? true : dir < 0);

  if (s.sleeping) {
    ctx.fillStyle = pal.at(3);
    ctx.fillRect(drawX + 4, 42, 16, 2);
    const step = tick % 12;
    drawZ(drawX + 18, 26 - Math.floor(step / 2), pal);
    if (step > 4) drawZ(drawX + 24, 20 - Math.floor((step - 4) / 2), pal);
  }
  if (washTimer > 0) {
    const rise = (24 - washTimer) % 10;
    drawBubble(drawX + 2, 34 - rise, pal);
    drawBubble(drawX + 16, 28 - ((rise + 4) % 10), pal);
    drawBubble(drawX + 9, 22 - ((rise + 7) % 10), pal);
    washTimer -= 1;
  }
  if (activeFood && foodTimer > 0) {
    drawMatrix(get(FOOD_SPRITES, activeFood), Math.max(4, drawX - 14), 42, 1, false);
    foodTimer -= 1;
  }
  hearts = hearts.filter((h) => h.life > 0);
  hearts.forEach((h) => {
    drawMatrix(HEART_7X6, h.hx, h.hy, 1, false);
    if (tick % 2 === 0) h.hy -= 1;
    h.life -= 1;
  });
}, 100);

applyTheme();
syncUI();
  
