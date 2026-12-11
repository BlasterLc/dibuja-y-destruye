# Dibuja con qué destruirla 💥

**Dibuja cualquier cosa y mira cómo hace pedazos una página web.**

### 👉 [dibuja-y-destruye.vercel.app](https://dibuja-y-destruye.vercel.app)

Sin registro y pensado para el celular. Construido en el **Supabase Builder Day Santiago**.

## Cómo se juega

1. **Dibuja** lo que quieras, con varios trazos y colores.
2. Toca **¡Soltar!** Tu dibujo cobra peso y cae sobre la página.
3. La **IA adivina qué es** y lo grita.
4. Usa un **poder** según lo que sea: explosión, fuego, hielo, rayo, ola, zarpazo o aplastón.
5. **Cobra vida**: camina, vuela, rebota o salta rompiendo lo que queda.

¿No quieres dibujar?

- **Armas:** lanzallamas 🔥, bomba 💣, rayo ⚡, chancla voladora 🩴, pisotón 🦶, paloma 🐦 y ovni 🛸.
- **Cosas listas para lanzar:** bomba, cohete, gato, pez, rayo y mono de nieve.

¿Y la víctima? Una web conocida al azar, o **la tuya**: pega la URL y destrúyela, pantalla por pantalla.

## 📺 Pantalla grande, todos contra la misma página

Abre [dibuja-y-destruye.vercel.app/?pantalla](https://dibuja-y-destruye.vercel.app/?pantalla) en un computador o proyector. La gente escanea el QR, pone su nombre, dibuja en su celular y **su dibujo cae en la pantalla grande en vivo**. Una barra muestra cuánto llevan destruido entre todos.

## Cómo usa Supabase

| Función | Para qué |
|---|---|
| **Database** | Guarda cada destrucción (dibujo, nombre, % de daño). Permisos con Row Level Security. |
| **Realtime** | El muro y el ranking se actualizan en vivo, y la pantalla grande recibe los dibujos de todos. |
| **Edge Functions** | `juez`: Gemini reconoce el dibujo y elige poder y movimiento.<br>`voz`: ElevenLabs grita el resultado.<br>`captura`: Firecrawl fotografía la URL que pegues, con límite de uso. |

Las claves de las APIs viven como secretos en las Edge Functions. La clave `anon` que está en `config.js` es pública por diseño.

Los dibujos ofensivos que la IA detecta no se publican en el muro ni en el ranking.

## Cómo está hecho

HTML, CSS y JavaScript sin build. [Matter.js](https://brm.io/matter-js/) para la física: la página es una imagen cortada en cuadritos quietos que se sueltan al recibir un golpe. Deploy en Vercel.

| Archivo | Qué hace |
|---|---|
| `app.js` | Dibujo, física y turnos del juego |
| `poderes.js`, `vida.js` | Los ataques y los dibujos que cobran vida |
| `armas.js`, `cosas.js` | Armas y cosas prehechas |
| `db.js`, `marcador.js` | Muro y ranking con Supabase |
| `juez.js`, `voz.js`, `sonido.js` | IA, voz y efectos de sonido |
| `webpropia.js`, `conocidas.js` | Las páginas víctimas |
| `pantalla.js` | Modo pantalla grande con QR |
| `supabase/functions/` | Las tres Edge Functions |

## Correrlo

```bash
npx serve .
```
