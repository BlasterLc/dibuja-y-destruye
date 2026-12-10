// Grita el nombre del dibujo con ElevenLabs. La clave vive solo aquí, como secreto.
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const VOCES = ["JBFqnCBsd6RMkjVDRZzb", "pNInz6obpgDQGcFmaJgB"];

const responder = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { ...CORS, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const clave = Deno.env.get("ELEVENLABS_API_KEY");
  if (!clave) return responder({ error: "Falta ELEVENLABS_API_KEY" }, 500);

  const { texto } = await req.json().catch(() => ({}));
  // Corto a propósito: la función es pública y cada letra gasta créditos.
  if (typeof texto !== "string" || !texto.trim() || texto.length > 20) return responder({ error: "Texto inválido" }, 400);

  for (const voz of VOCES) {
    try {
      const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voz}?output_format=mp3_44100_64`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "xi-api-key": clave },
        signal: AbortSignal.timeout(5000),
        body: JSON.stringify({
          text: texto,
          model_id: "eleven_flash_v2_5",
          language_code: "es",
          voice_settings: { stability: 0.25, similarity_boost: 0.75, style: 0.8 },
        }),
      });
      if (r.ok) return new Response(await r.arrayBuffer(), { headers: { ...CORS, "Content-Type": "audio/mpeg" } });
      console.error(voz, r.status, (await r.text()).slice(0, 300));
    } catch (e) {
      console.error(voz, String(e));
    }
  }
  return responder({ error: "La voz no respondió" }, 502);
});
