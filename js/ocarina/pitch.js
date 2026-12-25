// Reconnaissance de la note jouée au micro (algorithme YIN, simplifié).
// detectPitch() est « pure » (testable sans navigateur) ; startListening() gère le micro.

const NAMES = ['Do', 'Do♯', 'Ré', 'Ré♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'];

// Renvoie la fréquence fondamentale (Hz) d'un extrait sonore, ou null s'il n'y a pas de note nette.
// min/max : fréquences cherchées. Un ocarina alto en Do sonne d'environ 440 Hz (La grave) à 1400 Hz (Fa aigu).
export function detectPitch(buffer, sampleRate, { min = 200, max = 2000, threshold = 0.15, minRms = 0.01 } = {}) {
  let rms = 0;
  for (let i = 0; i < buffer.length; i++) rms += buffer[i] * buffer[i];
  rms = Math.sqrt(rms / buffer.length);
  if (rms < minRms) return null; // trop faible : silence ou bruit de fond

  const tauMin = Math.floor(sampleRate / max);
  const tauMax = Math.min(Math.floor(sampleRate / min), Math.floor(buffer.length / 2));
  const size = buffer.length - tauMax;
  const diff = new Float32Array(tauMax + 1);
  for (let tau = 1; tau <= tauMax; tau++) {
    let sum = 0;
    for (let i = 0; i < size; i++) {
      const d = buffer[i] - buffer[i + tau];
      sum += d * d;
    }
    diff[tau] = sum;
  }
  // Différence normalisée cumulée : le premier creux sous le seuil donne la période.
  const cmnd = new Float32Array(tauMax + 1);
  cmnd[0] = 1;
  let running = 0;
  for (let tau = 1; tau <= tauMax; tau++) {
    running += diff[tau];
    cmnd[tau] = running === 0 ? 1 : (diff[tau] * tau) / running;
  }
  let tau = -1;
  for (let t = tauMin; t <= tauMax; t++) {
    if (cmnd[t] < threshold) {
      while (t + 1 <= tauMax && cmnd[t + 1] < cmnd[t]) t++;
      tau = t;
      break;
    }
  }
  if (tau === -1) return null;
  // Interpolation parabolique pour plus de précision.
  const a = cmnd[tau - 1] ?? cmnd[tau];
  const b = cmnd[tau];
  const c = cmnd[tau + 1] ?? cmnd[tau];
  const shift = (a - c) / (2 * (a - 2 * b + c) || 1);
  return sampleRate / (tau + (Number.isFinite(shift) ? shift : 0));
}

// Fréquence -> { midi, cents, name, octave } (cents : écart à la note la plus proche, de -50 à +50).
export function describeFrequency(freq) {
  const exact = 69 + 12 * Math.log2(freq / 440);
  const midi = Math.round(exact);
  return { midi, cents: Math.round((exact - midi) * 100), name: NAMES[((midi % 12) + 12) % 12], octave: Math.floor(midi / 12) - 1 };
}

export const micSupported = () => Boolean(navigator.mediaDevices?.getUserMedia) && window.isSecureContext;

// Écoute le micro et appelle onPitch({ freq, midi, cents, name, octave }) ou onPitch(null) environ 30 fois par seconde.
// Renvoie une fonction stop() qui coupe le micro (le voyant du navigateur s'éteint).
export async function startListening(onPitch) {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  });
  const ac = new (window.AudioContext || window.webkitAudioContext)();
  if (ac.state === 'suspended') await ac.resume();
  const source = ac.createMediaStreamSource(stream);
  const analyser = ac.createAnalyser();
  analyser.fftSize = 2048;
  source.connect(analyser);
  const buffer = new Float32Array(analyser.fftSize);
  let running = true;
  let timer = null;

  const tick = () => {
    if (!running) return;
    analyser.getFloatTimeDomainData(buffer);
    const freq = detectPitch(buffer, ac.sampleRate);
    onPitch(freq ? { freq, ...describeFrequency(freq) } : null);
    timer = setTimeout(tick, 33);
  };
  tick();

  return function stop() {
    running = false;
    clearTimeout(timer);
    stream.getTracks().forEach((track) => track.stop());
    ac.close().catch(() => {});
  };
}
