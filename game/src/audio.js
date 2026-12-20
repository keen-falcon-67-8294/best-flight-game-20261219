// Every sound is synthesized with WebAudio: the little engine putters with the
// throttle, wind rises with speed, rings chime, and a prang sounds like one.
// No audio files, no network.

export function createAudio() {
  let ctx = null;
  let master = null;
  let engineOsc = null;
  let engineGain = null;
  let windGain = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.85;
    master.connect(ctx.destination);
    startEngine();
    startWind();
    return true;
  }

  function noiseBuffer(seconds) {
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function startEngine() {
    // A puttering flat-four: sawtooth through a lowpass, amplitude chopped at
    // firing rate so it chugs rather than hums.
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 62;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    filter.Q.value = 2;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const chop = ctx.createOscillator();
    chop.type = 'square';
    chop.frequency.value = 31;
    const chopGain = ctx.createGain();
    chopGain.gain.value = 0.5;
    const chopDepth = ctx.createGain();
    chopDepth.gain.value = 0.5;
    chop.connect(chopDepth);
    chopDepth.connect(chopGain.gain);
    engineOsc.connect(filter);
    filter.connect(chopGain);
    chopGain.connect(engineGain);
    engineGain.connect(master);
    engineOsc.start();
    chop.start();
    engineOsc._chop = chop;
    engineOsc._filter = filter;
  }

  function startWind() {
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer(2.5);
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 700;
    filter.Q.value = 0.6;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    source.connect(filter);
    filter.connect(windGain);
    windGain.connect(master);
    source.start();
  }

  function tone(freq, at, dur, type, gain, slideTo) {
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, at + dur);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(gain, at + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0008, at + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(at);
    osc.stop(at + dur + 0.05);
  }

  function burst(at, dur, gain, filterFreq) {
    if (!ctx) return;
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer(dur + 0.1);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, at);
    g.gain.exponentialRampToValueAtTime(0.0008, at + dur);
    source.connect(filter);
    filter.connect(g);
    g.connect(master);
    source.start(at);
    source.stop(at + dur + 0.1);
  }

  return {
    unlock() {
      ensure();
    },
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.85;
      return muted;
    },
    /** Engine and wind follow the aeroplane every frame. */
    update(throttle, speed, flying) {
      if (!ctx || !engineOsc) return;
      const t = ctx.currentTime;
      const rpm = flying ? 0.25 + throttle * 0.75 : 0;
      engineOsc.frequency.setTargetAtTime(46 + rpm * 74, t, 0.08);
      engineOsc._chop.frequency.setTargetAtTime(23 + rpm * 37, t, 0.08);
      engineOsc._filter.frequency.setTargetAtTime(300 + rpm * 700, t, 0.1);
      engineGain.gain.setTargetAtTime(flying ? 0.05 + throttle * 0.11 : 0, t, 0.12);
      windGain.gain.setTargetAtTime(flying ? Math.min(0.16, (speed / 95) ** 2 * 0.18) : 0, t, 0.15);
    },
    ring(quality) {
      if (!ensure()) return;
      const t = ctx.currentTime;
      const base = quality > 0.72 ? 880 : 659;
      tone(base, t, 0.34, 'sine', 0.22);
      tone(base * 1.5, t + 0.07, 0.4, 'sine', 0.18);
      if (quality > 0.72) tone(base * 2, t + 0.14, 0.5, 'triangle', 0.16);
    },
    miss() {
      if (!ensure()) return;
      const t = ctx.currentTime;
      tone(330, t, 0.28, 'triangle', 0.14, 247);
    },
    stallWarning() {
      if (!ensure()) return;
      const t = ctx.currentTime;
      tone(1180, t, 0.12, 'square', 0.05);
      tone(1180, t + 0.18, 0.12, 'square', 0.05);
    },
    bounce() {
      if (!ensure()) return;
      burst(ctx.currentTime, 0.22, 0.3, 500);
    },
    crash() {
      if (!ensure()) return;
      const t = ctx.currentTime;
      burst(t, 0.9, 0.55, 900);
      tone(120, t, 0.8, 'sine', 0.3, 38);
    },
    landing() {
      if (!ensure()) return;
      const t = ctx.currentTime;
      burst(t, 0.18, 0.18, 600);
      tone(523, t + 0.12, 0.3, 'triangle', 0.16);
      tone(659, t + 0.26, 0.3, 'triangle', 0.16);
      tone(784, t + 0.4, 0.55, 'triangle', 0.18);
    },
    click() {
      if (!ensure()) return;
      tone(740, ctx.currentTime, 0.07, 'triangle', 0.1);
    },
  };
}
