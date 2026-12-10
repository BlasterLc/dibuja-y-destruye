// Sonidos del juego con Web Audio: muestras hechas con ElevenLabs más refuerzos sintetizados.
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
    // Deja todo decodificado de antes, para que nada llegue tarde.
    Object.keys(muestras).forEach(cargar);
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
  // Los rayos llaman varias veces seguidas; la muestra no se amontona.
  if (t - ultimoGolpe > 0.35) {
    ultimoGolpe = t;
    tocar('golpe', 0.5 + fuerza * 0.5, 1.25 - fuerza * 0.4);
  }
  tono('sine', 160 - fuerza * 70, 30, t, 0.5 + fuerza * 0.5, 0.25 + fuerza * 0.4);
  soplido('lowpass', 900, t, 0.5 + fuerza * 0.4, 0.2 + fuerza * 0.3);
  // Pedacitos que saltan.
  const pedazos = Math.round(8 + fuerza * 16);
  for (let i = 0; i < pedazos; i++) {
    const cuando = t + 0.03 + Math.random() * (0.3 + fuerza * 0.4);
    soplido('highpass', 2500 + Math.random() * 3500, cuando, 0.08 + Math.random() * 0.15, 0.03 + Math.random() * 0.06);
  }
}

// Las muestras se bajan al entrar y se decodifican con el primer toque.
const muestras = {};
const listas = {};
let ultimoGolpe = -1;
for (const nombre of ['golpe', 'explosion', 'fuego', 'hielo', 'rayo', 'ola', 'zarpazo', 'aplastar',
  'camina', 'vuela', 'rebota', 'salta']) {
  muestras[nombre] = fetch(`./sonidos/${nombre}.mp3`)
    .then((r) => (r.ok ? r.arrayBuffer() : null))
    .catch(() => null);
}

function cargar(nombre) {
  listas[nombre] ||= muestras[nombre]?.then((bytes) => bytes && ac.decodeAudioData(bytes.slice(0)))
    .catch(() => null);
  return listas[nombre];
}

// Sube cada audio hasta el mismo volumen, porque vienen disparejos.
function nivel(audio) {
  const datos = audio.getChannelData(0);
  let pico = 0.01;
  for (let i = 0; i < datos.length; i += 4) pico = Math.max(pico, Math.abs(datos[i]));
  return Math.min(1 / pico, 5);
}

function fuenteDe(audio, volumen, velocidad = 1) {
  const fuente = ac.createBufferSource();
  fuente.buffer = audio;
  fuente.playbackRate.value = velocidad;
  const g = ac.createGain();
  g.gain.value = volumen * nivel(audio);
  fuente.connect(g);
  return { fuente, g };
}

async function tocar(nombre, volumen = 1, velocidad = 1) {
  if (ac?.state !== 'running') return;
  const audio = await cargar(nombre);
  if (!audio) return;
  const { fuente, g } = fuenteDe(audio, volumen, velocidad);
  g.connect(salida);
  fuente.start();
}

// El ataque de cada poder: explosion, fuego, hielo, rayo, ola, zarpazo o aplastar.
export function efecto(poder) {
  return tocar(poder, 1.2);
}

// El dibujo cobra vida: camina, vuela, rebota o salta.
export function vida(movimiento) {
  return tocar(muestras[movimiento] ? movimiento : 'salta', 0.9);
}

// La voz, con graves, brillo y eco de locutor de arcade.
export async function vocear(bytes) {
  if (ac?.state !== 'running') return;
  const audio = await ac.decodeAudioData(bytes);
  const { fuente, g } = fuenteDe(audio, 1.5, 0.96);
  const filtro = (tipo, hz, db) => {
    const f = ac.createBiquadFilter();
    f.type = tipo;
    f.frequency.value = hz;
    f.gain.value = db;
    return f;
  };
  const voz = g.connect(filtro('lowshelf', 200, 6)).connect(filtro('peaking', 3000, 5));
  voz.connect(salida);
  const eco = ac.createDelay();
  eco.delayTime.value = 0.13;
  const repite = ac.createGain();
  repite.gain.value = 0.32;
  const mezcla = ac.createGain();
  mezcla.gain.value = 0.35;
  voz.connect(eco);
  eco.connect(repite).connect(eco);
  eco.connect(mezcla).connect(salida);
  fuente.start();
}

// Ruidos de las armas chistosas.
export function arma(nombre) {
  if (ac?.state !== 'running') return;
  const t = ac.currentTime;
  if (nombre === 'chancla') {
    // ¡Plas! y un resorte.
    soplido('bandpass', 1800, t, 1.6, 0.09);
    soplido('lowpass', 500, t, 1, 0.15);
    tono('square', 180, 620, t + 0.1, 0.18, 0.12);
    tono('square', 620, 140, t + 0.22, 0.14, 0.2);
  } else if (nombre === 'paloma') {
    // Cu-cuuu, y el silbido de lo que cae.
    tono('triangle', 620, 480, t, 0.4, 0.13);
    tono('triangle', 560, 380, t + 0.18, 0.45, 0.28);
    tono('sine', 1500, 350, t + 0.52, 0.18, 0.36);
  } else if (nombre === 'plaf') {
    soplido('lowpass', 700, t, 1.4, 0.25);
    tono('sawtooth', 220, 45, t, 0.35, 0.28);
  } else if (nombre === 'ovni') {
    for (let i = 0; i < 12; i++) tono('sine', i % 2 ? 950 : 600, i % 2 ? 600 : 950, t + i * 0.11, 0.2, 0.13);
  }
}
