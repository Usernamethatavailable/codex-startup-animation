'use strict';

const stage = document.querySelector('#stage');
const canvas = document.querySelector('#frame');
const ctx = canvas.getContext('2d');
const skip = document.querySelector('#skip');
const identity = document.querySelector('#identity');
const signal = document.querySelector('#signal');
const progressBar = document.querySelector('#progress span');
const description = document.querySelector('#description');
const announcement = document.querySelector('#announcement');
const choices = [...document.querySelectorAll('[data-scene]')];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const width = canvas.width;
const height = canvas.height;
const centerX = width / 2;
const centerY = height / 2;
const turn = Math.PI * 2;

const variants = {
  survey: {
    name: 'A 深空测绘', duration: 12, draw: drawSurvey,
    phases: [[0, 'PASSIVE SCAN'], [2.5, 'FIELD MAPPING'], [8.4, 'NETWORK LOCK'], [10.4, 'ONLINE']],
    description: '星野先静止。扫描掠过后，星点被接成测绘网，冷光从核心传到画面之外。'
  },
  ring: {
    name: 'B 世界环', duration: 14, draw: drawRing,
    phases: [[0, 'DEEP FIELD'], [3.1, 'STRUCTURE ACQUIRED'], [8.8, 'RING SYNCHRONIZATION'], [11.6, 'ONLINE']],
    description: '镜头后撤，横跨星空的机械环显露出来。两道刻度反向转动，锁准的瞬间，光沿整座结构传开。'
  },
  fold: {
    name: 'C 折叠星图', duration: 15, draw: drawFold,
    phases: [[0, 'GALACTIC FIELD'], [4.1, 'FRAME PROJECTION'], [9.5, 'FIELD COMPRESSION'], [12.7, 'ONLINE']],
    description: '一座星系先在远处旋转，随后被多层几何平面框定，收束为中心的一个光点。'
  }
};

for (const [key, variant] of Object.entries(variants)) {
  variant.art = new Image();
  variant.art.src = key + '.png';
}

function clamp(value) {
  return Math.max(0, Math.min(1, value));
}

function step(time, from, to) {
  const p = clamp((time - from) / (to - from));
  return p * p * (3 - 2 * p);
}

function randomPoints(count, seed, makePoint) {
  let state = seed;
  function next() {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  }
  return Array.from({ length: count }, () => makePoint(next));
}

const stars = randomPoints(290, 17, next => ({
  x: next() * width, y: next() * height, size: .4 + next() ** 4 * 2,
  light: .2 + next() * .8, phase: next() * turn, depth: next()
}));

const nodes = randomPoints(58, 39, next => ({
  x: 52 + next() * 1176, y: 40 + next() * 640, light: .45 + next() * .55
})).sort((a, b) => a.x - b.x);

const links = nodes.flatMap((point, index) => nodes.slice(index + 1)
  .map(neighbor => ({ neighbor, distance: Math.hypot(point.x - neighbor.x, point.y - neighbor.y) }))
  .filter(link => link.distance < 195)
  .sort((a, b) => a.distance - b.distance)
  .slice(0, 2)
  .map(({ neighbor }) => [point, neighbor]));

const galaxy = randomPoints(720, 72, next => ({
  radius: 18 + next() ** 1.7 * 410,
  arm: Math.floor(next() * 3), scatter: (next() - .5) * 1.2,
  size: .5 + next() ** 4 * 2.3, light: .12 + next() * .82
}));

function drawStars(time, strength, spread = 0) {
  ctx.fillStyle = '#d5e8fa';
  for (const star of stars) {
    const shift = 1 + spread * star.depth;
    const x = centerX + (star.x - centerX) * shift;
    const y = centerY + (star.y - centerY) * shift;
    ctx.globalAlpha = strength * star.light * (.72 + .28 * Math.sin(time * 1.4 + star.phase));
    ctx.fillRect(x, y, star.size, star.size);
  }
  ctx.globalAlpha = 1;
}

function drawArt(image, opacity, scale = 1, angle = 0) {
  if (opacity <= 0) return;
  const cover = scale * Math.max(width / image.naturalWidth, height / image.naturalHeight);
  const w = image.naturalWidth * cover;
  const h = image.naturalHeight * cover;
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.translate(centerX, centerY);
  ctx.rotate(angle);
  ctx.drawImage(image, -w / 2, -h / 2, w, h);
  ctx.restore();
}

function ellipse(xRadius, yRadius, angle, from = 0, to = turn) {
  ctx.beginPath();
  ctx.ellipse(centerX, centerY, xRadius, yRadius, angle, from, to);
  ctx.stroke();
}

function drawSurvey(time, art) {
  const reveal = step(time, .65, 5.2);
  const scan = step(time, 2.3, 8.4);
  const lock = step(time, 8.3, 10.35);
  drawArt(art, reveal * (.78 + .14 * lock), 1.12 - .12 * step(time, 0, 10));
  drawStars(time, .22 + .22 * reveal, .08 * (1 - reveal));

  const boundary = -110 + scan * 1530;
  ctx.lineWidth = .8;
  for (const [a, b] of links) {
    const amount = clamp((boundary - b.x - .13 * (height - b.y)) / 115);
    ctx.strokeStyle = 'rgba(102,197,232,' + amount * (.44 - lock * .22) + ')';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  for (const point of nodes) {
    const distance = boundary - point.x - .13 * (height - point.y);
    const lit = clamp(distance / 38);
    const hit = Math.exp(-Math.abs(distance) / 20) * (1 - lock);
    ctx.fillStyle = 'rgba(191,242,255,' + clamp(point.light * lit * (.66 - lock * .29) + hit) + ')';
    const r = 1.25 + hit * 2.6;
    ctx.fillRect(point.x - r / 2, point.y - r / 2, r, r);
    if (hit > .18) {
      ctx.strokeStyle = 'rgba(151,224,248,' + hit * .5 + ')';
      ctx.strokeRect(point.x - 5, point.y - 5, 10, 10);
    }
  }
  if (scan > 0 && scan < 1) {
    const sweep = ctx.createLinearGradient(boundary - 106, 0, boundary + 8, 0);
    sweep.addColorStop(0, 'transparent');
    sweep.addColorStop(.87, 'rgba(96,202,255,.18)');
    sweep.addColorStop(1, 'transparent');
    ctx.save();
    ctx.translate(-.13 * height, 0);
    ctx.transform(1, 0, -.13, 1, .26 * height, 0);
    ctx.fillStyle = sweep;
    ctx.fillRect(boundary - 106, 0, 114, height);
    ctx.restore();
  }
  if (lock > 0 && lock < 1) {
    ctx.strokeStyle = 'rgba(152,231,255,' + .69 * (1 - lock) + ')';
    ctx.lineWidth = 1.2;
    ellipse(10 + lock * 750, 6 + lock * 450, -.15);
    ctx.strokeStyle = 'rgba(94,180,217,' + .29 * (1 - lock) + ')';
    ellipse(6 + lock * 680, 3 + lock * 370, -.15);
  }
}

function drawRing(time, art) {
  const uncover = step(time, 1.1, 5.4);
  const retreat = step(time, 2.2, 9.7);
  const scale = 1.52 - .52 * retreat;
  const angle = -.098 * (1 - retreat);
  const synchronization = step(time, 4.6, 10.05);
  const engage = step(time, 9.95, 11.65);
  drawStars(time, .64 * (1 - uncover), .14 * retreat);
  drawArt(art, uncover, scale, angle);

  const rim = scale * 247;
  const outer = scale * 300;
  const glow = uncover * (.32 + .61 * synchronization);
  ctx.save();
  ctx.shadowColor = '#7ec9fc';
  ctx.shadowBlur = 8;
  for (let index = 0; index < 12; index++) {
    const anchor = index * turn / 12;
    const innerAngle = anchor + 1.8 * (1 - synchronization);
    const outerAngle = anchor - 1.1 * (1 - synchronization);
    const strong = index % 3 === 0;
    ctx.lineWidth = strong ? 2.3 : 1.2;
    ctx.strokeStyle = 'rgba(167,226,255,' + glow * (strong ? .85 : .42) + ')';
    ellipse(rim, rim, angle, innerAngle, innerAngle + (strong ? .082 : .022));
    ctx.strokeStyle = 'rgba(177,210,231,' + glow * .54 + ')';
    ellipse(outer, outer, angle, outerAngle, outerAngle + .052);
  }
  if (engage > 0 && engage < 1) {
    ctx.strokeStyle = 'rgba(179,234,255,' + .76 * (1 - engage) + ')';
    ctx.lineWidth = 2;
    ellipse(rim + engage * 180, rim + engage * 180, 0);
  }
  ctx.restore();
}

function drawGalaxy(time, opacity, compression) {
  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.rotate(-.24 + time * .11);
  ctx.fillStyle = '#dce9ff';
  for (const point of galaxy) {
    const angle = point.arm * turn / 3 + point.radius / 137 + point.scatter;
    const radius = point.radius * (1 - .99 * compression);
    ctx.globalAlpha = opacity * point.light;
    ctx.fillRect(Math.cos(angle) * radius, Math.sin(angle) * radius * .54, point.size, point.size);
  }
  ctx.restore();
}

function drawPlane(size, depth, yaw, pitch, opacity) {
  function project(x, y) {
    const rx = x * Math.cos(yaw);
    const rz = depth + x * Math.sin(yaw);
    const ry = y * Math.cos(pitch) - rz * Math.sin(pitch);
    const z = y * Math.sin(pitch) + rz * Math.cos(pitch);
    const perspective = 1200 / (1200 + z);
    return [centerX + rx * perspective, centerY + ry * perspective];
  }
  function line(x1, y1, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(...project(x1, y1));
    ctx.lineTo(...project(x2, y2));
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(166,196,230,' + opacity * .65 + ')';
  ctx.lineWidth = 1;
  line(-size, -size, size, -size);
  line(size, -size, size, size);
  line(size, size, -size, size);
  line(-size, size, -size, -size);
  ctx.strokeStyle = 'rgba(162,198,229,' + opacity * .22 + ')';
  ctx.lineWidth = .7;
  for (let lineIndex = -5; lineIndex <= 5; lineIndex++) {
    const pos = lineIndex * size / 6;
    line(pos, -size, pos, size);
    line(-size, pos, size, pos);
  }
}

function drawFold(time, art) {
  const glow = step(time, .3, 2.7);
  const reveal = step(time, 3.9, 7.7);
  const collapse = step(time, 9.25, 12.75);
  drawStars(time, .55 - .24 * reveal + .14 * collapse);
  drawArt(art, reveal * (1 - collapse) * .91, (1.085 - .085 * reveal) * (1 - .88 * collapse));
  drawGalaxy(time, glow * (1 - .57 * reveal) * (1 - collapse), collapse);

  for (let index = 0; index < 4; index++) {
    const opening = step(time, 3.1 + index * .58, 6.1 + index * .59);
    const depth = (index - 1.5) * (125 + opening * 22) * (1 - collapse);
    const size = (176 + index * 46) * opening * (1 - .96 * collapse);
    const pitch = .25 + opening * (.49 + index * .043) + collapse * .32;
    const yaw = -.84 + opening * (.51 + index * .15);
    if (size > 0) drawPlane(size, depth, yaw, pitch, opening * (1 - collapse) * (.62 - .24 * reveal));
  }

  const collapseGlow = Math.sin(collapse * Math.PI);
  if (collapseGlow > .025) {
    const radius = 24 + 72 * (1 - collapse);
    const light = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius);
    light.addColorStop(0, 'rgba(224,241,255,' + collapseGlow * .7 + ')');
    light.addColorStop(1, 'rgba(142,159,240,0)');
    ctx.fillStyle = light;
    ctx.fillRect(centerX - radius, centerY - radius, radius * 2, radius * 2);
  }
}

const articleShade = ctx.createRadialGradient(centerX, centerY, 170, centerX, centerY, 744);
articleShade.addColorStop(0, 'rgba(0,2,5,0)');
articleShade.addColorStop(1, 'rgba(0,2,5,.61)');
const markShade = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, 110);
markShade.addColorStop(0, 'rgba(0,3,9,.93)');
markShade.addColorStop(.43, 'rgba(0,3,9,.79)');
markShade.addColorStop(1, 'rgba(0,3,9,0)');

function render(variant, time) {
  ctx.fillStyle = '#02050b';
  ctx.fillRect(0, 0, width, height);
  variant.draw(time, variant.art);
  ctx.fillStyle = articleShade;
  ctx.fillRect(0, 0, width, height);
  const mark = step(time, variant.duration - 2.3, variant.duration - 1.25);
  ctx.globalAlpha = mark;
  ctx.fillStyle = markShade;
  ctx.fillRect(centerX - 110, centerY - 110, 220, 220);
  ctx.globalAlpha = 1;
  identity.style.opacity = mark;
  const phase = variant.phases.findLast(([second]) => time >= second)[1];
  if (signal.textContent !== phase) signal.textContent = phase;
  progressBar.style.transform = 'scaleX(' + time / variant.duration + ')';
}

let active = 'survey';
let frameRequest = 0;
let playVersion = 0;

function finish(variant, skipped) {
  cancelAnimationFrame(frameRequest);
  render(variant, variant.duration);
  skip.disabled = true;
  stage.dataset.state = skipped ? 'skipped' : 'complete';
  announcement.textContent = variant.name + (skipped ? ' 已跳过' : ' 播放结束');
  if (skipped) document.querySelector('#replay').focus({ preventScroll: true });
}

async function play(key) {
  const version = ++playVersion;
  active = key;
  const variant = variants[key];
  cancelAnimationFrame(frameRequest);
  skip.disabled = true;
  stage.dataset.state = 'loading';
  stage.setAttribute('aria-label', variant.name + '启动动画');
  description.textContent = variant.description;
  announcement.textContent = '';
  for (const button of choices) {
    button.setAttribute('aria-pressed', String(button.dataset.scene === key));
  }

  try {
    await variant.art.decode();
  } catch {
    if (version === playVersion) {
      stage.dataset.state = 'error';
      description.textContent = '素材加载失败，请点击重播。';
    }
    return;
  }
  if (version !== playVersion) return;
  if (reducedMotion.matches) {
    finish(variant, false);
    return;
  }
  stage.dataset.state = 'playing';
  skip.disabled = false;
  const start = performance.now();
  function animate(now) {
    const elapsed = Math.max(0, (now - start) / 1000);
    if (elapsed >= variant.duration) {
      finish(variant, false);
      return;
    }
    render(variant, elapsed);
    frameRequest = requestAnimationFrame(animate);
  }
  render(variant, 0);
  frameRequest = requestAnimationFrame(animate);
}

for (const button of choices) {
  button.addEventListener('click', () => play(button.dataset.scene));
}
skip.addEventListener('click', () => finish(variants[active], true));
document.querySelector('#replay').addEventListener('click', () => play(active));
play(active);
