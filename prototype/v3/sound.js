'use strict';

// All cue times use seconds from the start of the animation.
const soundtrack = (() => {
  let context, master, meter, noise, session, narration;
  let muted = false;

  async function prepare() {
    try {
      if (!context) {
        context = new AudioContext();
        master = context.createGain();
        master.gain.value = muted ? 0 : .77;
        meter = context.createAnalyser();
        meter.fftSize = 1024;
        const limiter = context.createDynamicsCompressor();
        limiter.threshold.value = -13;
        limiter.ratio.value = 5;
        master.connect(limiter).connect(meter).connect(context.destination);
        noise = context.createBuffer(1, context.sampleRate * 8, context.sampleRate);
        const data = noise.getChannelData(0);
        let value = 0;
        for (let i = 0; i < data.length; i++) {
          value = value * .81 + (Math.random() * 2 - 1) * .19;
          data[i] = value;
        }
      }
      if (context.state !== 'running') await context.resume();
      if (!narration) {
        narration = Promise.all(Object.entries(voiceClips).map(async ([id, clip]) => {
          const bytes = Uint8Array.from(atob(clip), character => character.charCodeAt(0));
          return [id, await context.decodeAudioData(bytes.buffer)];
        })).then(entries => new Map(entries));
      }
      await narration;
      return context.state === 'running';
    } catch {
      return false;
    }
  }

  function setMuted(value) {
    muted = value;
    if (master) master.gain.setTargetAtTime(value ? 0 : .77, context.currentTime, .035);
  }

  function stop() {
    if (!session) return;
    const { bus, sources } = session;
    session = null;
    bus.gain.setTargetAtTime(.0001, context.currentTime, .018);
    for (const source of sources) {
      source.stop(context.currentTime + .085);
    }
    setTimeout(() => bus.disconnect(), 110);
  }

  async function play(scene, duration, trace, lock, cues) {
    stop();
    if (context?.state !== 'running') return 0;
    const voiceBuffers = await narration;
    const delay = .045;
    const start = context.currentTime + delay;
    const bus = context.createGain();
    const effects = context.createGain();
    const sources = [];
    bus.connect(master);
    effects.connect(bus);
    session = { bus, sources };

    function envelope(input, offset, length, volume, attack, pan) {
      const at = start + offset;
      const end = at + length;
      const gain = context.createGain();
      gain.gain.setValueAtTime(.0001, at);
      gain.gain.exponentialRampToValueAtTime(volume, at + attack);
      gain.gain.exponentialRampToValueAtTime(.0001, end);
      const position = context.createStereoPanner();
      position.pan.value = pan;
      input.connect(gain).connect(position).connect(effects);
      return { at, end };
    }

    function tone(offset, length, from, to, volume, type = 'sine', pan = 0, attack = .04) {
      const oscillator = context.createOscillator();
      const { at, end } = envelope(oscillator, offset, length, volume, attack, pan);
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(from, at);
      oscillator.frequency.exponentialRampToValueAtTime(to, end);
      oscillator.start(at);
      oscillator.stop(end + .015);
      sources.push(oscillator);
    }

    function air(offset, length, from, to, volume, attack, pan = 0, resonance = 1.3) {
      const buffer = context.createBufferSource();
      const filter = context.createBiquadFilter();
      const { at, end } = envelope(filter, offset, length, volume, attack, pan);
      filter.type = 'bandpass';
      filter.Q.value = resonance;
      filter.frequency.setValueAtTime(from, at);
      filter.frequency.exponentialRampToValueAtTime(to, end);
      buffer.buffer = noise;
      buffer.connect(filter);
      buffer.start(at);
      buffer.stop(end + .015);
      sources.push(buffer);
    }

    tone(0, duration, 53, 45, .16, 'sine', 0, 1.4);
    tone(.15, duration - .2, 109, 82, .095, 'triangle', 0, 1.6);

    if (scene === 'transit') {
      air(.12, 4.65, 148, 1920, .81, 3.2);
      tone(2.64, 1.95, 137, 43, .24, 'triangle', 0, .3);
      tone(3.94, 1.6, 103, 46, .25, 'sine', 0, .045);
      [4.9, 5.65, 6.3, 6.93, 7.55, 8.18].forEach((at, i) => {
        tone(at, .29, 420 + i * 51, 340 + i * 47, .10, 'sine', -.6 + i * .24, .016);
        air(at, .15, 1880, 2700, .3, .014, -.6 + i * .24);
      });
    }
    if (scene === 'lens') {
      air(.35, 4.45, 2800, 228, .74, 2.6, -.27, 2.8);
      tone(.85, 3.8, 182, 254, .11, 'triangle', .3, 2.1);
      [3.65, 4.85, 6, 7.04].forEach((at, i) => {
        tone(at, .78, 539 - i * 52, 254 - i * 27, .13, 'sine', (i % 2 ? 1 : -1) * .53, .03);
        tone(at + .19, .51, 822 - i * 75, 436 - i * 58, .065, 'sine', (i % 2 ? -1 : 1) * .65);
      });
    }
    if (scene === 'echo') {
      [1.3, 2.52, 3.8, 5.11, 6.65, 8.05].forEach((at, i) => {
        tone(at, 1.38, 180 + i * 21, 133 + i * 19, .16, 'triangle', (i % 2 ? 1 : -1) * .59, .15);
        tone(at + .29, 1.23, 397 + i * 29, 244 + i * 21, .10, 'sine', (i % 2 ? -1 : 1) * .65, .08);
      });
      air(5.25, 5.1, 488, 178, .54, 2.35, 0, 2.05);
    }
    air(trace, 2.7, 1700, 570, .36, .65);
    tone(lock, duration - lock, 75, 43, .33, 'sine', 0, .09);
    tone(lock, duration - lock, 151, 110, .15, 'triangle', 0, .06);
    for (const cue of cues) {
      const speech = context.createBufferSource();
      speech.buffer = voiceBuffers.get(cue.voice);
      speech.connect(bus);
      const at = start + cue.at;
      effects.gain.setTargetAtTime(.27, at - .09, .055);
      effects.gain.setTargetAtTime(1, at + speech.buffer.duration - .12, .14);
      speech.start(at);
      sources.push(speech);
    }
    return delay * 1000;
  }

  function signalLevel() {
    if (!meter) return 0;
    const samples = new Float32Array(meter.fftSize);
    meter.getFloatTimeDomainData(samples);
    return Math.sqrt(samples.reduce((power, sample) => power + sample * sample, 0) / samples.length);
  }

  return { prepare, play, stop, setMuted, signalLevel };
})();
