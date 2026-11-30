const notes = {
  wood: [190, 71, 0.10, 'triangle', 0.095],
  stone: [575, 158, 0.09, 'triangle', 0.075],
  berries: [420, 720, 0.12, 'sine', 0.085],
  strike: [260, 65, 0.14, 'sawtooth', 0.04],
  hurt: [123, 45, 0.22, 'triangle', 0.12],
  eat: [310, 530, 0.16, 'sine', 0.10],
  craft: [330, 535, 0.22, 'triangle', 0.095],
  place: [117, 63, 0.14, 'triangle', 0.095],
};

export function createSound() {
  let audio;
  let muted = false;
  function unlock(event) {
    if (!event.isTrusted || muted || typeof AudioContext !== 'function') return;
    if (!audio) audio = new AudioContext();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
  }
  function play(kind, item) {
    if (!audio || muted || audio.state !== 'running') return;
    const [start, end, duration, wave, volume] = notes[item || kind];
    const now = audio.currentTime;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(start, now);
    oscillator.frequency.exponentialRampToValueAtTime(end, now + duration);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(now);
    oscillator.stop(now + duration);
  }
  return {
    unlock, play,
    get state() { return audio?.state ?? 'idle'; },
    toggle() {
      muted = !muted;
      return muted;
    },
  };
}
