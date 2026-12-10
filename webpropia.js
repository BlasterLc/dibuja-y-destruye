// "Destruye tu propia página": pega una dirección, la Edge Function "captura"
// le saca una foto y el juego la usa (evento "pagina-propia").
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

const estilo = document.createElement('link');
estilo.rel = 'stylesheet';
estilo.href = new URL('webpropia.css', import.meta.url).href;
document.head.append(estilo);

const form = document.createElement('form');
form.id = 'webpropia';
form.noValidate = true;
form.innerHTML = `
  <label for="webpropia-url">Destruye <em>tu propia</em> página</label>
  <div class="fila">
    <input id="webpropia-url" type="text" inputmode="url" maxlength="500" placeholder="tuweb.com"
      autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="go">
    <button type="submit">Traerla</button>
  </div>
  <p id="webpropia-estado" role="status"></p>`;
document.getElementById('muro').before(form);

const campo = form.querySelector('input');
const boton = form.querySelector('button');
const estado = form.querySelector('#webpropia-estado');

// Agrega https:// si falta y descarta todo lo que no sea una web.
function normalizar(texto) {
  const t = texto.trim();
  if (!t || /\s/.test(t)) return null;
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(t) ? t : `https://${t}`);
    return ['http:', 'https:'].includes(u.protocol) && u.hostname.includes('.') ? u.href : null;
  } catch {
    return null;
  }
}

function decirEstado(texto, error = false) {
  estado.textContent = texto;
  estado.classList.toggle('error', error);
}

function cargar(src) {
  return new Promise((ok, mal) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => mal(new Error('No pude abrir la foto'));
    img.src = src;
  });
}

// Una parte casi de un solo color no tiene gracia romperla.
function vacia(lienzo) {
  const chico = document.createElement('canvas');
  chico.width = 36;
  chico.height = 42;
  const g = chico.getContext('2d', { willReadFrequently: true });
  g.drawImage(lienzo, 0, 0, 36, 42);
  const d = g.getImageData(0, 0, 36, 42).data;
  const cuenta = new Map();
  for (let i = 0; i < d.length; i += 4) {
    const tono = ((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4);
    cuenta.set(tono, (cuenta.get(tono) || 0) + 1);
  }
  return Math.max(...cuenta.values()) > (d.length / 4) * 0.95;
}

// Corta la foto alta en pantallas (360x420) hacia abajo, saltando las vacías.
async function cortar(foto) {
  const alto = Math.round(foto.naturalWidth * 7 / 6);
  const total = Math.max(1, Math.round(foto.naturalHeight / alto));
  if (total === 1) return [foto];
  const partes = [];
  for (let i = 0; i < total; i++) {
    const c = document.createElement('canvas');
    c.width = foto.naturalWidth;
    c.height = alto;
    c.getContext('2d').drawImage(foto, 0, -i * alto);
    if (i === 0 || !vacia(c)) partes.push(await cargar(c.toDataURL('image/jpeg', 0.9)));
  }
  return partes;
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const url = normalizar(campo.value);
  if (!url) return decirEstado('Escribe una dirección, por ejemplo wikipedia.org', true);

  campo.blur();
  boton.disabled = true;
  form.classList.add('cargando');
  decirEstado('Sacándole una foto a tu víctima… (unos 15 segundos)');
  try {
    const r = await fetch(`${SUPABASE_URL}/functions/v1/captura`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${SUPABASE_KEY}`, apikey: SUPABASE_KEY },
      body: JSON.stringify({ url }),
      signal: AbortSignal.timeout(65000),
    });
    const datos = await r.json().catch(() => ({}));
    if (!r.ok || !datos.imagen) throw new Error(datos.error || 'No pude sacar la foto. Prueba otra vez');
    const imagenes = await cortar(await cargar(datos.imagen));
    decirEstado('¡Lista! A destruirla.');
    window.dispatchEvent(new CustomEvent('pagina-propia', { detail: { imagen: imagenes[0], imagenes, url } }));
  } catch (err) {
    // Los errores de red del navegador vienen en inglés; no se muestran.
    const propio = err.name === 'Error';
    decirEstado(propio ? err.message : 'Se cortó la conexión. Prueba otra vez', true);
  } finally {
    boton.disabled = false;
    form.classList.remove('cargando');
  }
});
