// Saca una foto (vista móvil) de la web que pegó la persona, con Firecrawl.
// La clave vive solo aquí, como secreto. Como la función es pública y cada foto
// gasta créditos, cada pedido se anota en la tabla "capturas" y hay topes.
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
// En el evento muchos comparten la misma IP (el wifi), por eso el tope por IP es holgado.
const TOPE_IP = 15; // cada 10 minutos
const TOPE_DIA = 200; // en total, cada 24 horas

const responder = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { ...CORS, "Content-Type": "application/json" } });

// Solo webs públicas por http/https.
function limpiar(texto: unknown): string | null {
  if (typeof texto !== "string" || texto.length > 500) return null;
  try {
    const u = new URL(texto);
    const host = u.hostname;
    if (!["http:", "https:"].includes(u.protocol) || u.username || u.password) return null;
    if (!host.includes(".") || host.startsWith("[") || /^[\d.]+$/.test(host)) return null;
    if (/(^|\.)(localhost|local|internal)\.?$/.test(host)) return null;
    return u.href;
  } catch {
    return null;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return responder({ error: "Usa POST" }, 405);

  const cuerpo = await req.json().catch(() => null);
  const url = limpiar(cuerpo?.url);
  if (!url) return responder({ error: "Esa dirección no sirve. Prueba algo como wikipedia.org" }, 400);

  const clave = Deno.env.get("FIRECRAWL_API_KEY");
  if (!clave) return responder({ error: "Las fotos todavía no están activadas" }, 503);

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "?";
  const desde = (ms: number) => new Date(Date.now() - ms).toISOString();
  const contar = () => db.from("capturas").select("id", { count: "exact", head: true });

  // Se anota antes de contar, para que pedidos simultáneos no se salten el tope.
  const anotado = await db.from("capturas").insert({ ip, url }).select("id").single();
  if (anotado.error) {
    console.error("capturas", anotado.error.message);
    return responder({ error: "No pude sacar la foto" }, 500);
  }
  const [porIp, porDia] = await Promise.all([
    contar().eq("ip", ip).gte("creada", desde(10 * 60_000)),
    contar().gte("creada", desde(24 * 3600_000)),
  ]);
  if (porIp.error || porDia.error || porIp.count! > TOPE_IP || porDia.count! > TOPE_DIA) {
    // El pedido rechazado no gasta cupo.
    await db.from("capturas").delete().eq("id", anotado.data.id);
    return responder({ error: "Demasiadas fotos por ahora. Prueba en unos minutos" }, 429);
  }

  try {
    const r = await fetch("https://api.firecrawl.dev/v2/scrape", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${clave}` },
      signal: AbortSignal.timeout(35_000),
      body: JSON.stringify({
        url,
        mobile: true,
        timeout: 30_000,
        waitFor: 1500,
        formats: [{ type: "screenshot", fullPage: false, viewport: { width: 390, height: 844 } }],
      }),
    });
    if (!r.ok) throw new Error(`firecrawl ${r.status} ${(await r.text()).slice(0, 300)}`);
    const foto = (await r.json()).data?.screenshot;
    if (typeof foto !== "string") throw new Error("firecrawl sin screenshot");

    // Se devuelve la imagen misma, para que el juego no dependa de otro dominio.
    const img = await fetch(foto, { signal: AbortSignal.timeout(10_000) });
    const tipo = img.headers.get("content-type") || "image/png";
    if (!img.ok || !tipo.startsWith("image/")) throw new Error(`imagen ${img.status} ${tipo}`);
    const bytes = new Uint8Array(await img.arrayBuffer());
    if (bytes.length > 6_000_000) throw new Error("imagen demasiado grande");
    let binario = "";
    for (let i = 0; i < bytes.length; i += 0x8000) binario += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return responder({ imagen: `data:${tipo};base64,${btoa(binario)}`, url });
  } catch (e) {
    console.error(url, String(e));
    return responder({ error: "No pude sacarle foto a esa web. Prueba con otra" }, 502);
  }
});
