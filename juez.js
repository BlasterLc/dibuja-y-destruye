const GRITOS = ['¡KABOOM!', '¡PAFFF!', '¡BRUTAL!', '¡ADIÓS!', '¡CATAPLÚN!'];

// Reacción al dibujo. Por ahora al azar.
export async function juzgar() {
  return { objeto: '', grito: GRITOS[Math.floor(Math.random() * GRITOS.length)] };
}
