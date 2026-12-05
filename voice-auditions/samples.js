'use strict';

function groupSamples(group, entries) {
  return entries.map(([file, name, detail]) => ({ group, file: file + '.mp3', name, detail }));
}

const samples = [
  ...groupSamples('英文系统女声', [
    ['01-ava', 'Ava · 冷静播报', 'Microsoft Neural · v0.5 A 声线'],
    ['02-sonia', 'Sonia · 低沉英音', 'Microsoft Neural · v0.5 B 声线'],
    ['03-jenny', 'Jenny · 清亮播报', 'Microsoft Neural · v0.5 C 声线'],
    ['04-aria', 'Aria · 稳定导航', 'Microsoft Neural · 慢速、偏低音调'],
    ['05-emma', 'Emma · 柔和近讲', 'Microsoft Neural · 轻度均衡'],
    ['06-michelle', 'Michelle · 低声指令', 'Microsoft Neural · 轻微短反射'],
    ['07-libby', 'Libby · 英式通讯', 'Microsoft Neural · 窄频、短反射'],
    ['08-zira', 'Zira · 复古语音芯片', 'Windows 本地女声 · 窄频、短反射']
  ]),
  ...groupSamples('开源 Kokoro 底音', [
    ['09-heart', 'Heart · 自然播报', 'Kokoro af_heart · 轻度均衡'],
    ['10-nicole', 'Nicole · 低声近讲', 'Kokoro af_nicole · 轻度均衡'],
    ['11-kore', 'Kore · 冷静控制台', 'Kokoro af_kore · 慢速播报'],
    ['12-lily', 'Lily · 克制英音', 'Kokoro bf_lily · 慢速播报']
  ]),
  ...groupSamples('机械与通讯处理', [
    ['13-voxlab-sci-fi', '星舰电脑', 'VoxLab computer + sci_fi · 环形调制、叠声'],
    ['14-voxlab-radio', '窄带电台', 'VoxLab computer + radio · 带通、轻微底噪'],
    ['15-voxlab-crt', '复古终端', 'VoxLab computer + crt_terminal · 数字颗粒'],
    ['16-vocoder', '机械声码器', 'Kokoro Nicole · 多频段声码器与原声混合'],
    ['17-voxlab-cyberpunk', '赛博通讯', 'VoxLab computer + cyberpunk · 叠声、短回声']
  ]),
  ...groupSamples('其他英文口音', [
    ['18-mia', 'Mia · 英式导航', 'Microsoft Neural · 英式英语'],
    ['19-natasha', 'Natasha · 澳式控制台', 'Microsoft Neural · 澳式英语']
  ])
];
