// El dibujo cobra vida: según lo que sea, camina, vuela, rebota o salta por la página
// rompiendo lo que pisa.

const DURACION = 3000;

// Cada forma de moverse devuelve posición y giro en el instante s (de 0 a 1).
const MOVIMIENTOS = {
  camina: {
    frase: '¡Está vivo! Y camina',
    en: (s, j) => ({
      x: j.W / 2 + Math.sin(s * Math.PI * 3) * j.W * 0.42,
      y: j.arriba + (j.H - j.arriba) * (0.15 + s * 0.7) - Math.abs(Math.sin(s * 40)) * 14,
      giro: Math.sin(s * 40) * 0.18,
      espejo: Math.cos(s * Math.PI * 3) < 0,
    }),
  },
  vuela: {
    frase: '¡Está vivo! Y vuela',
    en: (s, j) => ({
      x: j.W / 2 + Math.sin(s * Math.PI * 4) * j.W * 0.4,
      y: j.arriba + (j.H - j.arriba) * (0.45 + Math.sin(s * Math.PI * 6) * 0.35),
      giro: Math.cos(s * Math.PI * 4) * 0.4,
      espejo: Math.cos(s * Math.PI * 4) < 0,
    }),
  },
  rebota: {
    frase: '¡Está vivo! Y rebota',
    en: (s, j) => {
      const onda = (v) => 1 - Math.abs((v % 2) - 1);
      return {
        x: j.W * (0.1 + onda(s * 3.3 + 0.5) * 0.8),
        y: j.arriba + (j.H - j.arriba) * (0.08 + onda(s * 4.6) * 0.82),
        giro: s * 14,
      };
    },
  },
  salta: {
    frase: '¡Está vivo! Y salta',
    en: (s, j) => {
      const salto = Math.abs(Math.sin(s * Math.PI * 4));
      return {
        x: j.W * (0.15 + s * 0.7),
        y: j.arriba + (j.H - j.arriba) * (0.75 - salto * 0.65),
        giro: Math.sin(s * Math.PI * 8) * 0.2,
      };
    },
  },
};

export function darVida(movimiento, proyectil) {
  const m = MOVIMIENTOS[movimiento] || MOVIMIENTOS.salta;
  return { m, lineas: proyectil.lineas, tam: proyectil.tam, desde: performance.now(), frase: m.frase };
}

// Avanza un paso. Devuelve false cuando se le acaba la vida.
export function vivir(v, j) {
  const s = (performance.now() - v.desde) / DURACION;
  if (s >= 1) return false;
  const escala = Math.min(1, (j.W * 0.3) / v.tam);
  v.pose = { ...v.m.en(s, j), escala };
  const radio = Math.max(v.tam * escala * 0.28, 16);
  for (const q of j.cuadros) {
    if (q.suelto) continue;
    const dx = q.cuerpo.position.x - v.pose.x;
    const dy = q.cuerpo.position.y - v.pose.y;
    if (Math.hypot(dx, dy) < radio) j.soltar(q, dx * 0.2 + (Math.random() - 0.5) * 6, -3 - Math.random() * 4);
  }
  return true;
}
