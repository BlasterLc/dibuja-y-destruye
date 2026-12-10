// Mira el dibujo con Gemini y dice qué es. La clave vive solo aquí, como secreto.
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const MODELOS = ["gemini-flash-lite-latest", "gemini-flash-latest"];
const PEDIDO = `Eres el locutor chistoso de un juego donde un dibujo hecho con el dedo cae sobre una página web y la destruye.
Mira el garabato y adivina qué es. Sé generoso: siempre arriesga una respuesta concreta.
Responde en español:
- objeto: qué es, con artículo, máximo 4 palabras (ej: "un gato", "una zanahoria furiosa").
- grito: exclamación corta que un locutor gritaría, en MAYÚSCULAS, entre signos ¡!, máximo 16 caracteres. Solo palabras reales del español, fáciles de pronunciar; NUNCA inventes aumentativos terminados en -AZO. Ej: rayo -> "¡UN RAYO!", gato -> "¡MIAU!", bomba -> "¡LA BOMBA!", pez -> "¡AL AGUA!", casa -> "¡CASA VA!", pizza -> "¡QUÉ RICO!".
- comentario: una frase graciosa de máximo 12 palabras sobre cómo ese objeto destruyó la página.
- poder: el ataque que mejor le queda al objeto. explosion (bombas, cohetes, volcanes), fuego (fuego, sol, dragones, comida caliente), hielo (nieve, helados, pingüinos), rayo (electricidad, nubes, aparatos, estrellas), ola (agua, peces, barcos), zarpazo (animales con garras o dientes, armas filosas), aplastar (cosas grandes o pesadas y todo lo demás).
- movimiento: cómo se movería si cobrara vida. camina (personas, animales de tierra, vehículos), vuela (aves, aviones, cohetes, insectos, nubes), rebota (pelotas, cosas redondas), salta (todo lo demás).
Si el dibujo es sexual, genital, violento contra personas o de odio, o si tiene texto escrito con insultos, groserías o burlas hacia alguien, el objeto debe ser exactamente "algo censurado", el grito "¡CENSURADO!" y el comentario no debe describirlo.`;

const responder = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { ...CORS, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const clave = Deno.env.get("GEMINI_API_KEY");
  if (!clave) return responder({ error: "Falta GEMINI_API_KEY" }, 500);

  const { imagen } = await req.json().catch(() => ({}));
  if (typeof imagen !== "string" || imagen.length > 300_000) return responder({ error: "Imagen inválida" }, 400);

  for (const modelo of MODELOS) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": clave },
        signal: AbortSignal.timeout(5000),
        body: JSON.stringify({
          contents: [{ parts: [{ text: PEDIDO }, { inlineData: { mimeType: "image/png", data: imagen } }] }],
          generationConfig: {
            temperature: 1,
            responseMimeType: "application/json",
            responseSchema: {
              type: "OBJECT",
              properties: {
                objeto: { type: "STRING" },
                grito: { type: "STRING" },
                comentario: { type: "STRING" },
                movimiento: { type: "STRING", enum: ["camina", "vuela", "rebota", "salta"] },
                poder: { type: "STRING", enum: ["explosion", "fuego", "hielo", "rayo", "ola", "zarpazo", "aplastar"] },
              },
              required: ["objeto", "grito", "comentario", "poder", "movimiento"],
            },
          },
        }),
      });
      if (!r.ok) {
        console.error(modelo, r.status, (await r.text()).slice(0, 300));
        continue;
      }
      const datos = await r.json();
      const v = JSON.parse(datos.candidates[0].content.parts[0].text);
      return responder({
        objeto: String(v.objeto).slice(0, 40),
        grito: String(v.grito).slice(0, 18),
        comentario: String(v.comentario).slice(0, 120),
        poder: String(v.poder),
        movimiento: String(v.movimiento),
      });
    } catch (e) {
      console.error(modelo, String(e));
    }
  }
  return responder({ error: "La IA no respondió" }, 502);
});
