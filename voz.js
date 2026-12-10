// La voz que grita el nombre del dibujo (Edge Function "voz" con ElevenLabs).
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
import { reproducir } from './sonido.js';

// Si falla, el juego sigue igual, solo que sin voz.
export async function decir(texto) {
  try {
    const r = await fetch(`${SUPABASE_URL}/functions/v1/voz`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${SUPABASE_KEY}`, apikey: SUPABASE_KEY },
      body: JSON.stringify({ texto }),
      signal: AbortSignal.timeout(7000),
    });
    if (r.ok) await reproducir(await r.arrayBuffer());
  } catch (e) {
    console.warn('Sin voz:', e.message);
  }
}
