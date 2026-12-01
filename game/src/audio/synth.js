const TONES = {};

function registerTones(wave, effects) {
  for (const [kind, [start, end, duration, volume]] of Object.entries(effects)) {
    TONES[kind] = { start, end, duration, wave, volume };
  }
}

registerTones('triangle', {
  wood: [136, 70, 0.10, 0.2],
  stone: [635, 185, 0.11, 0.14],
  hurt: [148, 43, 0.24, 0.2],
  defeat: [255, 105, 0.21, 0.11],
  build: [162, 76, 0.18, 0.19],
  craft: [390, 610, 0.21, 0.17],
  repair: [310, 445, 0.12, 0.17],
  out: [182, 68, 0.38, 0.14],
  eat: [145, 263, 0.14, 0.15],
  flare: [88, 440, 0.58, 0.21],
  charge: [153, 56, 0.66, 0.25],
  night: [130, 82, 0.9, 0.16],
  death: [150, 46, 0.78, 0.19],
  thunder: [78, 31, 0.82, 0.2],
});

registerTones('sine', {
  food: [360, 670, 0.17, 0.16],
  resin: [640, 1040, 0.24, 0.15],
  feed: [156, 290, 0.21, 0.19],
  heal: [410, 760, 0.33, 0.17],
  roast: [312, 468, 0.29, 0.15],
  sip: [580, 240, 0.19, 0.1],
  arrival: [98, 69, 0.37, 0.12],
  dusk: [220, 165, 0.58, 0.14],
  dawn: [330, 495, 0.67, 0.15],
  victory: [293, 587, 1.13, 0.21],
  footfall: [53, 29, 0.27, 0.09],
});

registerTones('sawtooth', {
  swing: [145, 90, 0.13, 0.035],
  hit: [220, 63, 0.14, 0.081],
  break: [191, 45, 0.24, 0.11],
  brood: [97, 57, 0.74, 0.11],
});

registerTones('square', { snare: [370, 111, 0.11, 0.051] });

function noiseChannel(audio, source, master, type, frequency, resonance) {
  const filter = audio.createBiquadFilter();
  const gain = audio.createGain();
  filter.type = type;
  filter.frequency.value = frequency;
  if (resonance !== undefined) filter.Q.value = resonance;
  gain.gain.value = 0;
  source.connect(filter).connect(gain).connect(master);
  return gain;
}

function noiseBed(audio, master) {
  const size = audio.sampleRate * 4;
  const buffer = audio.createBuffer(1, size, audio.sampleRate);
  const samples = buffer.getChannelData(0);
  let soft = 0;
  for (let i = 0; i < size; i++) {
    const delta = Math.random() * 2 - 1;
    soft = soft * 0.89 + delta * 0.11;
    samples[i] = delta * 0.43 + soft * 0.57;
  }
  const source = audio.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const windGain = noiseChannel(audio, source, master, 'lowpass', 330);
  const rainGain = noiseChannel(audio, source, master, 'bandpass', 2350, 0.43);
  source.start();
  return { windGain, rainGain };
}

export function createSound() {
  let audio;
  let master;
  let bed;
  let muted = false;
  function unlock(event) {
    if (!event.isTrusted || muted || typeof AudioContext !== 'function') return;
    if (!audio) {
      audio = new AudioContext();
      master = audio.createGain();
      master.gain.value = 0.58;
      master.connect(audio.destination);
      bed = noiseBed(audio, master);
    }
    if (audio.state === 'suspended') audio.resume().catch(() => {});
  }

  function play(kind) {
    const tone = TONES[kind];
    if (!audio || muted || !tone || audio.state !== 'running') return;
    const { start, end, duration, wave, volume } = tone;
    const now = audio.currentTime;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(start, now);
    oscillator.frequency.exponentialRampToValueAtTime(end, now + duration);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    oscillator.connect(gain).connect(master);
    oscillator.start(now);
    oscillator.stop(now + duration);
  }

  function ambience(weather, playing, time) {
    if (!audio || audio.state !== 'running') return;
    const storm = weather === 'Storm';
    const rainy = weather === 'Rain' || storm;
    const wind = (storm ? 0.23 : 0.105) * (0.82 + Math.sin(time * 0.64) * 0.16);
    bed.windGain.gain.setTargetAtTime(playing ? wind : 0, audio.currentTime, 0.23);
    bed.rainGain.gain.setTargetAtTime(playing && rainy ? (storm ? 0.095 : 0.056) : 0, audio.currentTime, 0.18);
  }

  return {
    unlock, play, ambience,
    get state() { return audio?.state ?? 'idle'; },
    toggle() {
      muted = !muted;
      if (master) master.gain.setTargetAtTime(muted ? 0 : 0.58, audio.currentTime, 0.045);
      return muted;
    },
  };
}
