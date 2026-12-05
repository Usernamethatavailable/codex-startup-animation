'use strict';

const stage = document.querySelector('#stage');
const canvas = document.querySelector('#frame');
const ctx = canvas.getContext('2d');
const workspace = document.querySelector('#workspace');
const startButton = document.querySelector('#start');
const skipButton = document.querySelector('#skip');
const muteButton = document.querySelector('#audio-toggle');
const replayButton = document.querySelector('#replay');
const progress = document.querySelector('#progress span');
const signal = document.querySelector('#signal');
const description = document.querySelector('#description');
const announcement = document.querySelector('#announcement');
const choices = [...document.querySelectorAll('[data-scene]')];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const { width, height } = canvas;
const cx = width / 2;
const cy = height / 2;
const tau = Math.PI * 2;

function spoken(at, voice, text) {
  return { at, voice, text };
}

const scenes = {
  transit: {
    name: 'A 穿环测绘', duration: 14, scanStart: 4.22, scanEnd: 9.35, trace: 8.3, lock: 11.3,
    direction: 'linear', color: '143, 215, 244',
    cues: [spoken(.4, 'gate', '环门已锁定'), spoken(4.22, 'survey', '深空测绘启动'), spoken(8.3, 'trace', '正在构建标识'), spoken(11.3, 'codex', 'Codex')],
    description: '正面穿过巨环。星点逐段接网，冷白描线在测绘网里画出 Logo 和 CODEX。'
  },
  lens: {
    name: 'B 引力折光', duration: 13, scanStart: 3.65, scanEnd: 8.6, trace: 7.4, lock: 10.35,
    direction: 'out', color: '170, 196, 246',
    cues: [spoken(.47, 'lens', '引力透镜就绪'), spoken(3.84, 'align', '正在校准星图'), spoken(7.4, 'trace', '正在构建标识'), spoken(10.35, 'codex', 'Codex')],
    description: '两道引力弧把星光折向中央。测绘从透镜核心向外扩散，标志在焦点处显影。'
  },
  echo: {
    name: 'C 星桥回声', duration: 15, scanStart: 5.05, scanEnd: 10.55, trace: 9.2, lock: 12.35,
    direction: 'in', color: '134, 226, 224',
    cues: [spoken(.55, 'beacon', '星桥信标响应'), spoken(5.16, 'sync', '正在同步坐标'), spoken(9.2, 'trace', '正在构建标识'), spoken(12.35, 'codex', 'Codex')],
    description: '远处接连出现信标。回声从星野边缘向内接通，几层坐标网同时在核心锁定。'
  }
};

const images = Object.fromEntries(['ring', 'fold', 'survey'].map(name => {
  const image = new Image();
  image.src = '../v2/' + name + '.png';
  return [name, image];
}));
const artworkReady = Promise.all(Object.values(images).map(image => image.decode())).then(() => true, () => false);

function clamp(x) {
  return Math.max(0, Math.min(1, x));
}

function ease(x) {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
}

function between(time, from, to) {
  return ease((time - from) / (to - from));
}

function rgba(color, opacity) {
  return 'rgba(' + color + ',' + clamp(opacity) + ')';
}

function points(count, seed, create) {
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  return Array.from({ length: count }, () => create(random));
}

const stars = points(260, 217, rand => ({
  x: (rand() - .5) * width, y: (rand() - .5) * height,
  depth: .12 + rand(), light: .28 + rand() * .67, size: .55 + rand() ** 3 * 1.8
}));
const nodes = points(76, 425, rand => ({
  x: 28 + rand() * (width - 56), y: 26 + rand() * (height - 52), light: .39 + rand() * .6
}));
const links = nodes.flatMap((source, index) => nodes.slice(index + 1)
  .map(target => ({ target, distance: Math.hypot(source.x - target.x, source.y - target.y) }))
  .filter(link => link.distance < 208)
  .sort((a, b) => a.distance - b.distance)
  .slice(0, 2)
  .map(({ target }) => [source, target]));

function image(name, opacity, scale = 1, angle = 0, x = 0, y = 0) {
  if (opacity <= 0) return;
  const art = images[name];
  const cover = scale * Math.max(width / art.naturalWidth, height / art.naturalHeight);
  const w = art.naturalWidth * cover;
  const h = art.naturalHeight * cover;
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.translate(cx + x, cy + y);
  ctx.rotate(angle);
  ctx.drawImage(art, -w / 2, -h / 2, w, h);
  ctx.restore();
}

function oval(x, y, rx, ry, angle = 0, start = 0, end = tau) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, start, end);
  ctx.stroke();
}

function stroke(x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function starfield(opacity, travel, velocity, color) {
  for (const star of stars) {
    const shift = 1 + travel * star.depth;
    const x = cx + star.x * shift;
    const y = cy + star.y * shift;
    const tail = velocity * star.depth * .12;
    const alpha = opacity * star.light;
    ctx.fillStyle = rgba(color, alpha);
    ctx.fillRect(x, y, star.size, star.size);
    if (tail > .003 && star.light > .5) {
      ctx.strokeStyle = rgba(color, alpha * .48);
      ctx.lineWidth = .85;
      stroke(x, y, x - star.x * tail, y - star.y * tail);
    }
  }
}

function sky(time, scene, level = 1) {
  const open = between(time, scene.scanStart - 1, scene.scanStart + 1);
  const drift = reducedMotion.matches ? 0 : between(time, .8, scene.trace) * .075;
  image('fold', level * (.53 + .19 * open), 1.08 + drift);
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  image('survey', level * .23 * open, 1.02);
  ctx.restore();
  starfield(level * (.22 + .12 * open), drift, 0, scene.color);
}

function gate(time, scene) {
  const advance = between(time, .35, 4.22);
  const travel = reducedMotion.matches ? 0 : advance;
  const ringScale = 1.015 * Math.exp(1.84 * travel);
  const aperture = 238 * ringScale;
  const metal = 1 - between(time, 3.28, 4.43);
  sky(time, scene);
  if (metal > 0) {
    image('ring', metal, ringScale);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, aperture, 0, tau);
    ctx.clip();
    ctx.fillStyle = '#020611';
    ctx.fillRect(0, 0, width, height);
    sky(time, scene, .47 + .53 * advance);
    starfield(.64 * metal, travel * .61, Math.sin(advance * Math.PI) * travel, scene.color);
    ctx.restore();
    ctx.lineWidth = 1.7;
    ctx.strokeStyle = rgba(scene.color, (.19 + .32 * advance) * metal);
    oval(cx, cy, aperture, aperture);
  }
}

function lens(time, scene) {
  sky(time, scene, .85);
  const opening = between(time, .65, 3.7);
  const fade = 1 - between(time, 6, scene.trace + .7);
  const openingRing = .33 * (1 - opening);
  image('ring', openingRing, 1.33, -.15);
  for (let index = 0; index < 7; index++) {
    const radius = 118 + index * 65 + opening * 54;
    const rotation = -.51 + opening * .24 + index * .058;
    const opacity = fade * (.27 + .53 * opening) / (1 + index * .16);
    ctx.lineWidth = 1.2 + (index % 2) * .9;
    ctx.strokeStyle = rgba(scene.color, opacity);
    oval(cx, cy, radius, radius * .31, rotation, .3, 2.7);
    oval(cx, cy, radius, radius * .31, rotation, 3.46, 5.84);
  }
  const focus = between(time, 2.4, 4) * (1 - between(time, 4.3, 5.6));
  ctx.lineWidth = 1;
  ctx.strokeStyle = rgba('215, 235, 255', focus * .49);
  stroke(cx - focus * 500, cy, cx + focus * 500, cy);
}

function echo(time, scene) {
  const unfold = between(time, 1, 6);
  sky(time, scene, .42 + .58 * unfold);
  const beacons = [
    [228, 216, 1.3], [968, 474, 2.52], [1079, 185, 3.8], [365, 504, 5.11]
  ];
  for (const [x, y, first] of beacons) {
    const glow = between(time, first, first + .28) * (1 - between(time, 8, 10));
    const wave = between(time, first, first + 2.2);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = rgba(scene.color, glow * (.68 - .47 * wave));
    oval(x, y, 8 + wave * 210, 5 + wave * 92, -.37);
    ctx.fillStyle = rgba('210, 252, 247', glow * .9);
    ctx.fillRect(x - 2, y - 2, 4, 4);
    const connect = between(time, first + .7, first + 3.25);
    ctx.strokeStyle = rgba(scene.color, glow * .39);
    stroke(x, y, x + (cx - x) * connect, y + (cy - y) * connect);
  }
}

function scanPosition(node, direction) {
  if (direction === 'linear') return node.x + (cy - node.y) * .28;
  const radius = Math.hypot(node.x - cx, (node.y - cy) * 1.12);
  return direction === 'out' ? radius : 790 - radius;
}

function survey(time, scene) {
  if (time < scene.scanStart) return;
  const { direction, color, scanStart, scanEnd, trace, lock } = scene;
  const travel = clamp((time - scanStart) / (scanEnd - scanStart));
  const boundary = direction === 'linear' ? -110 + travel * 1510 : -80 + travel * 960;
  const quiet = between(time, trace + .2, lock);
  const netOpacity = .77 - .46 * quiet;
  ctx.lineWidth = .9;
  for (const [a, b] of links) {
    const depth = Math.min(boundary - scanPosition(a, direction), boundary - scanPosition(b, direction));
    ctx.strokeStyle = rgba(color, netOpacity * .58 * clamp(depth / 140));
    stroke(a.x, a.y, b.x, b.y);
  }
  for (const point of nodes) {
    const delta = boundary - scanPosition(point, direction);
    const light = Math.exp(-Math.abs(delta) / 25) * (1 - quiet);
    const alpha = clamp(delta / 88) * netOpacity * point.light;
    ctx.fillStyle = rgba(color, alpha + light * .91);
    const size = 1.6 + light * 4;
    ctx.fillRect(point.x - size / 2, point.y - size / 2, size, size);
    if (light > .29) {
      ctx.strokeStyle = rgba(color, light * .4);
      ctx.strokeRect(point.x - 7, point.y - 7, 14, 14);
    }
  }

  if (travel < 1) {
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = rgba(color, .61 * (1 - quiet));
    if (direction === 'linear') {
      stroke(boundary - cy * .28, 0, boundary + cy * .28, height);
      ctx.strokeStyle = rgba(color, .22 * (1 - quiet));
      stroke(boundary - 17 - cy * .28, 0, boundary - 17 + cy * .28, height);
    } else {
      const radius = Math.max(1, direction === 'out' ? boundary : 790 - boundary);
      oval(cx, cy, radius, radius / 1.12);
    }
  }
}

const letterPaths = [
  ['M24 3H8L3 8V24L8 29H24', 65],
  ['M7 3H21L26 8V24L21 29H7L2 24V8Z', 89],
  ['M3 3H16L25 10V22L16 29H3Z', 88],
  ['M24 3H3V29H24 M3 16H20', 88],
  ['M2 3L25 29 M25 3L2 29', 72]
].map(([path, length]) => [new Path2D(path), length]);

const shade = ctx.createRadialGradient(cx, cy, 165, cx, cy, 735);
shade.addColorStop(0, 'rgba(1,4,11,0)');
shade.addColorStop(1, 'rgba(0,3,9,.69)');

function traceIdentity(time, scene) {
  if (time < scene.trace) return;
  const t = time - scene.trace;
  const draw = between(t, 0, 2.5);
  const finish = between(time, scene.lock - .57, scene.lock + .28);
  const separation = between(time, scene.duration - 1.92, scene.duration - .2);
  const peak = (1 - separation) * between(t, 0, .55);
  const markX = cx + separation * 112;
  const markY = cy - 40 - separation * 27;
  const halo = ctx.createRadialGradient(markX, markY, 21, markX, markY, 239);
  halo.addColorStop(0, rgba('6, 14, 28', .89 * peak));
  halo.addColorStop(.55, rgba('5, 13, 25', .68 * peak));
  halo.addColorStop(1, rgba('2, 8, 17', 0));
  ctx.fillStyle = halo;
  ctx.fillRect(markX - 239, markY - 239, 478, 478);
  ctx.save();
  ctx.globalAlpha = peak;
  ctx.translate(markX, markY);
  const shrink = 1 - .52 * separation;
  ctx.scale(shrink, shrink);

  ctx.lineWidth = .9;
  ctx.strokeStyle = rgba(scene.color, .45 * (1 - finish));
  oval(0, 0, 121, 121, -.22, .08, 1.52);
  oval(0, 0, 121, 121, -.22, 3.15, 4.6);
  stroke(-142, 0, -118, 0);
  stroke(118, 0, 142, 0);
  const scale = .607;
  const maskX = -150 * scale;
  ctx.save();
  ctx.translate(maskX, maskX);
  ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.rect(-3, -3, 6 + draw * 300, 306);
  ctx.clip();
  ctx.strokeStyle = rgba('232, 249, 255', .94);
  ctx.lineWidth = 2.75;
  ctx.shadowColor = rgba(scene.color, .91);
  ctx.shadowBlur = 11;
  ctx.stroke(markOutline);
  const metal = ctx.createLinearGradient(5, 24, 278, 310);
  metal.addColorStop(0, rgba('255, 255, 255', finish));
  metal.addColorStop(.53, rgba('213, 241, 252', finish));
  metal.addColorStop(1, rgba(scene.color, finish));
  ctx.shadowBlur = 20 * finish;
  ctx.fillStyle = metal;
  ctx.fill(markOutline);
  ctx.restore();
  if (draw > 0 && draw < 1) {
    const edge = maskX + draw * 300 * scale;
    ctx.lineWidth = 1;
    ctx.strokeStyle = rgba('232, 250, 255', .83);
    stroke(edge, -101, edge, 102);
  }

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#edf8ff';
  ctx.shadowColor = rgba(scene.color, .91);
  ctx.shadowBlur = 6 + 11 * finish;
  ctx.lineWidth = 2.05 + 1.5 * finish;
  for (const [[path, length], index] of letterPaths.map((letter, index) => [letter, index])) {
    const letter = between(t, .62 + index * .3, 1.62 + index * .3);
    if (letter <= 0) continue;
    ctx.save();
    ctx.translate(-111 + index * 49, 111);
    if (letter < 1) ctx.setLineDash([length * letter, length]);
    ctx.stroke(path);
    ctx.restore();
  }
  ctx.restore();
}

const openers = { transit: gate, lens, echo };
const cueDurations = { gate: 2.21, survey: 2.47, trace: 2.41, lens: 2.37, align: 2.39, beacon: 2.59, sync: 2.34, codex: 1.78 };

function render(key, time, playing = true) {
  const scene = scenes[key];
  const handoff = between(time, scene.duration - 1.68, scene.duration - .16);
  if (handoff < 1) {
    ctx.fillStyle = '#02050b';
    ctx.fillRect(0, 0, width, height);
    openers[key](time, scene);
    survey(time, scene);
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, width, height);
    traceIdentity(time, scene);
  }
  workspace.style.opacity = handoff;
  progress.style.transform = 'scaleX(' + time / scene.duration + ')';
  const cue = playing && scene.cues.find(item => time >= item.at && time < item.at + cueDurations[item.voice]);
  const caption = cue ? cue.text : '';
  if (signal.textContent !== caption) signal.textContent = caption;
  signal.style.opacity = handoff > .75 ? 0 : 1;
}

let active = 'transit';
let request = 0;
let version = 0;
let muted = false;

function finish(skipped) {
  cancelAnimationFrame(request);
  soundtrack.stop();
  render(active, scenes[active].duration, false);
  workspace.inert = false;
  workspace.setAttribute('aria-hidden', 'false');
  skipButton.hidden = true;
  stage.dataset.state = skipped ? 'skipped' : 'complete';
  announcement.textContent = skipped ? '已跳过，进入新对话预览' : '播放结束，进入新对话预览';
  if (skipped) document.querySelector('#composer').focus({ preventScroll: true });
}

async function play(key) {
  const playVersion = ++version;
  const audioReady = soundtrack.prepare();
  soundtrack.stop();
  cancelAnimationFrame(request);
  active = key;
  const scene = scenes[key];
  stage.dataset.state = 'loading';
  stage.setAttribute('aria-label', scene.name + '启动动画');
  workspace.inert = true;
  workspace.setAttribute('aria-hidden', 'true');
  startButton.hidden = true;
  skipButton.hidden = true;
  announcement.textContent = '';
  description.textContent = scene.description;
  for (const button of choices) button.setAttribute('aria-pressed', String(button.dataset.scene === key));

  const [ready, audio] = await Promise.all([artworkReady, audioReady]);
  if (playVersion !== version) return;
  if (!ready) {
    stage.dataset.state = 'error';
    description.textContent = '画面加载失败，请重播。';
    return;
  }
  if (!audio) announcement.textContent = '声音加载失败，继续播放画面';
  const delay = audio ? await soundtrack.play(key, scene.duration, scene.trace, scene.lock, scene.cues) : 0;
  if (playVersion !== version) return;
  stage.dataset.state = 'playing';
  skipButton.hidden = false;
  render(key, 0);
  const start = performance.now() + delay;
  function frame(now) {
    const time = Math.max(0, (now - start) / 1000);
    if (time >= scene.duration) {
      finish(false);
    } else {
      render(key, time);
      request = requestAnimationFrame(frame);
    }
  }
  request = requestAnimationFrame(frame);
}

startButton.addEventListener('click', () => play(active));
replayButton.addEventListener('click', () => play(active));
skipButton.addEventListener('click', () => finish(true));
muteButton.addEventListener('click', () => {
  muted = !muted;
  soundtrack.setMuted(muted);
  muteButton.textContent = muted ? '开启声音' : '静音';
  startButton.textContent = muted ? '播放' : '带声音播放';
});
for (const button of choices) button.addEventListener('click', () => play(button.dataset.scene));
description.textContent = scenes[active].description;
artworkReady.then(ready => {
  if (ready && stage.dataset.state === 'idle') render(active, 0, false);
});
