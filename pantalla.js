// Modo pantalla grande (?pantalla): la gente escanea el QR, dibuja en su celular
// y su dibujo cae aquí. Funciona con Supabase Realtime.
import { cliente } from './db.js';

if (new URLSearchParams(location.search).has('pantalla')) iniciar();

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
    qr.src = await QR.toDataURL(direccion, { width: 600, margin: 1 });
    panel.querySelector('.llamado').after(qr);
  }).catch((e) => console.warn('Sin QR:', e.message));

  while (!window.juego?.listo) await new Promise((ok) => setTimeout(ok, 100));
  window.juego.empezar();
  const pista = document.getElementById('pista');
  pista.textContent = 'Dibuja en tu celular y cae aquí';

  const cola = [];
  let ocupado = false;
  let total = 0;
  const PODERES = ['explosion', 'fuego', 'hielo', 'rayo', 'ola', 'zarpazo', 'aplastar'];
  const MOVIMIENTOS = ['camina', 'vuela', 'rebota', 'salta'];
  const alAzar = (lista) => lista[Math.floor(Math.random() * lista.length)];

  async function atender() {
    if (ocupado || !cola.length) return;
    ocupado = true;
    if (window.juego.porcentaje() > 70) await window.juego.otraPagina();
    const fila = cola.shift();
    const apodo = String(fila.apodo);
    window.juego.lanzar(fila.dibujo, {
      objeto: `${fila.objeto}, de ${apodo}`,
      grito: `¡${apodo.toUpperCase().slice(0, 12)}!`,
      comentario: '',
      poder: alAzar(PODERES),
      movimiento: alAzar(MOVIMIENTOS),
    });
    pista.textContent = `${apodo} ataca con ${fila.objeto}`;
    setTimeout(() => {
      ocupado = false;
      atender();
    }, 5500);
  }

  function anotar(fila) {
    panel.querySelector('strong').textContent = ++total;
    const li = document.createElement('li');
    li.textContent = `${fila.apodo}: ${fila.objeto}`;
    const lista = panel.querySelector('ol');
    lista.prepend(li);
    while (lista.children.length > 4) lista.lastElementChild.remove();
  }

  const sb = await cliente;
  if (!sb) return;
  sb.channel('pantalla')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'destrucciones' }, ({ new: fila }) => {
      if (!Array.isArray(fila.dibujo) || /censurad/i.test(fila.objeto)) return;
      anotar(fila);
      cola.push(fila);
      atender();
    })
    .subscribe();
}
