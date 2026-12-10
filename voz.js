// La voz que grita el nombre del dibujo (Edge Function "voz" con ElevenLabs).
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
import { reproducir } from './sonido.js';

const pedidos = new Map();

// Si falla, el juego sigue igual, solo que sin voz.
async function pedir(texto) {
  try {
    const r = await fetch(`${SUPABASE_URL}/functions/v1/voz`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${SUPABASE_KEY}`, apikey: SUPABASE_KEY },
      body: JSON.stringify({ texto }),
      signal: AbortSignal.timeout(7000),
    });
    if (r.ok) return await r.arrayBuffer();
  } catch (e) {
    console.warn('Sin voz:', e.message);
  }
  pedidos.delete(texto);
  return null;
}

// Pide el audio por adelantado, apenas se sabe qué se va a gritar.
export function precargar(texto) {
  if (!pedidos.has(texto)) pedidos.set(texto, pedir(texto));
  return pedidos.get(texto);
}

export async function decir(texto) {
  const bytes = await precargar(texto);
  if (bytes) await reproducir(bytes.slice(0));
}
