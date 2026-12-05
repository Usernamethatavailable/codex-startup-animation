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
const desktopHost = document.documentElement.hasAttribute('data-launcher') ? window.chrome.webview : null;
const desktopStart = desktopHost && new Promise(resolve => {
  desktopHost.addEventListener('message', event => {
    if (event.data === 'start-playback') resolve();
  });
});
let desktopWindowReady = false;
desktopHost?.addEventListener('message', event => {
  if (event.data === 'target-window-ready') desktopWindowReady = true;
  if (event.data === 'begin-handoff') {
    splash.dataset.nativeHandoff = '';
    splash.style.setProperty('--desktop-backdrop', '1');
  }
});
const description = document.querySelector('#description');
const announcement = document.querySelector('#announcement');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const { width: designWidth, height: designHeight } = canvas;
let width, height, cx, cy, shade;
let lastViewportWidth, lastViewportHeight;
const tau = Math.PI * 2;

const scanStart = 4.22;
const scanEnd = 9.32;
const trace = 8.36;
const identityScan = { from: 11.08, to: 12.38 };
const codexAt = identityScan.to + .08;
// Time from the start of the trimmed voice clip to the first consonant of “Codex”.
const codexOnset = .075;
const duration = 16.5;
const color = '143, 215, 244';
const dimAt = 13.9;
const revealAt = 14.35;
const readyAt = 14.88;

const cues = [
  { at: .4, voice: 'qwen_passage' },
  { at: scanStart, voice: 'qwen_mapping' },
  { at: 9.73, voice: 'qwen_interface' },
  { at: codexAt - codexOnset, voice: 'qwen_codex' }
];

const ring = new Image();
ring.src = '../v2/ring.png';
const backdrop = new Image();
backdrop.src = '../v5/ring-backdrop.png';
const artworkReady = Promise.all([ring.decode(), backdrop.decode()]).then(() => true, () => false);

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
  x: rand() - .5, y: rand() - .5,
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
  horizontal: rand(), vertical: rand(), light: .39 + rand() * .6
}));

const links = nodes.flatMap((source, index) => nodes.slice(index + 1)
  .map(target => ({ target, distance: Math.hypot(
    (source.horizontal - target.horizontal) * (designWidth - 56),
    (source.vertical - target.vertical) * (designHeight - 52)
  ) }))
  .filter(link => link.distance < 208)
  .sort((a, b) => a.distance - b.distance)
  .slice(0, 2)
  .map(({ target }) => [source, target]));

function fitScene() {
  const viewportWidth = canvas.clientWidth;
  const viewportHeight = canvas.clientHeight;
  if (!viewportWidth || !viewportHeight) return false;
  if (viewportWidth === lastViewportWidth && viewportHeight === lastViewportHeight) return true;
  lastViewportWidth = viewportWidth;
  lastViewportHeight = viewportHeight;

  // Extend the scene on its longer axis while keeping the artwork in proportion.
  const scale = Math.min(viewportWidth / designWidth, viewportHeight / designHeight);
  const resolution = Math.min(devicePixelRatio, Math.sqrt(designWidth * designHeight / (viewportWidth * viewportHeight)));
  canvas.width = Math.max(1, Math.round(viewportWidth * resolution));
  canvas.height = Math.max(1, Math.round(viewportHeight * resolution));
  width = viewportWidth / scale;
  height = viewportHeight / scale;
  cx = width / 2;
  cy = height / 2;
  ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);

  for (const node of nodes) {
    node.x = 28 + node.horizontal * (width - 56);
    node.y = 26 + node.vertical * (height - 52);
  }
  shade = ctx.createRadialGradient(cx, cy, 165, cx, cy, Math.hypot(cx, cy));
  shade.addColorStop(0, 'rgba(1,4,11,0)');
  shade.addColorStop(1, 'rgba(0,3,9,.69)');
  return true;
}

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
    const offsetX = star.x * width;
    const offsetY = star.y * height;
    const x = cx + offsetX * shift;
    const y = cy + offsetY * shift;
    const tail = velocity * star.depth * .12;
    const twinkle = .83 + .17 * Math.sin(time * 1.3 + star.depth * 34);
    const alpha = opacity * star.light * twinkle;
    ctx.fillStyle = rgba(color, alpha);
    ctx.fillRect(x, y, star.size, star.size);
    if (tail > .003 && star.light > .5) {
      ctx.strokeStyle = rgba(color, alpha * .48);
      ctx.lineWidth = .85;
      stroke(x, y, x - offsetX * tail, y - offsetY * tail);
    }
  }
}

function sky(time, level = 1) {
  const drift = reducedMotion.matches ? 0 : between(time, .8, trace) * .11;
  const lit = .76 + .24 * between(time, scanStart - 1, scanStart + 1);
  starfield(level * .69 * lit, drift, 0, '206, 227, 247', time);
  ctx.save();
  ctx.translate(cx + drift * 22, cy + 30);
  ctx.rotate(-.34 + drift * .3);
  ctx.scale(1, .39);
  const haze = ctx.createRadialGradient(0, 0, 10, 0, 0, 595);
  haze.addColorStop(0, rgba(color, .1 * level));
  haze.addColorStop(.38, rgba('83, 120, 163', .11 * level));
  haze.addColorStop(1, rgba('50, 82, 131', 0));
  ctx.fillStyle = haze;
  ctx.fillRect(-595, -595, 1190, 1190);
  ctx.restore();
  ctx.save();
  ctx.translate(cx + drift * 22, cy + 30);
  ctx.rotate(-.34 + drift * .3);
  for (const star of clusters) {
    const angle = star.arm * tau / 3 + star.radius / 143 + star.scatter;
    const radius = star.radius * (1 + drift);
    ctx.fillStyle = rgba('191, 218, 247', .63 * star.light * level * lit);
    ctx.fillRect(Math.cos(angle) * radius, Math.sin(angle) * radius * .42, star.size, star.size);
  }
  ctx.restore();
}

function gate(time) {
  const advance = between(time, .35, 4.22);
  const travel = reducedMotion.matches ? 0 : advance;
  const ringScale = 1.015 * Math.exp(1.84 * travel);
  const aperture = 238 * ringScale * Math.max(width / designWidth, height / designHeight);
  const metal = 1 - between(time, 3.28, 4.43);
  sky(time);
  if (metal > 0) {
    image(ring, metal, ringScale);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, aperture, 0, tau);
    ctx.clip();
    ctx.fillStyle = '#020611';
    ctx.fillRect(0, 0, width, height);
    sky(time, .47 + .53 * advance);
    starfield(.64 * metal, travel * .61, Math.sin(advance * Math.PI) * travel, color, time);
    ctx.restore();
    ctx.lineWidth = 1.7;
    ctx.strokeStyle = rgba(color, (.19 + .32 * advance) * metal);
    oval(cx, cy, aperture, aperture);
  }
}

function scanPosition(node) {
  return node.x + (cy - node.y) * .28;
}

function survey(time) {
  if (time < scanStart) return;
  const travel = clamp((time - scanStart) / (scanEnd - scanStart));
  const margin = cy * .28 + 19;
  const boundary = -margin + travel * (width + 2 * margin);
  const quiet = between(time, trace + .2, identityScan.from);
  const netOpacity = .77 - .68 * quiet;
  ctx.lineWidth = .9;
  for (const [a, b] of links) {
    const depth = Math.min(boundary - scanPosition(a), boundary - scanPosition(b));
    ctx.strokeStyle = rgba(color, netOpacity * .58 * clamp(depth / 140));
    stroke(a.x, a.y, b.x, b.y);
  }
  for (const point of nodes) {
    const delta = boundary - scanPosition(point);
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
    stroke(boundary - cy * .28, 0, boundary + cy * .28, height);
    ctx.strokeStyle = rgba(color, .22 * (1 - quiet));
    stroke(boundary - 17 - cy * .28, 0, boundary - 17 + cy * .28, height);
  }
}

const letterPaths = [
  'M24 3H8L3 8V24L8 29H24',
  'M7 3H21L26 8V24L21 29H7L2 24V8Z',
  'M3 3H16L25 10V22L16 29H3Z',
  'M24 3H3V29H24 M3 16H20',
  'M2 3L25 29 M25 3L2 29'
].map(path => new Path2D(path));

function traceIdentity(time) {
  if (time < trace) return;
  const t = time - trace;
  const separation = between(time, revealAt - .16, readyAt - .08);
  const peak = (1 - separation) * between(t, 0, .55);
  const markX = width * .29;
  const markY = cy - 35;
  const halo = ctx.createRadialGradient(markX, markY, 21, markX, markY, 239);
  halo.addColorStop(0, rgba('6, 14, 28', .89 * peak));
  halo.addColorStop(.55, rgba('5, 13, 25', .68 * peak));
  halo.addColorStop(1, rgba('2, 8, 17', 0));
  ctx.fillStyle = halo;
  ctx.fillRect(markX - 239, markY - 239, 478, 478);
  ctx.save();
  ctx.globalAlpha = peak;
  ctx.translate(markX, markY);
  ctx.scale(.91, .91);

  ctx.lineWidth = .9;
  ctx.strokeStyle = rgba(color, .45 * (1 - between(time, identityScan.to, codexAt + .16)));
  oval(0, 0, 121, 121, -.22, .08, 1.52);
  oval(0, 0, 121, 121, -.22, 3.15, 4.6);
  stroke(-142, 0, -118, 0);
  stroke(118, 0, 142, 0);
  if (time < identityScan.from) {
    ctx.restore();
    return;
  }

  const scanning = time < identityScan.to;
  const edge = -123 + 246 * between(time, identityScan.from, identityScan.to);
  ctx.save();
  if (scanning) {
    ctx.beginPath();
    ctx.rect(-123, -105, edge + 123, 260);
    ctx.clip();
  }

  const bloom = time < codexAt ? 0 : 1 - between(time, codexAt, codexAt + .23);
  const scale = .607;
  const markOrigin = -150 * scale;
  ctx.save();
  ctx.translate(markOrigin, markOrigin);
  ctx.scale(scale, scale);
  ctx.strokeStyle = rgba('232, 249, 255', .94);
  ctx.lineWidth = 2.75;
  ctx.shadowColor = rgba(color, .91);
  ctx.shadowBlur = 11;
  ctx.stroke(markOutline);
  const light = ctx.createLinearGradient(5, 24, 278, 310);
  light.addColorStop(0, '#fff');
  light.addColorStop(.53, '#d5f1fc');
  light.addColorStop(1, rgba(color, 1));
  ctx.shadowBlur = 18 + 18 * bloom;
  ctx.fillStyle = light;
  ctx.fill(markOutline);
  ctx.restore();

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#edf8ff';
  ctx.shadowColor = rgba(color, .91);
  ctx.shadowBlur = 12 + 10 * bloom;
  ctx.lineWidth = 3.55;
  for (const [index, path] of letterPaths.entries()) {
    ctx.save();
    ctx.translate(-111 + index * 49, 111);
    ctx.stroke(path);
    ctx.restore();
  }
  ctx.restore();

  if (scanning) {
    const beam = ctx.createLinearGradient(edge, -109, edge, 152);
    beam.addColorStop(0, rgba(color, 0));
    beam.addColorStop(.15, rgba(color, .87));
    beam.addColorStop(.88, rgba('232, 250, 255', .91));
    beam.addColorStop(1, rgba(color, 0));
    ctx.strokeStyle = beam;
    ctx.lineWidth = 1.15;
    ctx.shadowColor = rgba(color, .92);
    ctx.shadowBlur = 12;
    stroke(edge, -109, edge, 152);
  }
  ctx.restore();
}

function render(time) {
  if (desktopHost && !desktopWindowReady) time = Math.min(time, dimAt);
  if (desktopHost && !splash.hasAttribute('data-native-handoff')) {
    splash.style.setProperty('--desktop-backdrop', between(time, dimAt, revealAt));
  }
  const handoff = between(time, revealAt, readyAt);
  if (handoff < 1 && fitScene()) {
    ctx.fillStyle = '#02050b';
    ctx.fillRect(0, 0, width, height);
    gate(time);
    image(backdrop, between(time, 8.52, 10.89) * .96);
    survey(time);
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, width, height);
    traceIdentity(time);
    ctx.fillStyle = rgba('0, 3, 8', between(time, dimAt, revealAt) * .92);
    ctx.fillRect(0, 0, width, height);
  }
  if (!desktopHost) splash.style.opacity = 1 - handoff;
  progress.style.transform = 'scaleX(' + time / duration + ')';
}

let request = 0;
let version = 0;
let muted = false;

function activateWorkspace() {
  if (!workspace.inert) return;
  splash.hidden = true;
  workspace.inert = false;
  workspace.setAttribute('aria-hidden', 'false');
  startButton.hidden = true;
  skipButton.hidden = true;
  stage.setAttribute('aria-label', '新对话预览');
  announcement.textContent = '新对话已打开';
  if (document.activeElement === document.body) composer.focus({ preventScroll: true });
}

function finish(skipped) {
  cancelAnimationFrame(request);
  soundtrack.stop();
  if (desktopHost) {
    desktopHost.postMessage('finished');
    return;
  }
  render(duration);
  activateWorkspace();
  stage.dataset.state = skipped ? 'skipped' : 'complete';
  announcement.textContent = skipped ? '已跳过，进入新对话预览' : '播放结束，进入新对话预览';
  if (skipped) composer.focus({ preventScroll: true });
}

async function play() {
  const playVersion = ++version;
  const audioReady = soundtrack.prepare();
  soundtrack.stop();
  cancelAnimationFrame(request);
  stage.dataset.state = 'loading';
  stage.setAttribute('aria-label', '启动动画预览');
  workspace.inert = true;
  workspace.setAttribute('aria-hidden', 'true');
  startButton.hidden = true;
  skipButton.hidden = true;
  announcement.textContent = '';
  description.textContent = '';

  const [ready, audio] = await Promise.all([artworkReady, audioReady]);
  if (playVersion !== version) return;
  if (!ready) {
    desktopHost?.postMessage('load-failed');
    stage.dataset.state = 'error';
    description.textContent = '画面加载失败，请重播。';
    return;
  }
  if (desktopHost) {
    desktopHost.postMessage('prepared');
    await desktopStart;
  }
  if (!audio) announcement.textContent = '声音加载失败，继续播放画面';
  if (audio) {
    await soundtrack.play('dim', duration, trace, codexAt, cues, {
      identityScan, fieldScanAt: scanStart + 1.05, includeTicks: false
    });
  }
  if (playVersion !== version) return;
  stage.dataset.state = 'playing';
  skipButton.hidden = false;
  splash.hidden = false;
  render(0);
  if (desktopHost) desktopHost.postMessage(audio ? 'playing' : 'playing-silent');
  const start = performance.now();
  let handoffSent = false;
  function frame(now) {
    const time = Math.max(0, soundtrack.playbackTime(now) ?? (now - start) / 1000);
    if (time >= duration) {
      finish(false);
    } else {
      render(time);
      if (desktopHost) {
        if (!handoffSent && time >= revealAt) {
          handoffSent = true;
          desktopHost.postMessage('handoff');
        }
      } else if (time >= readyAt) {
        activateWorkspace();
      }
      request = requestAnimationFrame(frame);
    }
  }
  request = requestAnimationFrame(frame);
}

startButton.addEventListener('click', play);
replayButton.addEventListener('click', play);
skipButton.addEventListener('click', () => finish(true));
muteButton.addEventListener('click', () => {
  muted = !muted;
  soundtrack.setMuted(muted);
  muteButton.textContent = muted ? '开启声音' : '静音';
  startButton.textContent = muted ? '播放' : '带声音播放';
});
artworkReady.then(ready => {
  if (!ready) return;
  if (stage.dataset.state === 'idle') render(0);
  new ResizeObserver(() => {
    if (stage.dataset.state === 'idle') render(0);
  }).observe(canvas);
});
if (desktopHost) play();
