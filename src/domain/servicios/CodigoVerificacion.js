const ALFABETO = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // sin 0/O ni 1/I para evitar confusiones

/** FNV-1a de 32 bits: determinista, sin dependencias. */
function fnv1a(texto) {
  let h = 0x811c9dc5;
  for (const c of texto) {
    h ^= c.codePointAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/**
 * Código de verificación de un reporte oficial: depende del contenido, así que
 * cualquier cambio en los datos produce otro código (permite verificar que una
 * impresión corresponde a lo registrado).
 */
export function codigoVerificacion(prefijo, contenido) {
  let h = fnv1a(JSON.stringify(contenido));
  let sufijo = '';
  for (let i = 0; i < 6; i += 1) {
    sufijo += ALFABETO[h % ALFABETO.length];
    h = Math.floor(h / ALFABETO.length) || fnv1a(sufijo);
  }
  return `${prefijo}-${sufijo}`;
}
