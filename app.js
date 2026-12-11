import { dibujarPagina } from './pagina.js';
import { juzgar } from './juez.js';
import { guardar, iniciarMuro } from './db.js';
import { silbido, golpe, efecto, vida } from './sonido.js';
import { decir, precargar } from './voz.js';
import { PODERES } from './poderes.js';
import { darVida, vivir } from './vida.js';
import { COSAS, trazosDe } from './cosas.js';

const { Engine, Bodies, Body, Composite } = Matter;
const $ = (id) => document.getElementById(id);
const escenario = $('escenario');
const lienzo = $('lienzo');
const ctx = lienzo.getContext('2d');
const dpr = Math.min(window.devicePixelRatio || 1, 2);

const GROSOR = 9;
const PASO = 1000 / 60;

let W, H, arriba, lado;
let engine, imagen, cuadros = [], rotos = 0;
let numeroPagina = 0;
let trazos = [];       // lo que se está dibujando
let trazando = false;
let color = '#ff3d1f';
let partes = [];       // capturas de la web actual, de arriba hacia abajo (vacío = página inventada)
let parte = 0;
let conocidas = [];    // webs conocidas para sortear
let proyectiles = [];  // dibujos que ya cobraron peso
let rayos = [];
let vivos = [];        // dibujos que cobraron vida
let fogonazo = null;
let demo = true;
let turno = 0;         // cambia al reiniciar, para descartar respuestas viejas

function nuevaPagina() {
  turno++;
  W = lienzo.clientWidth;
  H = lienzo.clientHeight;
  lienzo.width = W * dpr;
  lienzo.height = H * dpr;
  arriba = Math.round(H * 0.24);
  engine = Engine.create();
  engine.gravity.y = 1.4;
  imagen = partes[parte] ? recortar(partes[parte], W, H - arriba) : dibujarPagina(numeroPagina, W, H - arriba, dpr);
  $('nueva').textContent = parte < partes.length - 1 ? 'Seguir bajando ↓' : 'Otra página';

  lado = Math.max(18, Math.min(30, W / 17));
  const columnas = Math.round(W / lado);
  const filas = Math.round((H - arriba) / lado);
  const cw = W / columnas;
  const ch = (H - arriba) / filas;
  cuadros = [];
  for (let f = 0; f < filas; f++) {
    for (let c = 0; c < columnas; c++) {
      const cuerpo = Bodies.rectangle((c + 0.5) * cw, arriba + (f + 0.5) * ch, cw, ch, { friction: 0.3 });
      // Se crea dinámico y luego se fija, para que recupere su masa al soltarlo.
      Body.setStatic(cuerpo, true);
      cuadros.push({ cuerpo, sx: c * cw, sy: f * ch, w: cw, h: ch, suelto: false, fuera: false });
    }
  }
  Composite.add(engine.world, cuadros.map((q) => q.cuerpo));
  rotos = 0;
  proyectiles = [];
  rayos = [];
  vivos = [];
  fogonazo = null;
  trazos = [];
  $('resultado').hidden = true;
  botones();
}

// Ajusta la captura al ancho del juego, mostrando la parte de arriba.
function recortar(img, ancho, alto) {
  const c = document.createElement('canvas');
  c.width = Math.round(ancho * dpr);
  c.height = Math.round(alto * dpr);
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, c.width, c.height);
  const escala = Math.max(c.width / img.naturalWidth, c.height / img.naturalHeight);
  g.drawImage(img, (c.width - img.naturalWidth * escala) / 2, 0, img.naturalWidth * escala, img.naturalHeight * escala);
  return c;
}

function cargarImagen(src) {
  return new Promise((ok, mal) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = mal;
    img.src = src;
  });
}

// Sortea una web conocida distinta de la anterior y carga sus partes.
let ultima = null;
async function sortear() {
  const otras = conocidas.filter((c) => c !== ultima);
  if (!otras.length) return false;
  ultima = otras[Math.floor(Math.random() * otras.length)];
  try {
    partes = await Promise.all(ultima.partes.map(cargarImagen));
    parte = 0;
    return true;
  } catch {
    return false;
  }
}

async function cargarConocidas() {
  try {
    conocidas = (await import('./conocidas.js')).CONOCIDAS;
    await sortear();
  } catch {
    // Sin lista de webs conocidas se usan las páginas inventadas.
  }
}

// Las armas (armas.js) atacan por aquí. `usar` recibe el mismo juego que los poderes.
window.juego = {
  atacar(usar, centro) {
    jugar();
    trazos = [];
    botones();
    $('resultado').hidden = true;
    usarPoder({ usar }, centro);
  },
  porcentaje: () => Math.round((rotos / cuadros.length) * 100),
  // Para la pantalla grande (pantalla.js).
  empezar: () => jugar(),
  async otraPagina() {
    // En la pantalla grande cada vez toca una web distinta.
    if (!(await sortear())) partes = [];
    nuevaPagina();
  },
  // `dibujo` viene como en la base: trazos de puntos [x, y] en una caja de 100x100.
  lanzar(dibujo, veredicto) {
    // Chicos y en cualquier parte, para que se necesiten entre varios.
    const lado = Math.max(W * 0.2, 70);
    const izquierda = Math.random() * (W - lado);
    trazos = dibujo.filter((t) => Array.isArray(t) && t.length).map((t) => Object.assign(
      t.map(([x, y]) => ({ x: izquierda + (x / 100) * lado, y: H * 0.1 + (y / 100) * lado })),
      { color: '#ff3d1f' },
    ));
    // `icono` marca que ya viene juzgado: no se vuelve a guardar.
    soltarDibujo({ ...veredicto, icono: true });
  },
};

function botones() {
  const vacio = demo || !trazos.length;
  $('soltar').disabled = vacio;
  $('deshacer').disabled = vacio;
}

// Sale de la portada y pasa a modo juego.
function jugar() {
  if (!demo) return;
  demo = false;
  document.body.classList.add('jugando');
  nuevaPagina();
  $('pista').textContent = 'Dibuja lo que quieras y toca ¡Soltar!';
}

function soltarCuadro(q, vx, vy) {
  if (q.suelto) return;
  q.suelto = true;
  rotos++;
  Body.setStatic(q.cuerpo, false);
  Body.setVelocity(q.cuerpo, { x: vx, y: vy });
  Body.setAngularVelocity(q.cuerpo, (Math.random() - 0.5) * 0.5);
}

function limites(lista) {
  const xs = lista.flat().map((p) => p.x);
  const ys = lista.flat().map((p) => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  return { x0, y0, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
}

// Convierte los trazos en un cuerpo físico hecho de círculos.
// `listo` es la reacción ya preparada de una cosa prehecha; sin ella, opina la IA.
function soltarDibujo(listo) {
  if (!trazos.length) return;
  const caja = limites(trazos);
  const tam = Math.max(caja.w, caja.h);
  const escala = tam > W * 0.6 ? (W * 0.6) / tam : tam < 60 ? 60 / Math.max(tam, 20) : 1;
  const final = Math.max(tam * escala, 30);
  const x = Math.min(Math.max(caja.cx, final / 2), W - final / 2);
  const y = -final / 2;
  const lineas = trazos.map((t) => Object.assign(t.map((p) => ({
    x: x + (p.x - caja.cx) * escala,
    y: y + (p.y - caja.cy) * escala,
  })), { color: t.color }));
  const original = trazos;
  trazos = [];
  botones();

  const puntos = [];
  for (const linea of lineas) {
    let ultimo = null;
    for (const p of linea) {
      if (!ultimo || Math.hypot(p.x - ultimo.x, p.y - ultimo.y) > 11) {
        puntos.push(p);
        ultimo = p;
      }
    }
  }
  const salto = Math.max(1, Math.ceil(puntos.length / 70));
  const partes = puntos.filter((_, i) => i % salto === 0)
    .map((p) => Bodies.circle(p.x, p.y, GROSOR, { density: 0.03 }));
  const cuerpo = partes.length > 1 ? Body.create({ parts: partes, frictionAir: 0.005 }) : partes[0];
  const centro = { ...cuerpo.position };
  Body.setVelocity(cuerpo, { x: 0, y: 11 });
  Body.setAngularVelocity(cuerpo, (Math.random() - 0.5) * 0.06);
  Composite.add(engine.world, cuerpo);

  const proyectil = {
    cuerpo,
    lineas: lineas.map((l) => Object.assign(l.map((p) => ({ x: p.x - centro.x, y: p.y - centro.y })), { color: l.color })),
    tam: final,
    edad: 0,
    impacto: false,
    rotosAntes: rotos,
  };
  proyectiles.push(proyectil);

  if (!demo) {
    silbido();
    $('resultado').hidden = true;
    $('pista').textContent = '¡Ahí va!';
    const deEsteTurno = turno;
    const veredicto = listo ? Promise.resolve(listo) : juzgar(original);
    veredicto.then((v) => precargar(v.grito));
    setTimeout(() => terminar(veredicto, original, proyectil, deEsteTurno), 900);
  }
}

function usarPoder(poder, centro) {
  const deEsteTurno = turno;
  const tras = (ms, hacer) => setTimeout(() => deEsteTurno === turno && hacer(), ms);
  poder.usar({
    cuadros, W, H, arriba, centro,
    soltar: soltarCuadro,
    tras,
    rayo: (puntos, color = '#ffd60a') => { rayos.push({ puntos, color, hasta: performance.now() + 380 }); temblar(); golpe(90); },
    destello: (color) => { fogonazo = { color, desde: performance.now() }; temblar(); golpe(220); },
  });
}

async function terminar(veredicto, dibujo, proyectil, deEsteTurno) {
  $('pista').textContent = 'La IA está mirando tu dibujo…';
  const { objeto, grito, comentario, poder, movimiento, icono: esListo } = await veredicto;
  if (deEsteTurno !== turno) return;
  gritar(grito);
  decir(grito);
  const elegido = PODERES[poder];
  if (elegido) {
    $('pista').textContent = `Poder: ${elegido.nombre}`;
    efecto(poder);
    usarPoder(elegido, proyectil.golpeEn || { x: W / 2, y: (H + arriba) / 2 });
    await new Promise((ok) => setTimeout(ok, 1500));
    if (deEsteTurno !== turno) return;
  }
  if (movimiento) {
    // El dibujo caído se levanta y sigue destruyendo.
    proyectiles = proyectiles.filter((p) => p !== proyectil);
    Composite.remove(engine.world, proyectil.cuerpo);
    const vivo = darVida(movimiento, proyectil);
    vida(movimiento);
    vivos.push(vivo);
    $('pista').textContent = `${vivo.frase}…`;
    await new Promise((ok) => setTimeout(ok, 3100));
    if (deEsteTurno !== turno) return;
  }
  const porcentaje = Math.round((rotos / cuadros.length) * 100);
  $('porcentaje').textContent = porcentaje;
  $('frase').textContent = objeto ? `La destruiste con ${objeto}` : 'de la página destruida';
  $('comentario').textContent = comentario || '';
  $('poder').textContent = elegido ? elegido.nombre : '';
  $('seguir').hidden = porcentaje >= 95;
  // Si ya está dibujando de nuevo, no se le tapa la pantalla.
  $('resultado').hidden = trazos.length > 0;
  $('pista').textContent = 'Dibuja otra cosa';
  // Al muro y al ranking va el daño de este dibujo, no el acumulado.
  const dano = Math.round(((rotos - proyectil.rotosAntes) / cuadros.length) * 100);
  // Las cosas prehechas no compiten, y lo que la IA no pudo revisar no se publica.
  if (!esListo && objeto) guardar({ objeto, porcentaje: dano, dibujo });
}

function gritar(texto) {
  const g = $('grito');
  g.textContent = texto;
  g.classList.remove('activo');
  void g.offsetWidth;
  g.classList.add('activo');
}

function temblar() {
  escenario.classList.remove('temblor');
  void escenario.offsetWidth;
  escenario.classList.add('temblor');
  navigator.vibrate?.(120);
}

function romper() {
  for (const p of proyectiles) {
    p.edad += PASO;
    if (p.edad > 1700) {
      // Deja de chocar y se va al vacío, para que se vea el hoyo.
      for (const parte of p.cuerpo.parts) parte.collisionFilter.mask = 0;
      continue;
    }
    const partes = p.cuerpo.parts.length > 1 ? p.cuerpo.parts.slice(1) : p.cuerpo.parts;
    const v = p.cuerpo.velocity;
    for (const q of cuadros) {
      if (q.suelto) continue;
      const pos = q.cuerpo.position;
      // Lo que queda dentro del dibujo también se rompe, para que no se atasque.
      const dentro = p.impacto && Math.hypot(pos.x - p.cuerpo.position.x, pos.y - p.cuerpo.position.y - v.y * 2) < p.tam * 0.42;
      const toca = dentro || partes.some((c) =>
        Math.abs(c.position.x - pos.x) < q.w / 2 + GROSOR + 3 &&
        Math.abs(c.position.y + v.y - pos.y) < q.h / 2 + GROSOR + 3);
      if (!toca) continue;
      if (!p.impacto) {
        p.impacto = true;
        p.golpeEn = { ...pos };
        explotar(pos, p.tam);
      }
      soltarCuadro(q, (Math.random() - 0.5) * 7, v.y * 0.4);
    }
  }
}

// El golpe: mientras más grande el dibujo, más grande el cráter.
function explotar(centro, tam) {
  golpe(tam);
  const radio = 25 + tam * 0.5;
  for (const q of cuadros) {
    const dx = q.cuerpo.position.x - centro.x;
    const dy = q.cuerpo.position.y - centro.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < radio * (0.75 + Math.random() * 0.5)) {
      soltarCuadro(q, (dx / d) * 11 * Math.random() + dx / d, (dy / d) * 8 - 5 * Math.random());
    }
  }
  temblar();
}

function pintarLineas(lineas) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const trazar = (l, ancho, tono) => {
    ctx.lineWidth = ancho;
    ctx.strokeStyle = tono;
    ctx.beginPath();
    ctx.moveTo(l[0].x, l[0].y);
    for (const p of l) ctx.lineTo(p.x, p.y);
    ctx.stroke();
  };
  // Primero todos los bordes, después los colores. El negro lleva borde blanco.
  for (const l of lineas) trazar(l, GROSOR * 2 + 6, l.color === '#17120e' ? '#fff6e5' : '#17120e');
  for (const l of lineas) trazar(l, GROSOR * 2 - 2, l.color || '#ff3d1f');
}

function pintar() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  for (const q of cuadros) {
    if (q.fuera) continue;
    const { x, y } = q.cuerpo.position;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(q.cuerpo.angle);
    ctx.drawImage(imagen, q.sx * dpr, q.sy * dpr, q.w * dpr, q.h * dpr,
      -q.w / 2, -q.h / 2, q.w + 0.6, q.h + 0.6);
    ctx.restore();
    if (q.tinte) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(q.cuerpo.angle);
      ctx.fillStyle = q.tinte;
      ctx.fillRect(-q.w / 2, -q.h / 2, q.w + 0.6, q.h + 0.6);
      ctx.restore();
    }
  }
  for (const p of proyectiles) {
    ctx.save();
    ctx.translate(p.cuerpo.position.x, p.cuerpo.position.y);
    ctx.rotate(p.cuerpo.angle);
    pintarLineas(p.lineas);
    ctx.restore();
  }
  for (const v of vivos) {
    if (!v.pose) continue;
    ctx.save();
    ctx.translate(v.pose.x, v.pose.y);
    ctx.rotate(v.pose.giro);
    ctx.scale(v.pose.espejo ? -v.pose.escala : v.pose.escala, v.pose.escala);
    pintarLineas(v.lineas);
    ctx.restore();
  }
  const ahora = performance.now();
  rayos = rayos.filter((r) => r.hasta > ahora);
  for (const r of rayos) {
    for (const [ancho, color] of [[16, r.color], [5, '#fff']]) {
      ctx.lineWidth = ancho;
      ctx.strokeStyle = color;
      ctx.beginPath();
      r.puntos.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.stroke();
    }
  }
  if (fogonazo && ahora - fogonazo.desde < 300) {
    ctx.globalAlpha = 0.8 * (1 - (ahora - fogonazo.desde) / 300);
    ctx.fillStyle = fogonazo.color;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
  }
  if (trazos.length) {
    // Mientras dibujas, la página se aclara como una hoja de papel.
    if (!demo) {
      ctx.fillStyle = '#fff6e5b3';
      ctx.fillRect(0, 0, W, H);
    }
    pintarLineas(trazos);
  }
}

let antes = performance.now();
let acumulado = 0;
function cuadro(ahora) {
  acumulado += Math.min(ahora - antes, 100);
  antes = ahora;
  while (acumulado >= PASO) {
    romper();
    vivos = vivos.filter((v) => vivir(v, { W, H, arriba, cuadros, soltar: soltarCuadro }));
    Engine.update(engine, PASO);
    acumulado -= PASO;
  }
  for (const q of cuadros) {
    if (q.suelto && !q.fuera && q.cuerpo.position.y > H + 60) {
      q.fuera = true;
      Composite.remove(engine.world, q.cuerpo);
    }
  }
  proyectiles = proyectiles.filter((p) => {
    if (p.cuerpo.position.y < H + p.tam) return true;
    Composite.remove(engine.world, p.cuerpo);
    return false;
  });
  pintar();
  requestAnimationFrame(cuadro);
}

function posicion(e) {
  const r = lienzo.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}

lienzo.addEventListener('pointerdown', (e) => {
  jugar();
  trazando = true;
  lienzo.setPointerCapture(e.pointerId);
  $('resultado').hidden = true;
  trazos.push(Object.assign([posicion(e)], { color }));
  botones();
  $('pista').textContent = 'Sigue dibujando… y toca ¡Soltar!';
});

lienzo.addEventListener('pointermove', (e) => {
  if (trazando) trazos.at(-1).push(posicion(e));
});

function finTrazo() {
  trazando = false;
}
lienzo.addEventListener('pointerup', finTrazo);
lienzo.addEventListener('pointercancel', finTrazo);

$('soltar').addEventListener('click', () => soltarDibujo());
for (const cosa of COSAS) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = cosa.icono;
  b.setAttribute('aria-label', `Lanzar ${cosa.objeto}`);
  b.addEventListener('click', () => {
    jugar();
    trazos = trazosDe(cosa, W * (0.3 + Math.random() * 0.4), H * 0.35, W * 0.22);
    soltarDibujo(cosa);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  $('cosas').append(b);
}
$('deshacer').addEventListener('click', () => {
  trazos.pop();
  botones();
});
$('colores').addEventListener('click', (e) => {
  const elegido = e.target.dataset.color;
  if (!elegido) return;
  color = elegido;
  for (const b of $('colores').children) b.setAttribute('aria-pressed', b === e.target);
  jugar();
});
window.addEventListener('pagina-propia', (e) => {
  partes = e.detail.imagenes || [e.detail.imagen];
  parte = 0;
  jugar();
  nuevaPagina();
  $('pista').textContent = 'Esa es tu página. Dibuja con qué destruirla';
  escenario.scrollIntoView({ behavior: 'smooth', block: 'center' });
});

$('seguir').addEventListener('click', () => { $('resultado').hidden = true; });
$('nueva').addEventListener('click', async () => {
  if (parte < partes.length - 1) parte++;
  else if (!(await sortear())) {
    numeroPagina++;
    partes = [];
  }
  nuevaPagina();
  $('pista').textContent = 'Dibuja lo que quieras y toca ¡Soltar!';
});

// Portada: un gato se dibuja solo, cae y rompe la página.
function gato() {
  const r = Math.min(W * 0.2, H * 0.14);
  const cx = W / 2;
  const cy = arriba * 0.5 + r * 0.7;
  const p = (x, y) => ({ x: cx + x * r, y: cy + y * r });
  const circulo = (x, y, rad) => Array.from({ length: 33 }, (_, i) => {
    const a = (i / 32) * Math.PI * 2;
    return p(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
  });
  const recta = (...v) => v.slice(1).flatMap((b, i) =>
    Array.from({ length: 8 }, (_, k) => p(v[i][0] + ((b[0] - v[i][0]) * k) / 7, v[i][1] + ((b[1] - v[i][1]) * k) / 7)));
  return [
    circulo(0, 0, 1),
    recta([-0.85, -0.5], [-0.8, -1.35], [-0.3, -0.95]),
    recta([0.3, -0.95], [0.8, -1.35], [0.85, -0.5]),
    circulo(-0.35, -0.2, 0.1),
    circulo(0.35, -0.2, 0.1),
    recta([-0.35, 0.35], [0, 0.55], [0.35, 0.35]),
    recta([-1.35, 0.05], [-0.55, 0.2]),
    recta([0.55, 0.2], [1.35, 0.05]),
  ];
}

async function portada() {
  const deEsteTurno = turno;
  const lineas = gato();
  const pausa = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const sigue = () => demo && turno === deEsteTurno;
  for (const linea of lineas) {
    if (!sigue()) return;
    trazos.push([linea[0]]);
    for (let i = 1; i < linea.length; i += 3) {
      await pausa(16);
      if (!sigue()) return;
      trazos.at(-1).push(...linea.slice(i, i + 3));
    }
  }
  await pausa(200);
  if (!sigue()) return;
  soltarDibujo();
  await pausa(750);
  if (!sigue()) return;
  gritar('¡UN GATO!');
  $('pista').textContent = 'Ahora tú: dibuja con el dedo';
  await pausa(4000);
  if (!sigue()) return;
  nuevaPagina();
  portada();
}

await Promise.race([Promise.all([document.fonts.ready, cargarConocidas()]), new Promise((ok) => setTimeout(ok, 1500))]);
nuevaPagina();
window.juego.listo = true;
requestAnimationFrame(cuadro);
portada();
iniciarMuro();

// Si el lienzo cambia de tamaño, se rehace; si no, se vería estirado y corrido.
new ResizeObserver(() => {
  if (Math.abs(lienzo.clientWidth - W) < 3 && Math.abs(lienzo.clientHeight - H) < 3) return;
  nuevaPagina();
  if (demo) portada();
}).observe(lienzo);
