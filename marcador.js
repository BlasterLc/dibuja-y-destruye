// Top 5 de los dibujos más destructivos: Supabase Database + Realtime.
import { cliente } from './db.js';

const hoja = document.createElement('link');
hoja.rel = 'stylesheet';
hoja.href = new URL('./marcador.css', import.meta.url).href;
document.head.append(hoja);

const seccion = document.createElement('section');
seccion.id = 'marcador';
const titulo = document.createElement('h2');
titulo.textContent = '🏆 Los más destructivos';
const lista = document.createElement('ol');
seccion.append(titulo, lista);
document.getElementById('muro').before(seccion);

function crear(etiqueta, clase, texto) {
  const e = document.createElement(etiqueta);
  e.className = clase;
  if (texto !== undefined) e.textContent = texto;
  return e;
}

function miniatura(dibujo) {
  const c = document.createElement('canvas');
  c.width = c.height = 120;
  const ctx = c.getContext('2d');
  ctx.translate(10, 10);
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#ff3d1f';
  for (const trazo of Array.isArray(dibujo) ? dibujo : []) {
    if (!Array.isArray(trazo) || !Array.isArray(trazo[0])) continue;
    ctx.beginPath();
    ctx.moveTo(trazo[0][0], trazo[0][1]);
    for (const p of trazo) ctx.lineTo(p?.[0], p?.[1]);
    ctx.stroke();
  }
  return c;
}

let vistos = null; // ids del top anterior, para destacar a quien entra

function pintar(filas) {
  lista.replaceChildren(...filas.map((fila, i) => {
    const li = crear('li', vistos && !vistos.has(fila.id) ? 'nuevo' : '');
    const quien = crear('div', 'quien');
    quien.append(crear('strong', '', fila.objeto), crear('small', '', fila.apodo));
    li.append(
      crear('span', 'puesto', ['🥇', '🥈', '🥉'][i] ?? String(i + 1)),
      miniatura(fila.dibujo),
      quien,
      crear('span', 'dano', `${fila.porcentaje}%`),
    );
    return li;
  }));
  if (!filas.length) lista.append(crear('li', 'vacio', 'Nadie todavía. El primer puesto está libre.'));
  vistos = new Set(filas.map((f) => f.id));
}

const sb = await cliente;

async function cargar() {
  const { data, error } = await sb.from('destrucciones')
    .select('id, apodo, objeto, porcentaje, dibujo')
    .not('objeto', 'ilike', '%censurad%')
    .order('porcentaje', { ascending: false })
    .order('creada', { ascending: true })
    .limit(5);
  if (error) console.warn('No se pudo leer el marcador:', error.message);
  else pintar(data);
}

if (sb) {
  sb.channel('marcador')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'destrucciones' }, cargar)
    .subscribe();
  cargar();
} else {
  seccion.hidden = true;
}
