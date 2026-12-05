'use strict';

const stage = document.querySelector('#stage');
const canvas = document.querySelector('#frame');
const ctx = canvas.getContext('2d');
const workspace = document.querySelector('#workspace');
const splash = document.querySelector('#splash');
const composer = document.querySelector('#composer');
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
    direction: 'linear', color: '143, 215, 244', sound: 'transit',
    cues: [spoken(.4, 'gate', 'Gate locked.'), spoken(4.22, 'survey', 'Deep field survey.'), spoken(8.3, 'trace', 'Constructing signature.'), spoken(11.3, 'codex', 'Codex')],
    description: '第一视角前穿巨环。只有零散星点和淡星云，扫描经过才连线。冷白标志退场后，新对话直接接上。'
  },
  array: {
    name: 'B 阵列锁定', duration: 13, scanStart: 3.4, scanEnd: 8.6, trace: 7.45, lock: 10.35,
    direction: 'out', color: '170, 196, 246', sound: 'lens',
    cues: [spoken(.47, 'array', 'Array online.'), spoken(3.84, 'sync', 'Synchronizing.'), spoken(7.45, 'align', 'Alignment confirmed.'), spoken(10.35, 'codex', 'Codex')],
    description: '几层轨道先独立校准，再同时锁准。一次短脉冲点亮整张星图，随后进入新对话。'
  },
  channel: {
    name: 'C 星门开窗', duration: 15, scanStart: 5.05, scanEnd: 10.55, trace: 9.2, lock: 12.35,
    direction: 'in', color: '134, 226, 224', sound: 'echo', aperture: true,
    cues: [spoken(.55, 'signal', 'Signal acquired.'), spoken(5.16, 'channel', 'Opening channel.'), spoken(9.2, 'ready', 'Interface ready.'), spoken(12.35, 'codex', 'Codex')],
    description: '远处的星门逐层接通。收尾时星野从输入框所在的位置向外打开，露出已铺好的新对话。'
  }
};

const ring = new Image();
ring.src = '../v2/ring.png';
const artworkReady = ring.decode().then(() => true, () => false);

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

const stars = points(420, 217, rand => ({
  x: (rand() - .5) * width, y: (rand() - .5) * height,
  depth: .12 + rand(), light: .23 + rand() * .74, size: .46 + rand() ** 3 * 1.65
}));
const clusters = points(320, 72, rand => ({
  radius: 38 + rand() ** .66 * 640,
  arm: Math.floor(rand() * 3),
  scatter: (rand() - .5) * 1.2,
  size: .45 + rand() ** 4 * 1.6,
  light: .15 + rand() * .78
}));
const nodes = points(76, 425, rand => ({
  x: 28 + rand() * (width - 56), y: 26 + rand() * (height - 52), light: .39 + rand() * .6
}));

const workspaceSky = document.querySelector('#workspace-sky').getContext('2d');
for (const star of stars) {
  const shift = 1 + .11 * star.depth;
  workspaceSky.fillStyle = rgba('177, 204, 235', star.light * .18);
  workspaceSky.fillRect(cx + star.x * shift, cy + star.y * shift, star.size, star.size);
}
const links = nodes.flatMap((source, index) => nodes.slice(index + 1)
  .map(target => ({ target, distance: Math.hypot(source.x - target.x, source.y - target.y) }))
  .filter(link => link.distance < 208)
  .sort((a, b) => a.distance - b.distance)
  .slice(0, 2)
  .map(({ target }) => [source, target]));

function image(art, opacity, scale = 1) {
  if (opacity <= 0) return;
  const cover = scale * Math.max(width / art.naturalWidth, height / art.naturalHeight);
  const w = art.naturalWidth * cover;
  const h = art.naturalHeight * cover;
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.drawImage(art, cx - w / 2, cy - h / 2, w, h);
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

function starfield(opacity, travel, velocity, color, time) {
  for (const star of stars) {
    const shift = 1 + travel * star.depth;
    const x = cx + star.x * shift;
    const y = cy + star.y * shift;
    const tail = velocity * star.depth * .12;
    const twinkle = .83 + .17 * Math.sin(time * 1.3 + star.depth * 34);
    const alpha = opacity * star.light * twinkle;
    ctx.fillStyle = rgba(color, alpha);
    ctx.fillRect(x, y, star.size, star.size);
    if (tail > .003 && star.light > .5) {
      ctx.strokeStyle = rgba(color, alpha * .48);
      ctx.lineWidth = .85;
      stroke(x, y, x - star.x * tail, y - star.y * tail);
    }
  }
}

function sky(time, scene, level = 1, tilt = -.34) {
  const drift = reducedMotion.matches ? 0 : between(time, .8, scene.trace) * .11;
  const lit = .76 + .24 * between(time, scene.scanStart - 1, scene.scanStart + 1);
  starfield(level * .69 * lit, drift, 0, '206, 227, 247', time);
  ctx.save();
  ctx.translate(cx + drift * 22, cy + 30);
  ctx.rotate(tilt + drift * .3);
  ctx.scale(1, .39);
  const haze = ctx.createRadialGradient(0, 0, 10, 0, 0, 595);
  haze.addColorStop(0, rgba(scene.color, .1 * level));
  haze.addColorStop(.38, rgba('83, 120, 163', .11 * level));
  haze.addColorStop(1, rgba('50, 82, 131', 0));
  ctx.fillStyle = haze;
  ctx.fillRect(-595, -595, 1190, 1190);
  ctx.restore();
  ctx.save();
  ctx.translate(cx + drift * 22, cy + 30);
  ctx.rotate(tilt + drift * .3);
  for (const star of clusters) {
    const angle = star.arm * tau / 3 + star.radius / 143 + star.scatter;
    const radius = star.radius * (1 + drift);
    ctx.fillStyle = rgba('191, 218, 247', .63 * star.light * level * lit);
    ctx.fillRect(Math.cos(angle) * radius, Math.sin(angle) * radius * .42, star.size, star.size);
  }
  ctx.restore();
}

function gate(time, scene) {
  const advance = between(time, .35, 4.22);
  const travel = reducedMotion.matches ? 0 : advance;
  const ringScale = 1.015 * Math.exp(1.84 * travel);
  const aperture = 238 * ringScale;
  const metal = 1 - between(time, 3.28, 4.43);
  sky(time, scene);
  if (metal > 0) {
    image(ring, metal, ringScale);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, aperture, 0, tau);
    ctx.clip();
    ctx.fillStyle = '#020611';
    ctx.fillRect(0, 0, width, height);
    sky(time, scene, .47 + .53 * advance);
    starfield(.64 * metal, travel * .61, Math.sin(advance * Math.PI) * travel, scene.color, time);
    ctx.restore();
    ctx.lineWidth = 1.7;
    ctx.strokeStyle = rgba(scene.color, (.19 + .32 * advance) * metal);
    oval(cx, cy, aperture, aperture);
  }
}

function array(time, scene) {
  sky(time, scene, .85, .25);
  const reveal = between(time, .2, 3.25);
  const snap = between(time, 7.3, 8.1);
  const leave = 1 - between(time, 8.9, scene.lock + .58);
  for (let layer = 0; layer < 5; layer++) {
    const radius = (95 + 67 * layer) * (.75 + .25 * reveal);
    const earlyTilt = (layer - 2) * .26 + .08 * Math.sin(time * .9 + layer);
    const angle = earlyTilt * (1 - snap) + .14 * snap;
    const depth = .52 + .1 * (layer % 3) * (1 - snap);
    const turn = layer * .64 + time * (layer % 2 ? -.36 : .32) * (1 - snap);
    for (let arc = 0; arc < 6; arc++) {
      const from = turn + arc * tau / 6;
      ctx.lineWidth = arc % 3 ? 1.1 : 2.2;
      ctx.strokeStyle = rgba(scene.color, reveal * leave * (arc % 3 ? .35 : .7));
      oval(cx, cy, radius, radius * depth, angle, from, from + .34);
    }
  }
  const pulse = between(time, 8.08, 9.15);
  if (pulse > 0 && pulse < 1) {
    const radius = 210 + pulse * 540;
    ctx.strokeStyle = rgba('206, 227, 255', .74 * (1 - pulse));
    ctx.lineWidth = 2.2;
    oval(cx, cy, radius, radius * .54, .14);
  }
}

function channel(time, scene) {
  const unfold = between(time, 1, 6);
  sky(time, scene, .53 + .47 * unfold, -.47);
  const dim = 1 - between(time, 7.2, 10);
  for (let layer = 0; layer < 5; layer++) {
    const depth = between(time, .3 + layer * .33, 3.6 + layer * .52);
    const radius = 38 + depth ** 1.7 * (95 + layer * 61);
    ctx.lineWidth = layer === 4 ? 1.7 : 1;
    ctx.strokeStyle = rgba(scene.color, .43 * depth * dim);
    oval(cx + layer * 12, cy + layer * 8, radius, radius * .63, -.4, -.36, 2.22);
    oval(cx + layer * 12, cy + layer * 8, radius, radius * .63, -.4, 2.88, 5.4);
  }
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
      oval(point.x, point.y, 7, 7);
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
  const separation = between(time, scene.duration - 2.03, scene.duration - 1.28);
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
  if (draw < 1) {
    ctx.beginPath();
    ctx.rect(-44, -44, 44 + draw * 300, 388);
    ctx.clip();
  }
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
  for (const [index, [path, length]] of letterPaths.entries()) {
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

const openers = { transit: gate, array, channel };

function revealWorkspace(scene, handoff) {
  if (!scene.aperture || !handoff || handoff === 1 || reducedMotion.matches) {
    splash.style.maskImage = '';
    splash.style.opacity = 1 - handoff;
    return;
  }
  const viewport = stage.getBoundingClientRect();
  const input = composer.getBoundingClientRect();
  const x = input.left + input.width / 2 - viewport.left;
  const y = input.top + input.height / 2 - viewport.top;
  const farEdge = Math.hypot(Math.max(x, viewport.width - x), Math.max(y, viewport.height - y));
  const radius = handoff * (farEdge + 24);
  splash.style.opacity = 1;
  splash.style.maskImage = 'radial-gradient(circle at ' + x + 'px ' + y + 'px, transparent ' +
    Math.max(0, radius - 24) + 'px, black ' + radius + 'px)';
}

function render(key, time, playing = true) {
  const scene = scenes[key];
  const handoff = between(time, scene.duration - (scene.aperture ? 2.05 : 1.69), scene.duration - .12);
  if (handoff < 1) {
    ctx.fillStyle = '#02050b';
    ctx.fillRect(0, 0, width, height);
    openers[key](time, scene);
    survey(time, scene);
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, width, height);
    traceIdentity(time, scene);
  }
  revealWorkspace(scene, handoff);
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
  splash.hidden = true;
  workspace.inert = false;
  workspace.setAttribute('aria-hidden', 'false');
  skipButton.hidden = true;
  stage.dataset.state = skipped ? 'skipped' : 'complete';
  announcement.textContent = skipped ? '已跳过，进入新对话预览' : '播放结束，进入新对话预览';
  if (skipped || document.activeElement === document.body) composer.focus({ preventScroll: true });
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
  if (!ready && key === 'transit') {
    stage.dataset.state = 'error';
    description.textContent = '画面加载失败，请重播。';
    return;
  }
  if (!audio) announcement.textContent = '声音加载失败，继续播放画面';
  const delay = audio ? await soundtrack.play(scene.sound, scene.duration, scene.trace, scene.lock, scene.cues) : 0;
  if (playVersion !== version) return;
  stage.dataset.state = 'playing';
  skipButton.hidden = false;
  render(key, 0);
  splash.hidden = false;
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
