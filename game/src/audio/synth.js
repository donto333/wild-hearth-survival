const TONES = {
  wood: [136, 70, 0.10, 'triangle', 0.2],
  stone: [635, 185, 0.11, 'triangle', 0.14],
  food: [360, 670, 0.17, 'sine', 0.16],
  resin: [640, 1040, 0.24, 'sine', 0.15],
  swing: [145, 90, 0.13, 'sawtooth', 0.035],
  hit: [220, 63, 0.14, 'sawtooth', 0.081],
  hurt: [148, 43, 0.24, 'triangle', 0.2],
  defeat: [255, 105, 0.21, 'triangle', 0.11],
  build: [162, 76, 0.18, 'triangle', 0.19],
  craft: [390, 610, 0.21, 'triangle', 0.17],
  repair: [310, 445, 0.12, 'triangle', 0.17],
  break: [191, 45, 0.24, 'sawtooth', 0.11],
  feed: [156, 290, 0.21, 'sine', 0.19],
  out: [182, 68, 0.38, 'triangle', 0.14],
  heal: [410, 760, 0.33, 'sine', 0.17],
  eat: [145, 263, 0.14, 'triangle', 0.15],
  roast: [312, 468, 0.29, 'sine', 0.15],
  flare: [88, 440, 0.58, 'triangle', 0.21],
  snare: [370, 111, 0.11, 'square', 0.051],
  sip: [580, 240, 0.19, 'sine', 0.1],
  arrival: [98, 69, 0.37, 'sine', 0.12],
  charge: [153, 56, 0.66, 'triangle', 0.25],
  brood: [97, 57, 0.74, 'sawtooth', 0.11],
  dusk: [220, 165, 0.58, 'sine', 0.14],
  night: [130, 82, 0.9, 'triangle', 0.16],
  dawn: [330, 495, 0.67, 'sine', 0.15],
  death: [150, 46, 0.78, 'triangle', 0.19],
  victory: [293, 587, 1.13, 'sine', 0.21],
  footfall: [53, 29, 0.27, 'sine', 0.09],
  thunder: [78, 31, 0.82, 'triangle', 0.2],
};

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
  const wind = audio.createBiquadFilter();
  const rain = audio.createBiquadFilter();
  const windGain = audio.createGain();
  const rainGain = audio.createGain();
  source.buffer = buffer;
  source.loop = true;
  wind.type = 'lowpass';
  wind.frequency.value = 330;
  rain.type = 'bandpass';
  rain.frequency.value = 2350;
  rain.Q.value = 0.43;
  windGain.gain.value = 0;
  rainGain.gain.value = 0;
  source.connect(wind).connect(windGain).connect(master);
  source.connect(rain).connect(rainGain).connect(master);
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
    const [start, end, duration, wave, volume] = tone;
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
