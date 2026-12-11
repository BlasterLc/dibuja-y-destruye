// Modo pantalla grande (?pantalla): la gente escanea el QR, dibuja en su celular
// y su dibujo cae aquí. Funciona con Supabase Realtime.
import { cliente } from './db.js';

const parametros = new URLSearchParams(location.search);
if (parametros.has('pantalla')) iniciar();
else if (parametros.has('unirse')) pedirNombre();
else if (matchMedia('(pointer: coarse)').matches) {
  // En el celular, antes del primer dibujo sin nombre, se pide.
  document.addEventListener('pointerdown', function frenar(e) {
    if (e.target.id !== 'lienzo' || document.getElementById('apodo').value.trim()) return;
    e.stopPropagation();
    e.preventDefault();
    if (!document.getElementById('unirse')) pedirNombre();
  }, true);
}

// Quien llega por el QR pone su nombre antes de jugar.
async function pedirNombre() {
  const campo = document.getElementById('apodo');
  const estilo = document.createElement('link');
  estilo.rel = 'stylesheet';
  estilo.href = new URL('pantalla.css', import.meta.url).href;
  document.head.append(estilo);
  const ventana = document.createElement('form');
  ventana.id = 'unirse';
  ventana.innerHTML = `
    <label for="unirse-nombre">¿Cómo te llamas?</label>
    <p>Tu dibujo va a caer en la pantalla grande con tu nombre.</p>
    <input id="unirse-nombre" maxlength="20" placeholder="tu nombre" autocomplete="off" required>
    <button type="submit">¡A destruir!</button>`;
  document.body.append(ventana);
  const nombre = ventana.querySelector('input');
  nombre.value = localStorage.getItem('apodo') || '';
  ventana.addEventListener('submit', async (e) => {
    e.preventDefault();
    const elegido = nombre.value.trim();
    if (!elegido) return nombre.focus();
    campo.value = elegido;
    campo.dispatchEvent(new Event('input'));
    nombre.blur();
    ventana.remove();
    while (!window.juego?.listo) await new Promise((ok) => setTimeout(ok, 100));
    window.juego.empezar();
    window.scrollTo(0, 0);
    document.getElementById('pista').textContent = `${elegido}, dibuja y toca ¡Soltar!`;
  });
}

async function iniciar() {
  const hoja = document.createElement('link');
  hoja.rel = 'stylesheet';
  hoja.href = new URL('pantalla.css', import.meta.url).href;
  await new Promise((ok) => {
    hoja.onload = hoja.onerror = ok;
    document.head.append(hoja);
  });
  document.body.classList.add('pantalla');

  const direccion = location.origin + location.pathname;
  const panel = document.createElement('aside');
  panel.id = 'panel-qr';
  panel.innerHTML = `
    <p class="llamado">Escanea y destruye</p>
    <p class="direccion"></p>
    <div class="avance"><span>Entre todos: 0% destruida</span><div><i></i></div></div>
    <p class="cuenta"><strong>0</strong> ataques en vivo</p>
    <ol></ol>
    <a class="volver">← Volver al juego</a>`;
  panel.querySelector('.volver').href = location.pathname;
  panel.querySelector('.direccion').textContent = direccion.replace(/^https?:\/\/|\/$/g, '');
  const qr = new Image();
  qr.alt = 'Código QR del juego';
  document.body.append(panel);
  import('https://esm.sh/qrcode@1.5.4').then(async (m) => {
    const QR = m.default || m;
    qr.src = await QR.toDataURL(`${direccion}?unirse`, { width: 600, margin: 1 });
    panel.querySelector('.llamado').after(qr);
  }).catch((e) => console.warn('Sin QR:', e.message));

  while (!window.juego?.listo) await new Promise((ok) => setTimeout(ok, 100));
  window.juego.empezar();
  const pista = document.getElementById('pista');
  pista.textContent = 'Dibuja en tu celular y cae aquí';

  // Lo dibujado en esta misma pantalla ya cayó: que no caiga dos veces.
  let propios = 0;
  document.getElementById('soltar').addEventListener('click', () => propios++, true);
  const miNombre = () => document.getElementById('apodo').value.trim().slice(0, 20) || 'anónimo';

  const cola = [];
  let ocupado = false;
  let cambiando = false;
  setInterval(() => {
    const p = window.juego.porcentaje();
    panel.querySelector('.avance span').textContent = `Entre todos: ${p}% destruida`;
    panel.querySelector('.avance i').style.width = `${p}%`;
    if (p < 80 || cambiando) return;
    cambiando = true;
    pista.textContent = '¡La destruyeron entre todos! Viene otra…';
    setTimeout(async () => {
      await window.juego.otraPagina();
      cambiando = false;
    }, 3500);
  }, 400);
  let total = 0;
  const MOVIMIENTOS = ['camina', 'vuela', 'rebota', 'salta'];
  const alAzar = (lista) => lista[Math.floor(Math.random() * lista.length)];

  function atender() {
    if (ocupado || cambiando || !cola.length) return;
    ocupado = true;
    const fila = cola.shift();
    const apodo = String(fila.apodo);
    window.juego.lanzar(fila.dibujo, {
      objeto: `${fila.objeto}, de ${apodo}`,
      grito: `¡${apodo.toUpperCase().slice(0, 12)}!`,
      comentario: '',
      // Sin poder especial: uno solo no debe arrasar con todo.
      poder: '',
      movimiento: alAzar(MOVIMIENTOS),
    });
    pista.textContent = `${apodo} ataca con ${fila.objeto}`;
    setTimeout(() => {
      ocupado = false;
      atender();
    }, 1800);
  }

  function anotar(fila) {
    panel.querySelector('strong').textContent = ++total;
    const li = document.createElement('li');
    li.textContent = `${fila.apodo}: ${fila.objeto}`;
    const lista = panel.querySelector('ol');
    lista.prepend(li);
    while (lista.children.length > 4) lista.lastElementChild.remove();
  }

  // Por si algo quedó en la fila mientras cambiaba la página.
  setInterval(atender, 1000);

  const sb = await cliente;
  if (!sb) return;
  sb.channel('pantalla')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'destrucciones' }, ({ new: fila }) => {
      if (!Array.isArray(fila.dibujo) || /censurad/i.test(fila.objeto)) return;
      anotar(fila);
      if (propios && fila.apodo === miNombre()) {
        propios--;
        return;
      }
      cola.push(fila);
      atender();
    })
    .subscribe();
}
