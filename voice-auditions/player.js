'use strict';

const audio = document.querySelector('#audio');
const track = document.querySelector('#track');
const mode = document.querySelector('#mode');
const previous = document.querySelector('#previous');
const next = document.querySelector('#next');
const catalog = document.querySelector('#catalog');
const choices = [];
let current = 0;
let continuous = false;

function select(index, play = true) {
  current = index;
  const sample = samples[index];
  audio.src = 'clips/' + sample.file;
  track.textContent = sample.file.slice(0, 2) + ' · ' + sample.name;
  mode.textContent = continuous ? '连续播放 · ' + (index + 1) + ' / ' + samples.length : '';
  previous.disabled = index === 0;
  next.disabled = index === samples.length - 1;
  choices.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
  if (play) audio.play().catch(error => {
    if (current === index && error.name === 'NotAllowedError') mode.textContent = '请点击播放器的播放键';
  });
}

let group, list;
for (const [index, sample] of samples.entries()) {
  if (sample.group !== group) {
    group = sample.group;
    const heading = document.createElement('h2');
    heading.textContent = group;
    list = document.createElement('div');
    list.className = 'list';
    catalog.append(heading, list);
  }
  const row = document.createElement('div');
  row.className = 'row';
  const button = document.createElement('button');
  button.type = 'button';
  for (const [className, value] of [
    ['number', sample.file.slice(0, 2)],
    ['name', sample.name],
    ['detail', sample.detail]
  ]) {
    const span = document.createElement('span');
    span.className = className;
    span.textContent = value;
    button.append(span);
  }
  button.addEventListener('click', () => { continuous = false; select(index); });
  choices.push(button);
  const file = document.createElement('a');
  file.className = 'file';
  file.href = 'clips/' + sample.file;
  file.download = sample.file;
  file.textContent = 'MP3';
  file.setAttribute('aria-label', '下载 ' + sample.name);
  row.append(button, file);
  list.append(row);
}

document.querySelector('#play-all').addEventListener('click', () => { continuous = true; select(0); });
previous.addEventListener('click', () => select(current - 1));
next.addEventListener('click', () => select(current + 1));
audio.addEventListener('ended', () => {
  if (continuous && current + 1 < samples.length) select(current + 1);
  else if (continuous) { continuous = false; mode.textContent = '全部播完'; }
});
audio.addEventListener('error', () => { mode.textContent = '音频加载失败'; });
select(0, false);
