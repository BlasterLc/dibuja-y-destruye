// Las páginas víctimas se dibujan en un canvas; después se cortan en cuadritos.
const PAGINAS = [
  {
    marca: 'SinergiaCorp', url: 'sinergiacorp.com', color: '#2747d9', fondo: '#ffffff',
    titulo: 'Potenciamos sinergias que potencian tu potencial',
    sub: 'Soluciones integrales para soluciones integrales.',
    boton: 'Agendar reunión', tarjetas: ['Innovación', 'Liderazgo', 'Excelencia'],
  },
  {
    marca: 'CriptoPerro', url: 'criptoperro.io', color: '#7b2cbf', fondo: '#f7f0ff',
    titulo: 'La moneda que ladra hasta la luna 🚀',
    sub: 'No es consejo financiero. Es un perro.',
    boton: 'Comprar $GUAU', tarjetas: ['+9000%', 'Sin plan', 'Muy perro'],
  },
  {
    marca: 'TrámiteFácil', url: 'tramitefacil.gob', color: '#0b7a4b', fondo: '#f4f6f4',
    titulo: 'Saque su número para sacar un número',
    sub: 'Tiempo estimado de espera: sí.',
    boton: 'Volver mañana', tarjetas: ['Formulario 1', 'Formulario 1-B', 'Timbre'],
  },
];

function parrafo(ctx, texto, x, y, ancho, alto) {
  let linea = '';
  for (const palabra of texto.split(' ')) {
    const prueba = linea ? `${linea} ${palabra}` : palabra;
    if (ctx.measureText(prueba).width > ancho && linea) {
      ctx.fillText(linea, x, y);
      y += alto;
      linea = palabra;
    } else linea = prueba;
  }
  ctx.fillText(linea, x, y);
  return y + alto;
}

export function dibujarPagina(indice, ancho, alto, dpr) {
  const p = PAGINAS[indice % PAGINAS.length];
  const c = document.createElement('canvas');
  c.width = Math.round(ancho * dpr);
  c.height = Math.round(alto * dpr);
  const ctx = c.getContext('2d');
  ctx.scale(dpr, dpr);
  const m = Math.max(14, ancho * 0.05);
  const letra = (px, peso = 700) => { ctx.font = `${peso} ${px}px 'Space Grotesk', system-ui, sans-serif`; };
  const caja = (x, y, w, h, color, r = 8) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  };

  ctx.fillStyle = p.fondo;
  ctx.fillRect(0, 0, ancho, alto);

  // Barra del navegador
  caja(0, 0, ancho, 28, '#d9d4cc', 0);
  ['#ff5f57', '#febc2e', '#28c840'].forEach((col, i) => caja(10 + i * 15, 9, 10, 10, col, 5));
  caja(62, 5, ancho - 74, 18, '#fff', 9);
  ctx.fillStyle = '#555';
  letra(11, 500);
  ctx.fillText(p.url, 72, 18);

  // Menú
  caja(0, 28, ancho, 40, p.color, 0);
  ctx.fillStyle = '#fff';
  letra(16);
  ctx.fillText(p.marca, m, 54);
  for (let i = 0; i < 3; i++) caja(ancho - m - 26 - i * 36, 45, 26, 6, '#ffffffaa', 3);

  // Portada
  ctx.fillStyle = '#151515';
  const tam = Math.min(34, ancho * 0.074);
  letra(tam);
  let y = parrafo(ctx, p.titulo, m, 68 + tam * 1.5, ancho - m * 2, tam * 1.15);
  ctx.fillStyle = '#555';
  letra(13, 500);
  y = parrafo(ctx, p.sub, m, y, ancho - m * 2, 18);
  caja(m, y, 160, 36, p.color, 18);
  ctx.fillStyle = '#fff';
  letra(14);
  ctx.textAlign = 'center';
  ctx.fillText(p.boton, m + 80, y + 23);
  y += 52;

  // Tarjetas
  const w = (ancho - m * 2 - 16) / 3;
  const h = Math.max(70, Math.min(110, alto - y - 50));
  p.tarjetas.forEach((t, i) => {
    const x = m + i * (w + 8);
    caja(x, y, w, h, '#00000010');
    caja(x + w / 2 - 15, y + 12, 30, 30, ['#ffb703', '#fb5607', '#06d6a0'][i], 15);
    ctx.fillStyle = '#222';
    letra(11);
    ctx.fillText(t, x + w / 2, y + 60, w - 6);
  });
  y += h + 14;

  // Relleno hasta abajo
  ctx.textAlign = 'left';
  for (let i = 0; y < alto - 40; i++, y += 16) caja(m, y, (ancho - m * 2) * (i % 3 === 2 ? 0.6 : 1), 7, '#00000018', 4);
  caja(0, alto - 34, ancho, 34, '#222', 0);
  ctx.fillStyle = '#bbb';
  letra(10, 500);
  ctx.fillText(`© ${p.marca}. Todos los derechos reservados (por ahora).`, m, alto - 13);

  return c;
}
