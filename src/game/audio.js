// src/game/audio.js - Lightweight WebAudio engine, tyre and collection sounds.
export function createAudio() {
  let context = null, compressor = null, output = null, engine = null, engineGain = null;
  let enabled = true, started = false;
  async function start() {
    if (started) {
      if (context?.state === "suspended") await context.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    context = new AudioCtor();
    compressor = context.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.knee.value = 18;
    compressor.ratio.value = 8;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.18;
    output = context.createGain();
    output.gain.value = enabled ? 1 : 0;
    compressor.connect(output);
    output.connect(context.destination);
    engine = context.createOscillator();
    engine.type = "sawtooth";
    engine.frequency.value = 55;
    engineGain = context.createGain();
    engineGain.gain.value = 0.035;
    const lowpass = context.createBiquadFilter();
    lowpass.type = "lowpass";
    lowpass.frequency.value = 420;
    engine.connect(lowpass);
    lowpass.connect(engineGain);
    engineGain.connect(compressor);
    engine.start();
    started = true;
  }
  function update(speed, drifting, boosting) {
    if (!started || !enabled || !context) return;
    const now = context.currentTime;
    const targetFrequency = 48 + Math.min(180, Math.abs(speed) * 3.5) + (boosting ? 45 : 0);
    engine.frequency.setTargetAtTime(targetFrequency, now, 0.08);
    engineGain.gain.setTargetAtTime(0.022 + Math.min(0.065, Math.abs(speed) * 0.0012) + (boosting ? 0.025 : 0) + (drifting ? 0.012 : 0), now, 0.12);
  }
  function tone(frequency, duration, type = "sine", volume = 0.13) {
    if (!started || !enabled || !context) return;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, context.currentTime);
    gain.gain.setValueAtTime(volume, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + duration);
    oscillator.connect(gain);
    gain.connect(compressor);
    oscillator.start();
    oscillator.stop(context.currentTime + duration);
  }
  function play(name) {
    if (name === "collect") {
      tone(740, 0.18);
      setTimeout(() => tone(1120, 0.2, "sine", 0.1), 80);
    } else if (name === "checkpoint") {
      tone(440, 0.14, "triangle", 0.11);
      setTimeout(() => tone(660, 0.18, "triangle", 0.12), 100);
    } else if (name === "boost") tone(180, 0.2, "sawtooth", 0.08);
  }
  function setEnabled(value) {
    enabled = Boolean(value);
    if (output && context) output.gain.setTargetAtTime(enabled ? 1 : 0, context.currentTime, 0.05);
  }
  return { start, update, play, setEnabled, get enabled() { return enabled; } };
}