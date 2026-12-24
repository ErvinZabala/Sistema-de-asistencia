import { ErrorValidacion } from '../errores.js';

/**
 * Niveles del Subsistema de Educación Regular (Ley 070 Avelino Siñani – Elizardo Pérez):
 * Inicial en Familia Comunitaria escolarizada (1.ª y 2.ª sección),
 * Primaria Comunitaria Vocacional (1.° a 6.°) y Secundaria Comunitaria Productiva (1.° a 6.°).
 */
export const NIVELES = Object.freeze({
  inicial: Object.freeze({ clave: 'inicial', nombre: 'Educación Inicial en Familia Comunitaria', corto: 'Inicial', grados: 2, orden: 1 }),
  primaria: Object.freeze({ clave: 'primaria', nombre: 'Educación Primaria Comunitaria Vocacional', corto: 'Primaria', grados: 6, orden: 2 }),
  secundaria: Object.freeze({ clave: 'secundaria', nombre: 'Educación Secundaria Comunitaria Productiva', corto: 'Secundaria', grados: 6, orden: 3 }),
});

export const TURNOS = Object.freeze({ manana: 'Mañana', tarde: 'Tarde' });

export function nivel(clave) {
  const n = NIVELES[clave];
  if (!n) throw new ErrorValidacion('El nivel debe ser inicial, primaria o secundaria.', 'nivel');
  return n;
}

/** "2.ª sección" en inicial; "3.°" en primaria y secundaria. */
export const nombreGrado = (claveNivel, grado) => (claveNivel === 'inicial' ? `${grado}.ª sección` : `${grado}.°`);

/** Edad habitual al cumplir años en la gestión (4 y 5 en inicial, 6 a 11 en primaria, 12 a 17 en secundaria). */
export const edadEsperada = (claveNivel, grado) => ({ inicial: 3, primaria: 5, secundaria: 11 })[claveNivel] + grado;
