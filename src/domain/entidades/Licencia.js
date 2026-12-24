import { ErrorValidacion } from '../errores.js';
import { esFechaValida } from '../valores/Fecha.js';
import { texto } from '../valores/Texto.js';

export const DIAS_MAXIMOS_LICENCIA = 30;

const diasEntre = (a, b) => (Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000;

/**
 * Entidad Licencia: la familia avisa a regencia que el estudiante no asistirá
 * (salud, viaje, representación de la unidad educativa…). En esos días la lista
 * lo muestra con licencia y no se le cuenta como falta.
 */
export class Licencia {
  constructor({ id, estudianteId, desde, hasta = desde, motivo, solicitante, registradaPor, registradaEn }) {
    if (!id) throw new ErrorValidacion('La licencia necesita un identificador.', 'id');
    if (!estudianteId) throw new ErrorValidacion('Selecciona al estudiante.', 'estudianteId');
    if (!esFechaValida(desde)) throw new ErrorValidacion('La fecha de inicio no es válida.', 'desde');
    if (!esFechaValida(hasta) || hasta < desde) throw new ErrorValidacion('La licencia termina el mismo día o después de empezar.', 'hasta');
    if (diasEntre(desde, hasta) >= DIAS_MAXIMOS_LICENCIA) {
      throw new ErrorValidacion(`Una licencia dura como máximo ${DIAS_MAXIMOS_LICENCIA} días.`, 'hasta');
    }
    this.id = id;
    this.estudianteId = estudianteId;
    this.desde = desde;
    this.hasta = hasta;
    this.motivo = texto(motivo, 'motivo', 'El motivo', { min: 3, max: 80 });
    this.solicitante = texto(solicitante, 'solicitante', 'Quién la solicita', { min: 3, max: 80 });
    this.registradaPor = registradaPor;
    this.registradaEn = registradaEn;
    Object.freeze(this);
  }

  cubre(fecha) { return this.desde <= fecha && fecha <= this.hasta; }
}
