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
      const running = context.state === 'running' ? undefined : context.resume();
      if (!narration) {
        const clips = typeof stereoScanClips === 'undefined' ? voiceClips : { ...voiceClips, ...stereoScanClips };
        narration = Promise.all(Object.entries(clips).map(async ([id, clip]) => {
          const binary = atob(clip);
          const bytes = new Uint8Array(binary.length);
          for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
          return [id, await context.decodeAudioData(bytes.buffer)];
        })).then(entries => new Map(entries));
      }
      await Promise.all([running, narration]);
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

  async function play(scene, duration, trace, lock, cues, { identityScan, fieldScanAt, includeTicks = true } = {}) {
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
    session = { bus, sources, start };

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

    air(.12, 4.65, 148, 1920, .75, 3.2);
    tone(2.64, 1.95, 137, 43, .21, 'triangle', 0, .3);
    tone(3.94, 1.6, 103, 46, .19, 'sine', 0, .045);

    const hasStereoScan = Number.isFinite(fieldScanAt) && identityScan &&
      voiceBuffers.has('scan_d_field') && voiceBuffers.has('scan_d_logo');
    if (hasStereoScan) {
      const sample = (clip, offset, volume) => {
        const source = context.createBufferSource();
        const gain = context.createGain();
        source.buffer = voiceBuffers.get(clip);
        gain.gain.value = volume;
        source.connect(gain).connect(effects);
        source.start(start + offset);
        sources.push(source);
      };
      scheduleStereoScan(fieldScanAt, identityScan, sample, tone, air);
    } else {
      const scan = trace - 1.61;
      const bands = {
        dim: [530, 2420, .60, 2.6],
        focus: [390, 1860, .53, 3.8],
        sweep: [760, 3260, .61, 2.3]
      };
      const [low, high, volume, resonance] = bands[scene];
      air(scan, 1.56, low, high, volume, 1.20, -.21, resonance);
      air(scan + .13, 1.48, low * .61, high * .56, .51, 1.07, .25, 2.5);
      tone(scan + .09, 1.52, 147, scene === 'focus' ? 192 : 234, .12, 'triangle', 0, 1.14);
      if (includeTicks) {
        for (const [index, offset] of [.44, .75, 1.00, 1.19, 1.36, 1.48].entries()) {
          const grain = high * (.44 + index * .11);
          air(scan + offset, .08, grain, grain * 1.16, .36 + .045 * index, .012, -.44 + index * .18, 5);
        }
        air(trace - .08, .32, high, 640, .23, .025, .26, 2.1);
      }
      air(trace + .19, 2.4, 1420, 725, .20, .83);
      if (identityScan) {
        const sweep = identityScan.to - identityScan.from;
        air(identityScan.from, sweep, 670, 2800, .27, .26, -.08, 2.8);
      }
    }
    if (scene === 'sweep') air(12.61, .69, 2200, 950, .22, .31, .22, 3.5);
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

  function playbackTime(frameTime) {
    if (!session) return null;
    const output = context.getOutputTimestamp?.();
    const played = output?.performanceTime && context.state === 'running'
      ? output.contextTime + (frameTime - output.performanceTime) / 1000
      : context.currentTime;
    return played - session.start;
  }

  return { prepare, play, stop, setMuted, signalLevel, playbackTime };
})();
