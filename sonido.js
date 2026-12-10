// Efectos de sonido generados en el navegador con Web Audio, sin archivos.
let ac, salida, ruido;

// El navegador solo permite audio después de un toque; por eso la portada es muda.
function preparar() {
  const Contexto = window.AudioContext || window.webkitAudioContext;
  if (!Contexto) return;
  if (!ac) {
    ac = new Contexto();
    salida = ac.createDynamicsCompressor();
    salida.connect(ac.destination);
    ruido = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const datos = ruido.getChannelData(0);
    for (let i = 0; i < datos.length; i++) datos[i] = Math.random() * 2 - 1;
  }
  if (ac.state === 'suspended') ac.resume();
}
for (const evento of ['pointerdown', 'pointerup', 'keydown']) {
  window.addEventListener(evento, preparar, true);
}

function envolvente(t, volumen, duracion) {
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(volumen, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duracion);
  g.connect(salida);
  return g;
}

function tono(tipo, desde, hasta, t, volumen, duracion) {
  const o = ac.createOscillator();
  o.type = tipo;
  o.frequency.setValueAtTime(desde, t);
  o.frequency.exponentialRampToValueAtTime(hasta, t + duracion);
  o.connect(envolvente(t, volumen, duracion));
  o.start(t);
  o.stop(t + duracion);
}

function soplido(filtro, frecuencia, t, volumen, duracion) {
  const fuente = ac.createBufferSource();
  fuente.buffer = ruido;
  const f = ac.createBiquadFilter();
  f.type = filtro;
  f.frequency.value = frecuencia;
  fuente.connect(f).connect(envolvente(t, volumen, duracion));
  fuente.start(t, Math.random() * 0.4, duracion);
}

// El dibujo viene cayendo.
export function silbido() {
  if (ac?.state !== 'running') return;
  tono('sine', 1400, 300, ac.currentTime, 0.12, 0.45);
}

// El golpe: mientras más grande el dibujo (tam en px), más grave y largo.
export function golpe(tam = 120) {
  if (ac?.state !== 'running') return;
  const t = ac.currentTime;
  const fuerza = Math.min(Math.max(tam / 250, 0.2), 1);
  tono('sine', 160 - fuerza * 70, 30, t, 0.5 + fuerza * 0.5, 0.25 + fuerza * 0.4);
  soplido('lowpass', 900, t, 0.5 + fuerza * 0.4, 0.2 + fuerza * 0.3);
  // Pedacitos que saltan.
  const pedazos = Math.round(8 + fuerza * 16);
  for (let i = 0; i < pedazos; i++) {
    const cuando = t + 0.03 + Math.random() * (0.3 + fuerza * 0.4);
    soplido('highpass', 2500 + Math.random() * 3500, cuando, 0.08 + Math.random() * 0.15, 0.03 + Math.random() * 0.06);
  }
}

// Reproduce un audio recibido (la voz) por la misma salida ya desbloqueada.
export async function reproducir(bytes) {
  if (ac?.state !== 'running') return;
  const fuente = ac.createBufferSource();
  fuente.buffer = await ac.decodeAudioData(bytes);
  fuente.connect(salida);
  fuente.start();
}

// Un sonido por poder (generados con ElevenLabs). Se bajan al entrar para que suenen al instante.
const efectos = {};
for (const nombre of ['explosion', 'fuego', 'hielo', 'rayo', 'ola', 'zarpazo', 'aplastar']) {
  efectos[nombre] = fetch(`./sonidos/${nombre}.mp3`)
    .then((r) => (r.ok ? r.arrayBuffer() : null))
    .catch(() => null);
}

export async function efecto(poder) {
  const bytes = await efectos[poder];
  if (bytes) await reproducir(bytes.slice(0));
}
