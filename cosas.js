// Cosas listas para lanzar, para quien no quiera dibujar.
// Cada una trae sus trazos (en un cuadro de -1 a 1) y su reacción, sin pasar por la IA.

const ROJO = '#ff3d1f', NEGRO = '#17120e', AZUL = '#2f6bff', VERDE = '#17b35a', AMARILLO = '#ffc300';

// Une los vértices con puntos intermedios.
function linea(color, ...v) {
  const puntos = v.slice(1).flatMap((b, i) =>
    Array.from({ length: 9 }, (_, k) => [v[i][0] + ((b[0] - v[i][0]) * k) / 8, v[i][1] + ((b[1] - v[i][1]) * k) / 8]));
  return { color, puntos };
}

function ovalo(color, cx, cy, rx, ry = rx) {
  const n = 36;
  return {
    color,
    puntos: Array.from({ length: n + 1 }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
    }),
  };
}

export const COSAS = [
  {
    icono: '💣', objeto: 'una bomba', grito: '¡LA BOMBA!', poder: 'explosion', movimiento: 'rebota',
    comentario: 'La página pidió explicaciones. La bomba no dio ninguna.',
    trazos: [
      ovalo(NEGRO, 0, 0.2, 0.75), ovalo(NEGRO, 0, 0.2, 0.45), ovalo(NEGRO, 0, 0.2, 0.15),
      linea(NEGRO, [0.3, -0.5], [0.5, -0.8]), linea(ROJO, [0.5, -0.8], [0.8, -1]), linea(AMARILLO, [0.65, -1], [0.75, -0.75]),
    ],
  },
  {
    icono: '🚀', objeto: 'un cohete', grito: '¡DESPEGUE!', poder: 'fuego', movimiento: 'vuela',
    comentario: 'Iba a la Luna, pero pasó por tu página primero.',
    trazos: [
      linea(AZUL, [-0.35, 0.5], [-0.35, -0.4], [0, -1], [0.35, -0.4], [0.35, 0.5], [-0.35, 0.5]),
      ovalo(AZUL, 0, -0.2, 0.15),
      linea(ROJO, [-0.35, 0.1], [-0.65, 0.6], [-0.35, 0.5]), linea(ROJO, [0.35, 0.1], [0.65, 0.6], [0.35, 0.5]),
      linea(AMARILLO, [-0.2, 0.55], [0, 1], [0.2, 0.55]),
    ],
  },
  {
    icono: '🐱', objeto: 'un gato', grito: '¡UN GATO!', poder: 'zarpazo', movimiento: 'camina',
    comentario: 'No fue personal. Los gatos tiran cosas.',
    trazos: [
      ovalo(ROJO, 0, 0.1, 0.75),
      linea(ROJO, [-0.65, -0.28], [-0.6, -0.95], [-0.22, -0.6]), linea(ROJO, [0.22, -0.6], [0.6, -0.95], [0.65, -0.28]),
      ovalo(NEGRO, -0.28, -0.05, 0.08), ovalo(NEGRO, 0.28, -0.05, 0.08),
      linea(NEGRO, [-0.25, 0.35], [0, 0.5], [0.25, 0.35]),
      linea(NEGRO, [-1, 0.15], [-0.45, 0.25]), linea(NEGRO, [0.45, 0.25], [1, 0.15]),
    ],
  },
  {
    icono: '🐟', objeto: 'un pez', grito: '¡AL AGUA!', poder: 'ola', movimiento: 'vuela',
    comentario: 'Trajo el mar completo, por si acaso.',
    trazos: [
      ovalo(AZUL, -0.15, 0, 0.7, 0.45),
      linea(AZUL, [0.5, 0], [1, -0.45], [1, 0.45], [0.5, 0]),
      ovalo(NEGRO, -0.5, -0.1, 0.08),
      linea(VERDE, [-0.1, -0.25], [0.1, 0], [-0.1, 0.25]),
    ],
  },
  {
    icono: '⚡', objeto: 'un rayo', grito: '¡UN RAYO!', poder: 'rayo', movimiento: 'salta',
    comentario: 'La página quedó sin luz y sin dignidad.',
    trazos: [
      linea(AMARILLO, [0.25, -1], [-0.45, 0.1], [0, 0.1], [-0.25, 1], [0.5, -0.2], [0.05, -0.2], [0.25, -1]),
      linea(AMARILLO, [0.1, -0.6], [-0.15, -0.05], [0.2, -0.05], [0, 0.4]),
    ],
  },
  {
    icono: '⛄', objeto: 'un mono de nieve', grito: '¡QUÉ FRÍO!', poder: 'hielo', movimiento: 'salta',
    comentario: 'Congeló la página en pleno diciembre.',
    trazos: [
      ovalo(AZUL, 0, 0.45, 0.55), ovalo(AZUL, 0, -0.38, 0.35),
      linea(NEGRO, [-0.35, -0.68], [0.35, -0.68]), linea(NEGRO, [-0.2, -0.7], [-0.2, -1], [0.2, -1], [0.2, -0.7]),
      linea(ROJO, [0, -0.35], [0.45, -0.28]),
      linea(NEGRO, [-0.5, 0.3], [-1, 0]), linea(NEGRO, [0.5, 0.3], [1, 0]),
    ],
  },
];

export function trazosDe(cosa, cx, cy, r) {
  return cosa.trazos.map(({ color, puntos }) =>
    Object.assign(puntos.map(([x, y]) => ({ x: cx + x * r, y: cy + y * r })), { color }));
}
