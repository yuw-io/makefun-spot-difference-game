// Twinlight Atelier — a spot-the-difference game in six painted scenes.
// Two near-identical pictures hang side by side in the fox's atelier; the
// right-hand copy has been quietly altered. Find every change before the
// lamplight runs out. All art is original generated illustration; every
// sound is synthesised with WebAudio. No network, no build step.

const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
const W = 1280, H = 800;

// ---------- assets ----------
const ASSET_NAMES = [
  'scene-harbor', 'scene-market', 'scene-garden', 'scene-snow',
  'scene-library', 'scene-oasis', 'mascot',
  'obj-cat', 'obj-lantern', 'obj-teapot', 'obj-sunflower', 'obj-kite',
  'obj-owl', 'obj-mushrooms', 'obj-sailboat', 'obj-balloon', 'obj-fox',
  'obj-books', 'obj-wateringcan',
];
const IMG = {};
let loaded = 0;
for (const n of ASSET_NAMES) {
  const im = new Image();
  im.onload = () => { loaded++; };
  im.src = `assets/${n}.${n.startsWith('scene') ? 'jpg' : 'png'}`;
  IMG[n] = im;
}

// ---------- level data ----------
// Coordinates are panel-normalised (0..1). A difference is an object placed
// in both pictures with one change on the right: vanish / appear / tint /
// move / flip / grow. Decoys sit identically in both, so an object being
// present never gives a difference away by itself.
// d: [object, x, y, size(px tall), kind, arg]
const LEVELS = [
  {
    name: 'Harbor at Dusk', scene: 'scene-harbor', time: 150,
    decoys: [['lantern', .08, .66, 74], ['sailboat', .55, .60, 66], ['cat', .30, .88, 62]],
    diffs: [
      ['kite', .22, .16, 92, 'vanish'],
      ['balloon', .78, .14, 96, 'appear'],
      ['lantern', .88, .52, 70, 'tint', 140],
      ['teapot', .14, .86, 58, 'move', .09],
      ['owl', .62, .30, 60, 'flip'],
      ['mushrooms', .44, .90, 56, 'grow', 1.45],
      ['sunflower', .70, .84, 78, 'vanish'],
      ['fox', .36, .74, 72, 'appear'],
    ],
  },
  {
    name: 'Lantern Market', scene: 'scene-market', time: 150,
    decoys: [['cat', .12, .90, 60], ['teapot', .82, .72, 56], ['books', .50, .88, 60]],
    diffs: [
      ['lantern', .30, .20, 84, 'tint', 160],
      ['owl', .66, .16, 62, 'vanish'],
      ['sunflower', .08, .62, 80, 'move', -.07],
      ['kite', .86, .24, 88, 'appear'],
      ['mushrooms', .38, .92, 54, 'vanish'],
      ['fox', .58, .82, 70, 'flip'],
      ['wateringcan', .74, .90, 62, 'grow', 1.5],
      ['balloon', .16, .14, 90, 'tint', 120],
    ],
  },
  {
    name: 'The Glass Garden', scene: 'scene-garden', time: 140,
    decoys: [['wateringcan', .16, .84, 62], ['owl', .84, .30, 58], ['lantern', .50, .18, 66]],
    diffs: [
      ['cat', .66, .78, 64, 'vanish'],
      ['sunflower', .26, .66, 84, 'tint', 150],
      ['mushrooms', .80, .88, 58, 'appear'],
      ['teapot', .44, .90, 56, 'flip'],
      ['kite', .14, .22, 86, 'move', .10],
      ['fox', .34, .80, 70, 'grow', 1.4],
      ['books', .90, .66, 60, 'vanish'],
      ['balloon', .68, .14, 88, 'appear'],
    ],
  },
  {
    name: 'Snow Village', scene: 'scene-snow', time: 140,
    decoys: [['lantern', .20, .58, 68], ['cat', .78, .86, 60], ['books', .52, .90, 58]],
    diffs: [
      ['owl', .12, .24, 62, 'tint', 130],
      ['fox', .40, .84, 72, 'vanish'],
      ['kite', .64, .18, 90, 'flip'],
      ['sunflower', .88, .70, 78, 'appear'],
      ['teapot', .30, .90, 56, 'grow', 1.5],
      ['balloon', .84, .16, 92, 'move', -.09],
      ['mushrooms', .60, .92, 54, 'tint', 170],
      ['wateringcan', .08, .82, 60, 'vanish'],
    ],
  },
  {
    name: 'The Old Library', scene: 'scene-library', time: 130,
    decoys: [['books', .14, .88, 62], ['lantern', .86, .30, 66], ['cat', .60, .90, 60]],
    diffs: [
      ['owl', .30, .22, 60, 'appear'],
      ['teapot', .48, .68, 58, 'tint', 145],
      ['fox', .82, .84, 70, 'move', .08],
      ['sunflower', .10, .58, 80, 'vanish'],
      ['kite', .66, .20, 84, 'grow', 1.4],
      ['mushrooms', .36, .92, 54, 'flip'],
      ['balloon', .90, .14, 86, 'vanish'],
      ['wateringcan', .70, .88, 60, 'tint', 125],
    ],
  },
  {
    name: 'Oasis Golden Hour', scene: 'scene-oasis', time: 130,
    decoys: [['sailboat', .62, .72, 64], ['sunflower', .12, .80, 78], ['lantern', .34, .60, 66]],
    diffs: [
      ['balloon', .24, .16, 94, 'flip'],
      ['cat', .48, .88, 62, 'appear'],
      ['kite', .80, .20, 90, 'tint', 155],
      ['fox', .16, .92, 70, 'grow', 1.45],
      ['owl', .56, .30, 60, 'vanish'],
      ['teapot', .88, .84, 58, 'move', -.08],
      ['mushrooms', .72, .92, 56, 'appear'],
      ['books', .38, .76, 60, 'tint', 135],
    ],
  },
];

// ---------- state ----------
const PANEL = { y: 124, w: 600, h: 516, lx: 24, rx: 656 };
const state = {
  screen: 'menu',           // menu | play | complete | campaign
  level: 0,
  found: new Set(),
  timeLeft: 0, score: 0, combo: 0, bestCombo: 0, mistakes: 0,
  hints: 3, hintIdx: -1, hintUntil: 0,
  rings: [],                // {x,y,t0} find celebrations, panel coords
  particles: [], floaters: [], wrongMark: null, shakeUntil: 0,
  mouse: { x: 0, y: 0, inPanel: -1, nx: 0, ny: 0 },
  blink: false, loupe: false, lastFindAt: 0,
  stars: [0, 0, 0, 0, 0, 0], unlocked: 1, totalScore: 0,
  message: '', messageUntil: 0, startedAt: 0,
};
try {
  const save = JSON.parse(localStorage.getItem('twinlight') || 'null');
  if (save) { state.stars = save.stars; state.unlocked = save.unlocked; state.totalScore = save.totalScore; }
} catch (e) { /* fresh start */ }
function persist() {
  try {
    localStorage.setItem('twinlight', JSON.stringify(
      { stars: state.stars, unlocked: state.unlocked, totalScore: state.totalScore }));
  } catch (e) { /* storage unavailable */ }
}

// ---------- audio (all synthesised) ----------
let AC = null;
function audio() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { } }
  if (AC && AC.state === 'suspended') AC.resume();
  return AC;
}
function tone(freq, dur, type = 'sine', gain = 0.16, when = 0, slide = 0) {
  const ac = audio(); if (!ac) return;
  const t = ac.currentTime + when;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ac.destination);
  o.start(t); o.stop(t + dur + 0.02);
}
const sfx = {
  find(combo) { const base = 660 * Math.pow(1.059, Math.min(combo, 8)); tone(base, .18, 'sine', .18); tone(base * 1.5, .26, 'sine', .14, .07); },
  wrong() { tone(160, .22, 'triangle', .18, 0, -70); },
  hint() { tone(1180, .3, 'sine', .1); tone(1560, .34, 'sine', .08, .1); },
  tick() { tone(980, .06, 'square', .05); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, .4, 'sine', .16, i * .12)); },
  lose() { [392, 330, 262].forEach((f, i) => tone(f, .4, 'triangle', .15, i * .16)); },
  click() { tone(720, .07, 'sine', .08); },
};

// ---------- game logic ----------
function startLevel(i) {
  state.level = i;
  state.screen = 'play';
  state.found = new Set();
  state.timeLeft = LEVELS[i].time;
  state.score = 0; state.combo = 0; state.bestCombo = 0; state.mistakes = 0;
  state.hints = 3; state.hintIdx = -1;
  state.rings = []; state.particles = []; state.floaters = [];
  state.wrongMark = null; state.startedAt = performance.now();
  say(`${LEVELS[i].name} — ${LEVELS[i].diffs.length} changes hide in the right-hand picture.`);
}
function say(text, ms = 4200) {
  state.message = text;
  state.messageUntil = performance.now() + ms;
}
function remaining() { return LEVELS[state.level].diffs.length - state.found.size; }

// Where a difference's object sits in each picture (panel-normalised).
function diffSpots(d) {
  const [obj, x, y, size, kind, arg] = d;
  const left = { obj, x, y, size, flip: false, hue: 0, show: kind !== 'appear' };
  const right = { obj, x, y, size, flip: false, hue: 0, show: kind !== 'vanish' };
  if (kind === 'tint') right.hue = arg;
  if (kind === 'move') right.x = x + arg;
  if (kind === 'flip') right.flip = true;
  if (kind === 'grow') right.size = size * arg;
  return [left, right];
}
function hitRadius(d) { return Math.max(0.045, (d[3] * 0.62) / PANEL.w); }

function panelAt(mx, my) {
  if (my < PANEL.y || my > PANEL.y + PANEL.h) return -1;
  if (mx >= PANEL.lx && mx <= PANEL.lx + PANEL.w) return 0;
  if (mx >= PANEL.rx && mx <= PANEL.rx + PANEL.w) return 1;
  return -1;
}
function toNorm(mx, my, panel) {
  const px = panel === 0 ? PANEL.lx : PANEL.rx;
  return { nx: (mx - px) / PANEL.w, ny: (my - PANEL.y) / PANEL.h };
}

function clickPanel(mx, my) {
  const panel = panelAt(mx, my);
  if (panel < 0 || state.screen !== 'play') return;
  const { nx, ny } = toNorm(mx, my, panel);
  const diffs = LEVELS[state.level].diffs;
  for (let i = 0; i < diffs.length; i++) {
    if (state.found.has(i)) continue;
    const d = diffs[i];
    const spots = diffSpots(d);
    const spot = spots[panel].show ? spots[panel] : spots[1 - panel];
    const dx = (nx - spot.x) * PANEL.w, dy = (ny - spot.y) * PANEL.h;
    if (Math.hypot(dx, dy) <= hitRadius(d) * PANEL.w) { foundDiff(i, d); return; }
  }
  // wrong click
  state.mistakes++;
  state.combo = 0;
  state.timeLeft = Math.max(0, state.timeLeft - 5);
  state.wrongMark = { panel, nx, ny, until: performance.now() + 650 };
  state.shakeUntil = performance.now() + 320;
  sfx.wrong();
  say('Nothing changed there — the lamplight dims (−5s).', 2200);
}
function foundDiff(i, d) {
  const now = performance.now();
  state.found.add(i);
  state.combo = (now - state.lastFindAt < 9000) ? state.combo + 1 : 1;
  state.lastFindAt = now;
  state.bestCombo = Math.max(state.bestCombo, state.combo);
  const gained = 100 * state.combo;
  state.score += gained;
  state.rings.push({ x: d[1], y: d[2], r: hitRadius(d) * PANEL.w, t0: now });
  burst(d[1], d[2]);
  state.floaters.push({ x: d[1], y: d[2], text: `+${gained}`, t0: now });
  if (state.hintIdx === i) state.hintIdx = -1;
  sfx.find(state.combo);
  if (remaining() === 0) { finishLevel(true); return; }
  say(state.combo >= 3 ? `Streak ×${state.combo}! ${remaining()} to go.` : `Found it. ${remaining()} to go.`, 2400);
}
function burst(nx, ny) {
  for (let k = 0; k < 26; k++) {
    const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 130;
    state.particles.push({
      nx, ny, vx: Math.cos(a) * sp / PANEL.w, vy: Math.sin(a) * sp / PANEL.h - 0.12,
      t0: performance.now(), life: 750 + Math.random() * 450,
      hue: 38 + Math.random() * 24, size: 2 + Math.random() * 3.4,
    });
  }
}
function useHint() {
  if (state.screen !== 'play' || state.hints <= 0) return;
  const open = LEVELS[state.level].diffs.map((d, i) => i).filter(i => !state.found.has(i));
  if (!open.length) return;
  state.hints--;
  state.score = Math.max(0, state.score - 150);
  state.hintIdx = open[Math.floor(Math.random() * open.length)];
  state.hintUntil = performance.now() + 2600;
  sfx.hint();
  say('The fox circles a corner of the picture… (−150)', 2600);
}
function finishLevel(won) {
  const lv = LEVELS[state.level];
  if (won) {
    const timeBonus = Math.round(state.timeLeft) * 5;
    state.score += timeBonus;
    const frac = state.timeLeft / lv.time;
    const stars = frac > 0.45 && state.mistakes <= 2 ? 3 : frac > 0.2 ? 2 : 1;
    state.stars[state.level] = Math.max(state.stars[state.level], stars);
    state.unlocked = Math.max(state.unlocked, Math.min(LEVELS.length, state.level + 2));
    state.totalScore += state.score;
    state.lastStars = stars; state.lastBonus = timeBonus;
    sfx.win();
  } else {
    state.lastStars = 0; state.lastBonus = 0;
    sfx.lose();
  }
  persist();
  state.screen = 'complete';
  state.won = won;
}

// ---------- drawing helpers ----------
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function text(str, x, y, size, color = '#f3e9d2', align = 'left', weight = 'normal', font = 'Georgia, serif') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function drawObject(spot, px) {
  if (!spot.show) return;
  const im = IMG[`obj-${spot.obj}`];
  if (!im.complete || !im.naturalWidth) return;
  const h = spot.size, w = h * im.naturalWidth / im.naturalHeight;
  const cx = px + spot.x * PANEL.w, cy = PANEL.y + spot.y * PANEL.h;
  ctx.save();
  ctx.shadowColor = 'rgba(20,10,30,.45)';
  ctx.shadowBlur = 7; ctx.shadowOffsetY = 4;
  if (spot.hue) ctx.filter = `hue-rotate(${spot.hue}deg)`;
  if (spot.flip) { ctx.translate(cx, cy); ctx.scale(-1, 1); ctx.translate(-cx, -cy); }
  ctx.drawImage(im, cx - w / 2, cy - h / 2, w, h);
  ctx.restore();
}
function drawPanel(panel, now) {
  const lv = LEVELS[state.level];
  const px = panel === 0 ? PANEL.lx : PANEL.rx;
  // gilt frame
  ctx.save();
  const grad = ctx.createLinearGradient(px, PANEL.y, px, PANEL.y + PANEL.h);
  grad.addColorStop(0, '#c9a24d'); grad.addColorStop(0.5, '#8a6a2a'); grad.addColorStop(1, '#c9a24d');
  ctx.fillStyle = grad;
  rr(px - 7, PANEL.y - 7, PANEL.w + 14, PANEL.h + 14, 12); ctx.fill();
  ctx.beginPath(); rr(px, PANEL.y, PANEL.w, PANEL.h, 6); ctx.clip();
  const scene = IMG[lv.scene];
  if (scene.complete && scene.naturalWidth) ctx.drawImage(scene, px, PANEL.y, PANEL.w, PANEL.h);
  // blink-compare: holding Space flickers the original over the copy
  const blinkShow = state.blink && panel === 1 && Math.floor(now / 260) % 2 === 0;
  for (const [obj, x, y, size] of lv.decoys) drawObject({ obj, x, y, size, show: true }, px);
  lv.diffs.forEach((d, i) => {
    const spots = diffSpots(d);
    drawObject(blinkShow ? spots[0] : spots[panel], px);
  });
  // found markers: gold ring + tick, mirrored on both pictures
  for (const i of state.found) {
    const d = lv.diffs[i];
    const cx = px + d[1] * PANEL.w, cy = PANEL.y + d[2] * PANEL.h;
    const r = hitRadius(d) * PANEL.w;
    ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 4;
    ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 6;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffd75e';
    ctx.beginPath(); ctx.arc(cx + r * 0.72, cy - r * 0.72, 11, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5a3d08'; ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.72 - 5, cy - r * 0.72);
    ctx.lineTo(cx + r * 0.72 - 1, cy - r * 0.72 + 4);
    ctx.lineTo(cx + r * 0.72 + 6, cy - r * 0.72 - 4);
    ctx.stroke();
  }
  // expanding celebration rings
  for (const ring of state.rings) {
    const age = (now - ring.t0) / 700;
    if (age > 1) continue;
    ctx.strokeStyle = `rgba(255,215,94,${1 - age})`;
    ctx.lineWidth = 5 - age * 3;
    ctx.beginPath();
    ctx.arc(px + ring.x * PANEL.w, PANEL.y + ring.y * PANEL.h, ring.r * (0.5 + age * 1.1), 0, Math.PI * 2);
    ctx.stroke();
  }
  // hint pulse
  if (state.hintIdx >= 0 && now < state.hintUntil) {
    const d = lv.diffs[state.hintIdx];
    const pulse = 0.5 + 0.5 * Math.sin(now / 130);
    ctx.strokeStyle = `rgba(120,230,255,${0.45 + pulse * 0.5})`;
    ctx.lineWidth = 3.5;
    ctx.setLineDash([9, 7]);
    ctx.beginPath();
    ctx.arc(px + d[1] * PANEL.w, PANEL.y + d[2] * PANEL.h, 64 + pulse * 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // wrong-click cross
  const wm = state.wrongMark;
  if (wm && wm.panel === panel && now < wm.until) {
    const cx = px + wm.nx * PANEL.w, cy = PANEL.y + wm.ny * PANEL.h, s = 17;
    ctx.strokeStyle = '#ff5d5d'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - s, cy - s); ctx.lineTo(cx + s, cy + s);
    ctx.moveTo(cx + s, cy - s); ctx.lineTo(cx - s, cy + s);
    ctx.stroke();
  }
  ctx.restore();
  // caption pill inside the frame's top-left corner
  const label = panel === 0 ? 'the original' : 'the altered copy';
  ctx.font = 'italic 16px Georgia, serif';
  const lw = ctx.measureText(label).width + 22;
  ctx.fillStyle = 'rgba(20,14,40,.72)';
  rr(px + 10, PANEL.y + 10, lw, 27, 13); ctx.fill();
  text(label, px + 10 + lw / 2, PANEL.y + 24, 16, '#e9dcba', 'center', 'italic');
}

// ---------- screens ----------
function backdrop(now) {
  const g = ctx.createRadialGradient(640, 330, 120, 640, 420, 900);
  g.addColorStop(0, '#33265e'); g.addColorStop(1, '#17122b');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // drifting dust motes in the lamplight
  ctx.fillStyle = 'rgba(255,220,150,.5)';
  for (let i = 0; i < 42; i++) {
    const x = (i * 173 + Math.sin(now / 2400 + i) * 26 + 1280) % 1280;
    const y = (i * 97 + now / 90 * (0.4 + (i % 5) * 0.14)) % 800;
    ctx.globalAlpha = 0.12 + (i % 4) * 0.07;
    ctx.beginPath(); ctx.arc(x, y, 1.6 + (i % 3), 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
function drawMascot(x, y, h, now) {
  const im = IMG.mascot;
  if (!im.complete || !im.naturalWidth) return;
  const bob = Math.sin(now / 460) * 5;
  const w = h * im.naturalWidth / im.naturalHeight;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.ellipse(x, y + 4, w * 0.34, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 5;
  ctx.drawImage(im, x - w / 2, y - h + bob, w, h);
  ctx.restore();
}
const buttons = [];
function button(x, y, w, h, label, action, opts = {}) {
  const hover = state.mouse.x >= x && state.mouse.x <= x + w && state.mouse.y >= y && state.mouse.y <= y + h;
  ctx.save();
  ctx.fillStyle = opts.disabled ? '#3a3358' : hover ? '#e8b64c' : '#c9a24d';
  rr(x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,200,.65)'; ctx.lineWidth = 1.6;
  rr(x + 3, y + 3, w - 6, h - 6, 9); ctx.stroke();
  text(label, x + w / 2, y + h / 2 + 1, opts.size || 21, opts.disabled ? '#8d84ad' : '#3a2705', 'center', 'bold');
  ctx.restore();
  if (!opts.disabled) buttons.push({ x, y, w, h, action });
}
function starRow(cx, cy, n, size = 30) {
  for (let i = 0; i < 3; i++) {
    const x = cx + (i - 1) * (size + 14);
    ctx.save();
    ctx.translate(x, cy);
    ctx.fillStyle = i < n ? '#ffd75e' : 'rgba(255,255,255,.16)';
    ctx.strokeStyle = i < n ? '#a97b16' : 'rgba(255,255,255,.25)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const r = k % 2 ? size * 0.45 : size;
      const a = -Math.PI / 2 + k * Math.PI / 5;
      ctx[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
}

function drawMenu(now) {
  backdrop(now);
  text('TWINLIGHT ATELIER', 640, 84, 58, '#ffd75e', 'center', 'bold');
  text('six painted scenes · every copy quietly altered · find each change before the lamplight dies',
    640, 130, 19, '#cdbb8f', 'center', 'italic');
  drawMascot(118, 560, 300, now);
  text('Fenn the fox restores', 118, 592, 17, '#cdbb8f', 'center', 'italic');
  text('the paintings — you', 118, 616, 17, '#cdbb8f', 'center', 'italic');
  text('catch what changed.', 118, 640, 17, '#cdbb8f', 'center', 'italic');
  LEVELS.forEach((lv, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = 268 + col * 332, y = 176 + row * 268, w = 308, h = 240;
    const locked = i >= state.unlocked;
    const hover = !locked && state.mouse.x >= x && state.mouse.x <= x + w && state.mouse.y >= y && state.mouse.y <= y + h;
    ctx.save();
    ctx.fillStyle = hover ? '#463672' : '#2c2150';
    rr(x - 6, y - 6, w + 12, h + 12, 14); ctx.fill();
    ctx.beginPath(); rr(x, y, w, 168, 9); ctx.clip();
    const im = IMG[lv.scene];
    if (im.complete && im.naturalWidth) ctx.drawImage(im, x, y, w, 168);
    if (locked) { ctx.fillStyle = 'rgba(16,12,34,.72)'; ctx.fillRect(x, y, w, 168); }
    ctx.restore();
    text(`${i + 1}. ${lv.name}`, x + w / 2, y + 192, 21, locked ? '#8d84ad' : '#f3e9d2', 'center', 'bold');
    if (locked) text('finish the scene before to unlock', x + w / 2, y + 220, 15, '#8d84ad', 'center', 'italic');
    else {
      starRow(x + w / 2 - 52, y + 219, state.stars[i], 13);
      text(`${lv.diffs.length} changes · ${lv.time}s`, x + w / 2 + 58, y + 220, 15, '#cdbb8f', 'center');
      buttons.push({ x, y, w, h, action: () => { sfx.click(); startLevel(i); } });
    }
  });
  text(`total score ${state.totalScore}   ·   click a scene to begin   ·   hold Space to blink-compare, Shift for the loupe, H for a hint`,
    640, 756, 17, '#a99cc9', 'center');
}

function drawPlay(now) {
  backdrop(now);
  const lv = LEVELS[state.level];
  const shake = now < state.shakeUntil ? (Math.random() - 0.5) * 7 : 0;
  ctx.save();
  ctx.translate(shake, 0);
  // HUD
  text(`${state.level + 1} · ${lv.name}`, 24, 40, 27, '#f3e9d2', 'left', 'bold');
  drawMascot(1216, 104, 92, now);
  const rem = remaining();
  ctx.save();
  ctx.fillStyle = '#2c2150'; rr(512, 10, 256, 66, 14); ctx.fill();
  ctx.strokeStyle = '#c9a24d'; ctx.lineWidth = 2; rr(512, 10, 256, 66, 14); ctx.stroke();
  text(String(rem), 592, 44, 46, '#ffd75e', 'center', 'bold');
  text(rem === 1 ? 'change left' : 'changes left', 692, 44, 19, '#cdbb8f', 'center', 'italic');
  ctx.restore();
  text(`score ${state.score}`, 1010, 34, 23, '#f3e9d2', 'right', 'bold');
  if (state.combo >= 2) text(`streak ×${state.combo}`, 1010, 64, 19, '#ffb84d', 'right', 'bold');
  // lamplight timer bar
  const frac = Math.max(0, state.timeLeft / lv.time);
  ctx.fillStyle = 'rgba(255,255,255,.12)'; rr(24, 82, 980, 13, 7); ctx.fill();
  const tg = ctx.createLinearGradient(24, 0, 1004, 0);
  tg.addColorStop(0, frac < 0.22 ? '#ff5d5d' : '#ffb84d'); tg.addColorStop(1, '#ffd75e');
  ctx.fillStyle = tg; rr(24, 82, 980 * frac, 13, 7); ctx.fill();
  text(`${Math.ceil(state.timeLeft)}s`, 1024, 89, 19, frac < 0.22 ? '#ff8a8a' : '#cdbb8f', 'left', 'bold');
  drawPanel(0, now);
  drawPanel(1, now);
  // particles + floaters over both panels
  for (const p of state.particles) {
    const age = (now - p.t0) / p.life;
    if (age > 1) continue;
    const nx = p.nx + p.vx * age, ny = p.ny + p.vy * age + 0.14 * age * age;
    ctx.fillStyle = `hsla(${p.hue},95%,65%,${1 - age})`;
    for (const px of [PANEL.lx, PANEL.rx]) {
      ctx.beginPath();
      ctx.arc(px + nx * PANEL.w, PANEL.y + ny * PANEL.h, p.size * (1 - age * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (const f of state.floaters) {
    const age = (now - f.t0) / 1100;
    if (age > 1) continue;
    ctx.globalAlpha = 1 - age;
    for (const px of [PANEL.lx, PANEL.rx]) {
      text(f.text, px + f.x * PANEL.w, PANEL.y + f.y * PANEL.h - 46 - age * 44, 27, '#ffd75e', 'center', 'bold');
    }
    ctx.globalAlpha = 1;
  }
  // found tally as little object portraits
  lv.diffs.forEach((d, i) => {
    const x = 24 + i * 52, y = 664;
    ctx.fillStyle = state.found.has(i) ? '#463672' : 'rgba(255,255,255,.06)';
    rr(x, y, 44, 44, 9); ctx.fill();
    if (state.found.has(i)) {
      const im = IMG[`obj-${d[0]}`];
      if (im.complete && im.naturalWidth) {
        const h = 36, w = h * im.naturalWidth / im.naturalHeight;
        ctx.drawImage(im, x + 22 - w / 2, y + 22 - h / 2, w, h);
      }
    } else text('?', x + 22, y + 23, 21, '#6f6396', 'center', 'bold');
  });
  button(1052, 660, 204, 52, `Hint · ${state.hints} left`, useHint, { disabled: state.hints <= 0, size: 20 });
  button(1052, 722, 204, 44, 'Back to scenes', () => { state.screen = 'menu'; }, { size: 18 });
  if (now < state.messageUntil) text(state.message, 24, 736, 20, '#e9dcba', 'left', 'italic');
  text('click either picture · hold Space blink-compare · hold Shift loupe · H hint · Esc scenes',
    24, 772, 15.5, '#8d84ad', 'left');
  // loupe: magnified twin circles under the cursor
  if (state.loupe && state.mouse.inPanel >= 0) drawLoupe(now);
  ctx.restore();
}
function drawLoupe(now) {
  const { nx, ny } = state.mouse;
  for (const px of [PANEL.lx, PANEL.rx]) {
    const cx = px + nx * PANEL.w, cy = PANEL.y + ny * PANEL.h, R = 92, zoom = 2.1;
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
    ctx.translate(cx, cy); ctx.scale(zoom, zoom); ctx.translate(-cx, -cy);
    // redraw this panel's contents magnified
    const lv = LEVELS[state.level];
    const scene = IMG[lv.scene];
    if (scene.complete && scene.naturalWidth) ctx.drawImage(scene, px, PANEL.y, PANEL.w, PANEL.h);
    for (const [obj, x, y, size] of lv.decoys) drawObject({ obj, x, y, size, show: true }, px);
    lv.diffs.forEach(d => drawObject(diffSpots(d)[px === PANEL.lx ? 0 : 1], px));
    ctx.restore();
    ctx.strokeStyle = '#c9a24d'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,240,200,.8)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(cx, cy, R - 5, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawComplete(now) {
  drawPlay(now);
  ctx.fillStyle = 'rgba(14,10,30,.68)';
  ctx.fillRect(0, 0, W, H);
  const x = 340, y = 168, w = 600, h = 452;
  ctx.fillStyle = '#2c2150'; rr(x, y, w, h, 20); ctx.fill();
  ctx.strokeStyle = '#c9a24d'; ctx.lineWidth = 2.5; rr(x, y, w, h, 20); ctx.stroke();
  drawMascot(x + 96, y + 210, 190, now);
  if (state.won) {
    text('Every change found!', x + w / 2 + 60, y + 62, 38, '#ffd75e', 'center', 'bold');
    starRow(x + w / 2 + 60, y + 128, state.lastStars, 34);
    text(`score ${state.score}  (time bonus +${state.lastBonus})`, x + w / 2 + 60, y + 196, 23, '#f3e9d2', 'center');
    text(`best streak ×${state.bestCombo} · ${state.mistakes} wrong clicks · ${state.hints} hints left`,
      x + w / 2 + 60, y + 232, 18, '#cdbb8f', 'center');
  } else {
    text('The lamplight died…', x + w / 2 + 60, y + 62, 38, '#ff8a8a', 'center', 'bold');
    text(`${remaining()} change${remaining() === 1 ? '' : 's'} still hide${remaining() === 1 ? 's' : ''} in the copy.`,
      x + w / 2 + 60, y + 130, 23, '#f3e9d2', 'center');
    text('Hold Space to blink-compare —', x + w / 2 + 60, y + 196, 19, '#cdbb8f', 'center', 'italic');
    text('the changed corners flicker.', x + w / 2 + 60, y + 224, 19, '#cdbb8f', 'center', 'italic');
  }
  const last = state.level >= LEVELS.length - 1;
  if (state.won && !last) button(x + 196, y + 300, 330, 58, 'Next scene →', () => startLevel(state.level + 1));
  if (state.won && last) button(x + 196, y + 300, 330, 58, 'The atelier is restored!', () => { state.screen = 'campaign'; });
  button(x + 196, y + 372, 158, 50, 'Replay', () => startLevel(state.level), { size: 19 });
  button(x + 368, y + 372, 158, 50, 'Scenes', () => { state.screen = 'menu'; }, { size: 19 });
}
function drawCampaign(now) {
  backdrop(now);
  drawMascot(640, 470, 330, now);
  text('THE ATELIER IS RESTORED', 640, 110, 50, '#ffd75e', 'center', 'bold');
  const totalStars = state.stars.reduce((a, b) => a + b, 0);
  text(`all six scenes true again · ${totalStars} of 18 stars · total score ${state.totalScore}`,
    640, 162, 22, '#e9dcba', 'center', 'italic');
  starRow(640, 540, Math.min(3, Math.round(totalStars / 6)), 36);
  button(490, 620, 300, 58, 'Back to scenes', () => { state.screen = 'menu'; });
}

// ---------- input ----------
function canvasPos(e) {
  const r = cv.getBoundingClientRect();
  return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
}
cv.addEventListener('mousemove', e => {
  const p = canvasPos(e);
  state.mouse.x = p.x; state.mouse.y = p.y;
  state.mouse.inPanel = panelAt(p.x, p.y);
  if (state.mouse.inPanel >= 0) Object.assign(state.mouse, toNorm(p.x, p.y, state.mouse.inPanel));
});
cv.addEventListener('mousedown', e => {
  audio();
  const p = canvasPos(e);
  for (const b of buttons) {
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) { b.action(); return; }
  }
  if (e.button === 2) { state.loupe = true; return; }
  clickPanel(p.x, p.y);
});
window.addEventListener('mouseup', () => { if (!keys.has('Shift')) state.loupe = false; });
cv.addEventListener('contextmenu', e => e.preventDefault());
const keys = new Set();
window.addEventListener('keydown', e => {
  if (e.code === 'Space') { state.blink = true; e.preventDefault(); }
  if (e.key === 'Shift') { keys.add('Shift'); state.loupe = true; }
  if (e.key === 'h' || e.key === 'H') useHint();
  if (e.key === 'Escape' && state.screen !== 'menu') state.screen = 'menu';
  if (e.key === 'Enter' && state.screen === 'complete' && state.won && state.level < LEVELS.length - 1) {
    startLevel(state.level + 1);
  }
});
window.addEventListener('keyup', e => {
  if (e.code === 'Space') state.blink = false;
  if (e.key === 'Shift') { keys.delete('Shift'); state.loupe = false; }
});

// ---------- screenshot scenes (?shot=…) ----------
const shot = new URLSearchParams(location.search).get('shot');
if (shot === 'menu') {
  state.stars = [3, 2, 0, 0, 0, 0]; state.unlocked = 3; state.totalScore = 4820;
} else if (shot === 'cover' || shot === 'harbor' || shot === 'complete') {
  const lv = shot === 'harbor' ? 0 : 1;
  startLevel(lv);
  state.score = 1750; state.combo = 4; state.bestCombo = 4;
  state.timeLeft = LEVELS[lv].time * 0.62;
  const preFound = shot === 'complete' ? [0, 1, 2, 3, 4, 5, 6, 7] : [0, 3, 5];
  for (const i of preFound) state.found.add(i);
  if (shot !== 'complete') {
    const d = LEVELS[lv].diffs[5];
    state.rings.push({ x: d[1], y: d[2], r: hitRadius(d) * PANEL.w, t0: performance.now() - 180 });
    burst(d[1], d[2]);
    state.floaters.push({ x: d[1], y: d[2], text: '+400', t0: performance.now() - 150 });
    say('Streak ×4! 5 to go.', 60000);
  } else {
    state.lastStars = 3; state.lastBonus = 465; state.won = true;
    state.screen = 'complete';
  }
}

// ---------- main loop ----------
let lastT = performance.now(), lastTickSec = -1;
function frame(now) {
  const dt = Math.min(0.1, (now - lastT) / 1000);
  lastT = now;
  buttons.length = 0;
  if (state.screen === 'play' && !shot) {
    state.timeLeft -= dt;
    const sec = Math.ceil(state.timeLeft);
    if (sec <= 10 && sec !== lastTickSec && sec > 0) { lastTickSec = sec; sfx.tick(); }
    if (state.timeLeft <= 0) { state.timeLeft = 0; finishLevel(false); }
  }
  state.rings = state.rings.filter(r => now - r.t0 < 800);
  state.particles = state.particles.filter(p => now - p.t0 < p.life);
  state.floaters = state.floaters.filter(f => now - f.t0 < 1200);
  if (loaded < ASSET_NAMES.length) {
    backdrop(now);
    text('hanging the paintings…', 640, 400, 30, '#cdbb8f', 'center', 'italic');
  } else if (state.screen === 'menu') drawMenu(now);
  else if (state.screen === 'play') drawPlay(now);
  else if (state.screen === 'complete') drawComplete(now);
  else if (state.screen === 'campaign') drawCampaign(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
