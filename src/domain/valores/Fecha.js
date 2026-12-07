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

/** Suma (o resta) días a una fecha 'AAAA-MM-DD'. */
export function sumarDias(fechaIso, dias) {
  const [a, m, d] = fechaIso.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
}

const PATRON_MES = /^\d{4}-(0[1-9]|1[0-2])$/;

export const esMesValido = (mes) => typeof mes === 'string' && PATRON_MES.test(mes);

/** Mes 'AAAA-MM' de una fecha. */
export const mesDe = (fechaIso) => fechaIso.slice(0, 7);

/** Primer y último día de un mes 'AAAA-MM'. */
export function limitesDelMes(mes) {
  if (!esMesValido(mes)) throw new ErrorValidacion('El mes no es válido (formato AAAA-MM).', 'mes');
  const [a, m] = mes.split('-').map(Number);
  const ultimo = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return { desde: `${mes}-01`, hasta: `${mes}-${String(ultimo).padStart(2, '0')}` };
}

/** Meses 'AAAA-MM' entre dos fechas (inclusive). */
export function mesesEntre(desde, hasta) {
  const meses = [];
  let [a, m] = desde.slice(0, 7).split('-').map(Number);
  const fin = hasta.slice(0, 7);
  for (;;) {
    const mes = `${a}-${String(m).padStart(2, '0')}`;
    meses.push(mes);
    if (mes >= fin) break;
    m += 1;
    if (m > 12) { m = 1; a += 1; }
  }
  return meses;
}
