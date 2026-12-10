// Le muestra el dibujo a la IA (Edge Function "juez") y devuelve su reacción.
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

const GRITOS = ['¡KABOOM!', '¡PAFFF!', '¡BRUTAL!', '¡ADIÓS!', '¡CATAPLÚN!'];

function alAzar() {
  return { objeto: '', grito: GRITOS[Math.floor(Math.random() * GRITOS.length)], comentario: '' };
}

// Dibujo en negro sobre blanco, centrado, en 384x384.
function aImagen(trazos) {
  const puntos = trazos.flat();
  const xs = puntos.map((p) => p.x);
  const ys = puntos.map((p) => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const escala = 320 / Math.max(x1 - x0, y1 - y0, 40);
  const c = document.createElement('canvas');
  c.width = c.height = 384;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 384, 384);
  ctx.translate(192, 192);
  ctx.scale(escala, escala);
  ctx.translate(-(x0 + x1) / 2, -(y0 + y1) / 2);
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.lineWidth = 9 / escala;
  for (const t of trazos) {
    // Con su color, para que la IA lo reconozca mejor.
    ctx.strokeStyle = t.color || '#000';
    ctx.beginPath();
    ctx.moveTo(t[0].x, t[0].y);
    for (const p of t) ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
  return c.toDataURL('image/png').split(',')[1];
}

export async function juzgar(trazos) {
  try {
    const r = await fetch(`${SUPABASE_URL}/functions/v1/juez`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${SUPABASE_KEY}`, apikey: SUPABASE_KEY },
      body: JSON.stringify({ imagen: aImagen(trazos) }),
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) return alAzar();
    const v = await r.json();
    // A veces la IA cuela letras raras como "Ļ"; se les quita la cedilla.
    v.grito = v.grito.normalize('NFD').replace(/\u0327/g, '').normalize('NFC');
    return v;
  } catch {
    return alAzar();
  }
}
