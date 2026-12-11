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

const NO_EXISTE = "Esa página no existe. Ya venía destruida.";
const BLOQUEADA = "Esa página tiene guardia en la puerta y no nos dejó entrar. Prueba con otra.";
const ROTA = "Esa página ya está rota sola. No tiene gracia, prueba con otra.";

// true / false según el DNS; si el DNS no contesta, se da por buena.
async function existe(host: string): Promise<boolean> {
  try {
    const r = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(host)}&type=A`, {
      signal: AbortSignal.timeout(4000),
    });
    const d = await r.json();
    return d.Status !== 3 && !(d.Status === 0 && !d.Answer);
  } catch {
    return true;
  }
}

const PROHIBIDA = "Esa no la vamos a destruir aquí. Prueba con una para todo público.";

// El DNS familiar de Cloudflare responde 0.0.0.0 para sitios de adultos y de malware.
// Si no contesta, se deja pasar.
async function apta(host: string): Promise<boolean> {
  try {
    const r = await fetch(`https://family.cloudflare-dns.com/dns-query?name=${encodeURIComponent(host)}&type=A`, {
      headers: { accept: "application/dns-json" },
      signal: AbortSignal.timeout(4000),
    });
    const d = await r.json();
    return !d.Answer?.some((a: { data: string }) => a.data === "0.0.0.0");
  } catch {
    return true;
  }
}

// Algunas portadas salen casi vacías o tapadas; se fotografía una con más cosas que romper.
function mejorVictima(u: URL): string {
  const host = u.hostname.replace(/^(www|m)\./, "");
  if (u.pathname === "/" && !u.search) {
    if (host === "youtube.com") return "https://m.youtube.com/results?search_query=gatos";
    if (host === "wikipedia.org") return "https://es.wikipedia.org/?useformat=mobile";
  }
  // Wikipedia le sirve la vista de escritorio al fotógrafo si no se le pide la móvil.
  if (host.endsWith(".wikipedia.org")) u.searchParams.set("useformat", "mobile");
  return u.href;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return responder({ error: "Usa POST" }, 405);

  const cuerpo = await req.json().catch(() => null);
  const url = limpiar(cuerpo?.url);
  if (!url) return responder({ error: "Esa dirección no sirve. Prueba algo como wikipedia.org" }, 400);

  // Se revisa antes de gastar cupo. Hay dominios que solo funcionan con www.
  const destino = new URL(url);
  if (!(await existe(destino.hostname))) {
    const conWww = `www.${destino.hostname}`;
    if (destino.hostname.startsWith("www.") || !(await existe(conWww))) return responder({ error: NO_EXISTE }, 422);
    destino.hostname = conWww;
  }

  if (!(await apta(destino.hostname))) return responder({ error: PROHIBIDA }, 422);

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
      signal: AbortSignal.timeout(45_000),
      body: JSON.stringify({
        url: mejorVictima(destino),
        mobile: true,
        timeout: 40_000,
        waitFor: 3000,
        location: { country: "CL", languages: ["es-CL"] },
        // Alto de tres pantallas de 360x420: el juego la corta en partes. Angosto para que todo se vea grande.
        formats: [{ type: "screenshot", fullPage: false, viewport: { width: 360, height: 1260 } }],
      }),
    });
    if (!r.ok) throw new Error(`firecrawl ${r.status} ${(await r.text()).slice(0, 300)}`);
    const datos = (await r.json()).data;
    // Una pantalla de error nunca sirve de víctima.
    const codigo = Number(datos?.metadata?.statusCode) || 200;
    const titulo = String(datos?.metadata?.title ?? "");
    if (codigo === 404 || codigo === 410) return responder({ error: NO_EXISTE }, 422);
    if ([401, 403, 429].includes(codigo) || /just a moment|access denied|attention required|are you a robot|captcha|un momento…/i.test(titulo)) {
      return responder({ error: BLOQUEADA }, 422);
    }
    if (codigo >= 400) return responder({ error: ROTA }, 422);
    // Por si la dirección redirige a un sitio que no corresponde (acortadores, por ejemplo).
    const final = URL.canParse(datos?.metadata?.url) ? new URL(datos.metadata.url).hostname : "";
    if (final && !(await apta(final))) return responder({ error: PROHIBIDA }, 422);
    const foto = datos?.screenshot;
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
    return responder({ error: "Esa página no se dejó fotografiar. Prueba con otra." }, 502);
  }
});
