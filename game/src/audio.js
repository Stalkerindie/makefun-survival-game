export function createSoundBank() {
  let context = null;
  let master = null;

  function ensureContext() {
    if (context) {
      if (context.state === 'suspended') context.resume().catch(() => {});
      return context;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    try {
      context = new AudioCtor();
      master = context.createGain();
      master.gain.value = 0.16;
      master.connect(context.destination);
    } catch {
      context = null;
      master = null;
    }
    return context;
  }

  function tone(frequency, duration, type = 'sine', volume = 0.5, slideTo = null) {
    const ctx = ensureContext();
    if (!ctx || !master) return;
    const now = ctx.currentTime;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain);
    gain.connect(master);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.02);
  }

  return {
    unlock() {
      ensureContext();
    },
    play(eventType) {
      if (!context) return;
      if (eventType === 'gather') tone(520, 0.09, 'triangle', 0.35, 760);
      else if (eventType === 'eat') tone(330, 0.12, 'sine', 0.32, 440);
      else if (eventType === 'cook') tone(440, 0.16, 'triangle', 0.3, 660);
      else if (eventType === 'build') tone(190, 0.14, 'square', 0.18, 260);
      else if (eventType === 'swing') tone(220, 0.07, 'sawtooth', 0.12, 130);
      else if (eventType === 'hit') tone(150, 0.1, 'square', 0.24, 90);
      else if (eventType === 'hurt') tone(110, 0.16, 'sawtooth', 0.28, 70);
      else if (eventType === 'nightfall') tone(196, 0.5, 'sine', 0.22, 98);
      else if (eventType === 'dawn') tone(392, 0.42, 'sine', 0.2, 587);
      else if (eventType === 'defeat') tone(262, 0.22, 'triangle', 0.26, 523);
    },
  };
}
