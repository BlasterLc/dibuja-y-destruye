// Cada dibujo tiene un poder según lo que vio la IA: un segundo ataque a la página.
// `j` es el juego: { cuadros, W, H, arriba, centro, soltar, tras, rayo, destello }

const azar = (n) => (Math.random() - 0.5) * n;
const enteros = (j) => j.cuadros.filter((q) => !q.suelto);
const distancia = (q, p) => Math.hypot(q.cuerpo.position.x - p.x, q.cuerpo.position.y - p.y);

// Si donde cayó ya no queda nada, apunta a algo que siga en pie.
function blanco(j) {
  const quedan = enteros(j);
  if (!quedan.length || quedan.some((q) => distancia(q, j.centro) < 60)) return j.centro;
  return { ...quedan[Math.floor(Math.random() * quedan.length)].cuerpo.position };
}

function explosion(j) {
  const c = blanco(j);
  j.destello('#fff3b0');
  for (const q of enteros(j)) {
    const d = distancia(q, c) || 1;
    if (d < j.W * 0.38) {
      const { x, y } = q.cuerpo.position;
      j.soltar(q, ((x - c.x) / d) * 18, ((y - c.y) / d) * 14 - 6);
    }
  }
}

// El fuego avanza desde el golpe y los pedazos caen quemados.
function fuego(j) {
  const c = blanco(j);
  enteros(j)
    .sort((a, b) => distancia(a, c) - distancia(b, c))
    .slice(0, Math.round(j.cuadros.length * 0.28))
    .forEach((q, i) => {
      j.tras(i * 9, () => { q.tinte = '#ff7b00cc'; });
      j.tras(i * 9 + 320, () => {
        q.tinte = '#1a0d05cc';
        j.soltar(q, azar(3), -2);
      });
    });
}

// Todo se congela y después se hace trizas.
function hielo(j) {
  const c = blanco(j);
  const zona = enteros(j).filter((q) => distancia(q, c) < j.W * 0.42);
  zona.forEach((q) => j.tras(distancia(q, c) * 2, () => { q.tinte = '#9fe3ffcc'; }));
  j.tras(800, () => {
    j.destello('#cdf1ff');
    zona.forEach((q) => j.soltar(q, azar(6), Math.random() * 4));
  });
}

function rayo(j) {
  [0.2, 0.75, 0.48].forEach((f, n) => j.tras(n * 280, () => {
    let x = j.W * f + azar(40);
    const puntos = [];
    for (let y = 0; y <= j.H; y += 28) {
      x += azar(44);
      puntos.push({ x, y });
    }
    j.rayo(puntos);
    j.destello('#fff8d0');
    for (const q of enteros(j)) {
      if (puntos.some((p) => distancia(q, p) < 26)) j.soltar(q, azar(10), azar(8));
    }
  }));
}

// Una ola cruza la parte baja y se lleva todo.
function ola(j) {
  const desde = j.arriba + (j.H - j.arriba) * 0.55;
  for (const q of enteros(j)) {
    const { x, y } = q.cuerpo.position;
    if (y < desde + Math.sin(x / 30) * 22) continue;
    j.tras(x * 2.2, () => {
      q.tinte = '#1e90ff99';
      j.soltar(q, 9 + azar(4), -6 + azar(4));
    });
  }
}

function zarpazo(j) {
  const c = blanco(j);
  const largo = j.W * 0.4;
  [-55, 0, 55].forEach((dx, n) => j.tras(n * 220, () => {
    const puntos = Array.from({ length: 16 }, (_, i) => {
      const t = i / 15 - 0.5;
      return { x: c.x + dx - t * largo, y: c.y + t * largo * 1.6 };
    });
    j.rayo(puntos, '#ff3d1f');
    for (const q of enteros(j)) {
      if (puntos.some((p) => distancia(q, p) < 22)) j.soltar(q, -7 + azar(5), 2 + azar(5));
    }
  }));
}

// El peso extra: se hunde la columna entera bajo el golpe.
function aplastar(j) {
  const c = blanco(j);
  for (const q of enteros(j)) {
    const { x, y } = q.cuerpo.position;
    if (Math.abs(x - c.x) < j.W * 0.17 && y > c.y) j.tras((y - c.y) * 1.5, () => j.soltar(q, azar(3), 9));
  }
}

export const PODERES = {
  explosion: { nombre: '💣 Explosión', usar: explosion },
  fuego: { nombre: '🔥 Fuego', usar: fuego },
  hielo: { nombre: '❄️ Congelación', usar: hielo },
  rayo: { nombre: '⚡ Rayo', usar: rayo },
  ola: { nombre: '🌊 Ola gigante', usar: ola },
  zarpazo: { nombre: '🐾 Zarpazo', usar: zarpazo },
  aplastar: { nombre: '🏋️ Aplastón', usar: aplastar },
};
