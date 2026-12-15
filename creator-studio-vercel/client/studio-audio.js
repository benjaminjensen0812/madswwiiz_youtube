const StudioAudio = (() => {
  const button = document.querySelector('#sound');
  const panel = document.querySelector('#soundPanel');
  const slider = document.querySelector('#soundVolume');
  const level = document.querySelector('#soundLevel');
  let volume = 0.55;
  let enabled = false;
  let context, master, noiseBuffer, vaultOpening, vaultBuffer, vaultRequest = 0;
  const vaultBytes = fetch('/vault-open.wav')
    .then(response => response.ok ? response.arrayBuffer() : null)
    .catch(() => null);
  try {
    const saved = JSON.parse(localStorage.getItem('creator-studio-audio'));
    if (typeof saved?.volume === 'number') volume = Math.max(0, Math.min(1, saved.volume));
    enabled = saved?.enabled === true;
  } catch {}

  function refresh() {
    const audible = enabled && volume > 0;
    button.setAttribute('aria-label', audible ? 'Slå lyd fra' : 'Slå lyd til');
    button.setAttribute('aria-pressed', String(audible));
    slider.value = audible ? Math.round(volume * 100) : 0;
    level.textContent = slider.value + ' %';
    if (master) master.gain.setTargetAtTime(audible ? volume : 0, context.currentTime, 0.015);
    try { localStorage.setItem('creator-studio-audio', JSON.stringify({enabled, volume})); }
    catch {}
  }

  function play(effect, delay = 0) {
    if (!enabled || !volume) return;
    try {
      if (!context) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        context = new Audio();
        master = context.createGain();
        master.gain.value = volume;
        master.connect(context.destination);
      }
      if (context.state === 'suspended') context.resume().catch(() => {});
      effect(context.currentTime + 0.015 + delay);
    } catch {}
  }

  function tone(at, frequency, duration, gain, type = 'sine', end = frequency) {
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, at);
    oscillator.frequency.exponentialRampToValueAtTime(end, at + duration);
    envelope.gain.setValueAtTime(0.001, at);
    envelope.gain.exponentialRampToValueAtTime(gain, at + 0.012);
    envelope.gain.exponentialRampToValueAtTime(0.001, at + duration);
    oscillator.connect(envelope).connect(master);
    oscillator.start(at);
    oscillator.stop(at + duration);
  }

  function metal(at, duration, frequency, gain, resonance, attack = 0.012) {
    if (!noiseBuffer) {
      noiseBuffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const samples = noiseBuffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    const noise = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const envelope = context.createGain();
    noise.buffer = noiseBuffer;
    filter.type = 'bandpass';
    filter.Q.value = 1.2;
    filter.frequency.setValueAtTime(frequency, at);
    filter.frequency.exponentialRampToValueAtTime(resonance, at + duration);
    envelope.gain.setValueAtTime(0.001, at);
    envelope.gain.exponentialRampToValueAtTime(gain, at + attack);
    envelope.gain.exponentialRampToValueAtTime(0.001, at + duration);
    noise.connect(filter).connect(envelope).connect(master);
    noise.start(at);
    noise.stop(at + duration);
  }

  function bolt(at, weight) {
    metal(at, 0.055, 3100, 0.29 * weight, 1850, 0.002);
    metal(at + 0.008, 0.19, 550, 0.39 * weight, 270, 0.004);
    tone(at, 115, 0.13, 0.16 * weight, 'triangle', 63);
  }

  function bank(open) {
    const request = ++vaultRequest;
    if (vaultOpening) {
      vaultOpening.stop();
      vaultOpening = null;
    }
    if (open) {
      play(async () => {
        try {
          const bytes = await vaultBytes;
          if (bytes) vaultBuffer ||= await context.decodeAudioData(bytes.slice(0));
        } catch {}
        if (request !== vaultRequest || !enabled || !volume) return;
        if (!vaultBuffer) {
          synthesizedBank(true);
          return;
        }
        const source = context.createBufferSource();
        source.buffer = vaultBuffer;
        source.connect(master);
        vaultOpening = source;
        source.onended = () => { if (vaultOpening === source) vaultOpening = null; };
        source.start();
      });
    } else {
      synthesizedBank(false);
    }
  }

  function synthesizedBank(open) {
    play(at => {
      if (open) {
        // The lock ratchets, the bolts pull back, then the door swings.
        for (const offset of [0, 0.071, 0.132, 0.218]) bolt(at + offset, 0.44);
        bolt(at + 0.33, 1.6);
        tone(at + 0.33, 77, 0.7, 0.62, 'triangle', 38);
        metal(at + 0.36, 0.66, 195, 0.66, 83, 0.032);
        metal(at + 0.36, 0.2, 1180, 0.24, 465, 0.024);
        metal(at + 0.49, 0.78, 280, 0.57, 125, 0.11);
        metal(at + 0.56, 0.38, 820, 0.15, 450, 0.048);
        bolt(at + 1.02, 0.47);
      } else {
        // The hinge rolls into a heavy impact and the bolts snap shut.
        metal(at, 0.46, 205, 0.38, 390, 0.086);
        metal(at + 0.12, 0.29, 500, 0.17, 880, 0.052);
        const impact = at + 0.43;
        metal(impact, 0.58, 210, 0.94, 82, 0.002);
        metal(impact + 0.06, 0.64, 112, 0.46, 64, 0.027);
        metal(impact, 0.14, 2250, 0.36, 620, 0.002);
        tone(impact, 92, 0.68, 0.72, 'triangle', 32);
        bolt(impact + 0.11, 0.78);
        bolt(impact + 0.24, 0.56);
      }
    });
  }

  function complete(full) {
    play(at => {
      const notes = full ? [523, 659, 784, 1047, 1319] : [659, 988];
      notes.forEach((note, i) => tone(at + i * 0.075, note, full ? 0.36 : 0.19, full ? 0.22 : 0.17, 'triangle'));
      if (full) {
        tone(at + 0.3, 262, 0.44, 0.26, 'triangle');
        tone(at + 0.34, 1568, 0.38, 0.14);
      }
    });
  }

  function mood(stage, delay = 0) {
    if (!enabled || !volume) return;
    const melodies = [[170, 125], [320, 248], [392, 494], [494, 659], [659, 784, 988], [784, 1047, 1319]];
    play(at => melodies[stage].forEach((note, i) => tone(at + i * 0.07, note, 0.17, 0.14, stage === 0 ? 'triangle' : 'sine')), delay);

  }

  function showPanel(open) {
    panel.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
  }

  button.addEventListener('click', () => {
    enabled = !(enabled && volume > 0);
    if (enabled && !volume) volume = 0.55;
    refresh();
    showPanel(true);
    if (enabled) play(at => tone(at, 784, 0.14, 0.12));
  });
  slider.addEventListener('input', () => {
    volume = Number(slider.value) / 100;
    enabled = volume > 0;
    refresh();
  });
  slider.addEventListener('change', () => play(at => tone(at, 784, 0.14, 0.12)));
  document.addEventListener('pointerdown', event => {
    if (!event.target.closest('#soundControl')) showPanel(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || panel.hidden) return;
    showPanel(false);
    if (event.target.closest('#soundControl')) button.focus();
  });
  refresh();
  return {bank, complete, mood, getVolume: () => enabled ? volume : 0};
})();
