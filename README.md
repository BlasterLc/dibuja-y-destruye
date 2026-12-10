# Dibuja con qué destruirla 💥

**Juega: https://dibuja-y-destruye.vercel.app**

Dibuja lo que quieras. La IA lo reconoce, grita su nombre, y tu dibujo cobra vida y hace pedazos una página web. También puede ser la tuya: pega una URL.

Construido en el Supabase Builder Day Santiago.

## Qué pasa cuando tocas ¡Soltar!

1. Tu dibujo cobra peso y cae sobre la página.
2. La IA (Gemini) adivina qué es.
3. Usa un poder según lo que sea: explosión, fuego, hielo, rayo, ola, zarpazo o aplastón.
4. Cobra vida: camina, vuela, rebota o salta rompiendo lo que queda.
5. Tu récord queda en el muro y en el ranking.

## Cómo usa Supabase

- **Database:** guarda cada destrucción, con permisos por RLS.
- **Realtime:** el muro y el ranking se actualizan en vivo.
- **Edge Functions:** `juez` (reconoce el dibujo), `voz` (grita con ElevenLabs) y `captura` (foto de tu web con Firecrawl). Las claves viven como secretos.

## Hecho con

HTML, CSS y JavaScript sin build, [Matter.js](https://brm.io/matter-js/) para la física y Web Audio para los sonidos.

Para correrlo: `npx serve .`
