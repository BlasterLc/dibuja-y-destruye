// Armas: se elige una y se toca (o arrastra) la página. El lápiz vuelve a dibujar.
import { PODERES } from './poderes.js';
import { efecto, arma as sonar } from './sonido.js';

const hoja = document.createElement('link');
hoja.rel = 'stylesheet';
hoja.href = new URL('./armas.css', import.meta.url).href;
document.head.append(hoja);

const escenario = document.getElementById('escenario');
const lienzo = document.getElementById('lienzo');

const azar = (n) => (Math.random() - 0.5) * n;
const lejos = (q, p) => Math.hypot(q.cuerpo.position.x - p.x, q.cuerpo.position.y - p.y);
const cerca = (j, radio) => j.cuadros.filter((q) => !q.suelto && lejos(q, j.centro) < radio);
const atacar = (p, usar) => window.juego?.atacar(usar, p);

// Rompe un círculo, lanzando los pedazos hacia afuera.
function crater(j, radio, fuerza) {
  for (const q of cerca(j, radio)) {
    const d = lejos(q, j.centro) || 1;
    const { x, y } = q.cuerpo.position;
    j.soltar(q, ((x - j.centro.x) / d) * fuerza + azar(3), ((y - j.centro.y) / d) * fuerza - 4);
  }
}

const capa = document.createElement('div');
capa.id = 'capa-armas';
capa.hidden = true;
escenario.append(capa);

// Un emoji animado sobre la página; desaparece al terminar.
function sprite(texto, tam, pasos, ms, opciones = {}) {
  const e = document.createElement('span');
  e.textContent = texto;
  e.style.fontSize = `${tam}px`;
  capa.append(e);
  const marcos = pasos.map(([x, y, giro = 0, escala = 1, opacidad = 1]) => ({
    transform: `translate(${x}px, ${y}px) translate(-50%, -50%) rotate(${giro}deg) scale(${escala})`,
    opacity: opacidad,
  }));
  e.animate(marcos, { duration: ms, fill: 'forwards', ...opciones }).finished
    .then(() => e.remove(), () => e.remove());
  return e;
}

const estallar = ({ x, y }, texto = '💥', tam = 90) =>
  sprite(texto, tam, [[x, y, 0, 0.3], [x, y, 8, 1.2], [x, y, 12, 1.4, 0]], 420);

let ultimaLlama = 0;

const ARMAS = [
  { id: 'lapiz', icono: '✏️', nombre: 'Dibujar' },
  {
    id: 'fuego', icono: '🔥', nombre: 'Lanzallamas', cada: 110,
    usar(p) {
      sprite('🔥', 54, [[p.x, p.y, azar(30), 0.5], [p.x + azar(20), p.y - 50, azar(30), 1.1, 0]], 600);
      if (performance.now() - ultimaLlama > 1300) {
        ultimaLlama = performance.now();
        efecto('fuego');
      }
      atacar(p, (j) => cerca(j, 34).forEach((q) => {
        if (q.tinte) return;
        q.tinte = '#ff7b00cc';
        j.tras(250 + Math.random() * 200, () => {
          q.tinte = '#1a0d05cc';
          j.soltar(q, azar(3), -2);
        });
      }));
    },
  },
  {
    id: 'bomba', icono: '💣', nombre: 'Bomba', cada: 600,
    usar(p) {
      sprite('💣', 52, [[p.x, p.y - 90, 0], [p.x, p.y, -20], [p.x, p.y, 20, 1.2], [p.x, p.y, -20], [p.x, p.y, 0, 1.5]], 650);
      setTimeout(() => {
        estallar(p, '💥', 150);
        efecto('explosion');
        atacar(p, (j) => { j.destello('#fff3b0'); crater(j, j.W * 0.26, 15); });
      }, 650);
    },
  },
  {
    id: 'rayo', icono: '⚡', nombre: 'Rayo', cada: 380,
    usar(p) {
      estallar(p, '⚡', 70);
      efecto('rayo');
      atacar(p, (j) => {
        const puntos = [];
        for (let y = 0; y < p.y; y += 26) puntos.push({ x: p.x + azar(40), y });
        puntos.push(p);
        j.rayo(puntos);
        j.destello('#fff8d0');
        crater(j, 42, 8);
      });
    },
  },
  {
    id: 'chancla', icono: '🩴', nombre: 'Chancla voladora', cada: 450,
    usar(p) {
      const alto = lienzo.clientHeight;
      sprite('🩴', 80, [[-40, alto, 0, 1.6], [p.x * 0.6, p.y - 70, 540, 1.3], [p.x, p.y, 1080, 1]], 420, { easing: 'ease-in' });
      setTimeout(() => {
        sonar('chancla');
        estallar(p, '💢', 80);
        atacar(p, (j) => {
          j.destello('#ffd0c0');
          cerca(j, 60).forEach((q) => j.soltar(q, 8 + azar(6), -5 + azar(6)));
        });
      }, 420);
    },
  },
  {
    id: 'pata', icono: '🦶', nombre: 'Pisotón gigante', cada: 800,
    usar(p) {
      sprite('🦶', 190, [[p.x, -150], [p.x, p.y - 40], [p.x, p.y - 40], [p.x, -200, 0, 1, 0]], 900,
        { easing: 'cubic-bezier(.6, 0, .4, 1)' });
      setTimeout(() => {
        efecto('aplastar');
        atacar(p, (j) => { j.destello('#ffffff'); crater(j, j.W * 0.24, 6); });
      }, 300);
    },
  },
  {
    id: 'paloma', icono: '🐦', nombre: 'Paloma con regalo', cada: 650,
    usar(p) {
      const ancho = lienzo.clientWidth;
      const alto = Math.max(p.y - 150, 30);
      sprite('🐦', 56, [[ancho + 40, alto + 20], [p.x, alto, -10], [-60, alto - 30]], 1100);
      sonar('paloma');
      setTimeout(() => sprite('💩', 34, [[p.x, alto], [p.x, p.y, 40, 1.3]], 380, { easing: 'ease-in' }), 520);
      setTimeout(() => {
        sonar('plaf');
        estallar(p, '💩', 74);
        atacar(p, (j) => cerca(j, 52).forEach((q) => {
          q.tinte = '#6b4a1fdd';
          j.tras(250 + lejos(q, p) * 9 + Math.random() * 250, () => j.soltar(q, azar(1), 1));
        }));
      }, 900);
    },
  },
  {
    id: 'ovni', icono: '🛸', nombre: 'Ovni abductor', cada: 1300,
    usar(p) {
      const nave = { x: p.x, y: Math.max(p.y - 130, 40) };
      sprite('🛸', 80, [[-60, 0], [nave.x, nave.y, -8], [nave.x, nave.y, 8], [nave.x, nave.y, -8], [nave.x, nave.y, 0], [lienzo.clientWidth + 80, -60, 20]], 1600);
      sonar('ovni');
      const luz = document.createElement('i');
      Object.assign(luz.style, { left: `${p.x - 60}px`, top: `${nave.y + 20}px`, height: `${p.y - nave.y + 25}px` });
      setTimeout(() => capa.append(luz), 320);
      setTimeout(() => luz.remove(), 1250);
      setTimeout(() => atacar(p, (j) => {
        const { Body } = window.Matter;
        cerca(j, 58).forEach((q) => {
          q.tinte = '#7dff9a99';
          j.soltar(q, 0, -4);
          const espera = Math.random() * 250;
          for (let t = 0; t < 600; t += 30) {
            j.tras(espera + t, () => {
              const { x, y } = q.cuerpo.position;
              Body.setVelocity(q.cuerpo, { x: (nave.x - x) * 0.15, y: (nave.y - y) * 0.15 - 1 });
            });
          }
          // Se lo llevaron: sale de la pantalla.
          j.tras(espera + 620, () => Body.setPosition(q.cuerpo, { x: nave.x, y: j.H + 200 }));
        });
      }), 340);
    },
  },
];

const fila = document.createElement('div');
fila.id = 'armas';
fila.setAttribute('role', 'group');
fila.setAttribute('aria-label', 'Elige con qué atacar');
document.getElementById('herramientas').before(fila);

let elegida = ARMAS[0];

function elegir(a) {
  elegida = a;
  for (const b of fila.children) b.setAttribute('aria-pressed', b.dataset.arma === a.id);
  capa.hidden = a.id === 'lapiz';
  if (capa.hidden) return;
  // Sale de la portada antes del primer toque.
  atacar({ x: 0, y: 0 }, () => {});
  const pista = document.getElementById('pista');
  pista.textContent = `${a.icono} ${a.nombre}: toca la página`;
}

for (const a of ARMAS) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = a.icono;
  b.dataset.arma = a.id;
  b.setAttribute('aria-label', a.nombre);
  b.setAttribute('aria-pressed', a === elegida);
  b.addEventListener('click', () => elegir(a));
  fila.append(b);
}

// Tocar colores o las cosas listas vuelve al lápiz.
for (const id of ['herramientas', 'cosas']) {
  document.getElementById(id)?.addEventListener('click', () => elegir(ARMAS[0]));
}

let apretando = false;
let ultimo = 0;

function disparar(e) {
  const ahora = performance.now();
  if (ahora - ultimo < elegida.cada) return;
  ultimo = ahora;
  const r = lienzo.getBoundingClientRect();
  elegida.usar({ x: e.clientX - r.left - lienzo.clientLeft, y: e.clientY - r.top });
}

capa.addEventListener('pointerdown', (e) => {
  apretando = true;
  capa.setPointerCapture(e.pointerId);
  ultimo = 0;
  disparar(e);
});
capa.addEventListener('pointermove', (e) => apretando && disparar(e));
for (const fin of ['pointerup', 'pointercancel']) {
  capa.addEventListener(fin, () => { apretando = false; });
}
