import { ErrorValidacion } from '../errores.js';

const PATRON_ISO = /^\d{4}-\d{2}-\d{2}$/;

/** Valida una fecha 'AAAA-MM-DD' (fecha de calendario, sin hora ni zona horaria). */
export function esFechaValida(texto) {
  if (typeof texto !== 'string' || !PATRON_ISO.test(texto)) return false;
  const [a, m, d] = texto.split('-').map(Number);
  const fecha = new Date(Date.UTC(a, m - 1, d));
  return fecha.getUTCFullYear() === a && fecha.getUTCMonth() === m - 1 && fecha.getUTCDate() === d;
}

/**
 * Regla de negocio: solo se registra asistencia de hoy o de días pasados.
 * `hoy` llega desde fuera (puerto Reloj) para que el dominio sea determinista.
 */
export function validarFechaDeSesion(fecha, hoy) {
  if (!esFechaValida(fecha)) {
    throw new ErrorValidacion('La fecha no es válida (formato AAAA-MM-DD).', 'fecha');
  }
  if (fecha > hoy) {
    throw new ErrorValidacion('No se puede registrar asistencia de una fecha futura.', 'fecha');
  }
  return fecha;
}
