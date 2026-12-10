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

  // En mayúsculas y con "z", la voz lee "PALAZO" como el "palazzo" italiano.
  // En minúsculas y con "s" suena como se pronuncia en Latinoamérica.
  const palabra = texto.replace(/[¡!¿?.]/g, "").trim().toLocaleLowerCase("es").replace(/z/g, "s");
  if (!palabra) return responder({ error: "Texto inválido" }, 400);
  const hablado = `¡${palabra[0].toLocaleUpperCase("es")}${palabra.slice(1)}!`;

  for (const voz of VOCES) {
    try {
      const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voz}?output_format=mp3_44100_64`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "xi-api-key": clave },
        signal: AbortSignal.timeout(5000),
        body: JSON.stringify({
          text: hablado,
          // Contexto que no se oye; fija el idioma y el acento de una palabra suelta.
          previous_text: "Oye, po, mira lo que acaba de caer del cielo. ¡No lo puedo creer!",
          model_id: "eleven_flash_v2_5",
          language_code: "es",
          voice_settings: { stability: 0.45, similarity_boost: 0.6, style: 0.2 },
        }),
      });
      if (r.ok) return new Response(await r.arrayBuffer(), { headers: { ...CORS, "Content-Type": "audio/mpeg", "x-voz": voz } });
      console.error(voz, r.status, (await r.text()).slice(0, 300));
    } catch (e) {
      console.error(voz, String(e));
    }
  }
  return responder({ error: "La voz no respondió" }, 502);
});
