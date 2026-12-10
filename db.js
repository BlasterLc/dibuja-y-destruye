// Muro de destrucciones: Supabase Database + Realtime.
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

// Se carga aparte para que el juego funcione aunque la red falle.
export const cliente = import('https://esm.sh/@supabase/supabase-js@2')
  .then(({ createClient }) => createClient(SUPABASE_URL, SUPABASE_KEY))
  .catch(() => null);

const campoApodo = document.getElementById('apodo');
campoApodo.value = localStorage.getItem('apodo') || '';
campoApodo.addEventListener('input', () => localStorage.setItem('apodo', campoApodo.value));

const vistas = new Set();

// Lleva el dibujo a una caja de 100x100 y le quita puntos, para guardarlo liviano.
function comprimir(trazos) {
  const puntos = trazos.flat();
  const xs = puntos.map((p) => p.x);
  const ys = puntos.map((p) => p.y);
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  const tam = Math.max(Math.max(...xs) - x0, Math.max(...ys) - y0, 1);
  const dx = (tam - (Math.max(...xs) - x0)) / 2;
  const dy = (tam - (Math.max(...ys) - y0)) / 2;
  const salto = Math.max(1, Math.ceil(puntos.length / 250));
  return trazos.slice(0, 60).map((t) => t
    .filter((_, i) => i % salto === 0 || i === t.length - 1)
    .map((p) => [Math.round(((p.x - x0 + dx) / tam) * 100), Math.round(((p.y - y0 + dy) / tam) * 100)]));
}

function miniatura(dibujo) {
  const c = document.createElement('canvas');
  c.width = c.height = 240;
  const ctx = c.getContext('2d');
  ctx.scale(2, 2);
  ctx.translate(10, 10);
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#ff3d1f';
  for (const trazo of dibujo) {
    if (!Array.isArray(trazo) || !trazo.length) continue;
    ctx.beginPath();
    ctx.moveTo(trazo[0][0], trazo[0][1]);
    for (const [x, y] of trazo) ctx.lineTo(x, y);
    ctx.stroke();
  }
  return c;
}

// Lo que la IA marca como ofensivo no se publica.
const censurado = (objeto) => /censurad/i.test(objeto);

function agregar(fila, alFinal = false) {
  if (vistas.has(fila.id) || censurado(fila.objeto)) return;
  vistas.add(fila.id);
  const lista = document.getElementById('ultimas');
  lista.querySelector('.vacio')?.remove();
  const li = document.createElement('li');
  const titulo = document.createElement('strong');
  titulo.textContent = fila.objeto;
  const detalle = document.createElement('small');
  detalle.textContent = `${fila.apodo} destruyó un ${fila.porcentaje}%`;
  li.append(miniatura(fila.dibujo), titulo, detalle);
  alFinal ? lista.append(li) : lista.prepend(li);
  while (lista.children.length > 12) lista.lastElementChild.remove();
}

export async function guardar({ objeto, porcentaje, dibujo }) {
  if (censurado(objeto)) return;
  const sb = await cliente;
  if (!sb) return;
  const { error } = await sb.from('destrucciones').insert({
    apodo: campoApodo.value.trim().slice(0, 20) || 'anónimo',
    objeto: objeto.slice(0, 40),
    porcentaje,
    dibujo: comprimir(dibujo),
  });
  if (error) console.warn('No se pudo guardar:', error.message);
}

export async function iniciarMuro() {
  const sb = await cliente;
  if (!sb) return;
  // Realtime: las destrucciones de otras personas aparecen solas.
  sb.channel('muro')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'destrucciones' }, (c) => agregar(c.new))
    .subscribe();
  const { data, error } = await sb.from('destrucciones')
    .select('*').not('objeto', 'ilike', '%censurad%').order('creada', { ascending: false }).limit(12);
  if (error) console.warn('No se pudo leer el muro:', error.message);
  data?.forEach((fila) => agregar(fila, true));
}
