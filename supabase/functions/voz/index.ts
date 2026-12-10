// Grita el nombre del dibujo con ElevenLabs. La clave vive solo aquí, como secreto.
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
// Voces chilenas (Cristian y Catalina); la última es de respaldo.
const VOCES = ["ClNifCEVq1smkl4M3aTk", "6Gr4AVmTax1pMJO0lHRK", "JBFqnCBsd6RMkjVDRZzb"];

const responder = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { ...CORS, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const clave = Deno.env.get("ELEVENLABS_API_KEY");
  if (!clave) return responder({ error: "Falta ELEVENLABS_API_KEY" }, 500);

  const { texto } = await req.json().catch(() => ({}));
  // Corto a propósito: la función es pública y cada letra gasta créditos.
  if (typeof texto !== "string" || !texto.trim() || texto.length > 20) return responder({ error: "Texto inválido" }, 400);

  const palabra = texto.replace(/[¡!¿?.]/g, "").trim().toLocaleLowerCase("es");
  if (!palabra) return responder({ error: "Texto inválido" }, 400);
  const mayus = palabra[0].toLocaleUpperCase("es") + palabra.slice(1);
  // Alarga la vocal como un locutor: "Gatazo" -> "Gataaaazo".
  const estirada = mayus.replace(/a(z[oa])$/, "aaaa$1");

  // Primero v3, que sabe gritar; si falla o demora, el modelo rápido.
  const intentos = [
    {
      espera: 6000,
      cuerpo: {
        text: `[excited] [shouting] ¡¡${estirada}!!`,
        model_id: "eleven_v3",
        language_code: "es",
        voice_settings: { stability: 0 },
      },
    },
    {
      espera: 2500,
      cuerpo: {
        text: `¡¡${estirada}!!`,
        model_id: "eleven_flash_v2_5",
        language_code: "es",
        voice_settings: { stability: 0.2, similarity_boost: 0.8, style: 0.7 },
      },
    },
  ];

  for (const { espera, cuerpo } of intentos) {
    for (const voz of VOCES.slice(0, 2)) {
      try {
        const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voz}?output_format=mp3_44100_64`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "xi-api-key": clave },
          signal: AbortSignal.timeout(espera),
          body: JSON.stringify(cuerpo),
        });
        if (r.ok) {
          return new Response(await r.arrayBuffer(), {
            headers: { ...CORS, "Content-Type": "audio/mpeg", "x-voz": voz, "x-modelo": cuerpo.model_id },
          });
        }
        console.error(cuerpo.model_id, voz, r.status, (await r.text()).slice(0, 300));
      } catch (e) {
        console.error(cuerpo.model_id, voz, String(e));
        break; // si demoró, pasa al modelo siguiente
      }
    }
  }
  return responder({ error: "La voz no respondió" }, 502);
});
