import { ErrorReglaNegocio, ErrorValidacion } from '../errores.js';
import { esFechaValida } from '../valores/Fecha.js';
import { texto } from '../valores/Texto.js';

export const TipoAccion = Object.freeze({
  llamada: 'Llamada a la familia',
  mensaje: 'Mensaje a la familia',
  citacion: 'Citación a la familia',
  entrevista: 'Entrevista con la familia',
  visita: 'Visita al domicilio',
  derivacion: 'Derivación (DNA, psicología…)',
});

export const ResultadoSeguimiento = Object.freeze({
  retorno: 'Volvió a asistir con regularidad',
  justificado: 'Las faltas estaban justificadas',
  traslado: 'Se trasladó a otra unidad educativa',
  abandono: 'Abandonó la escuela',
});

/**
 * Aggregate Seguimiento: el caso que regencia abre cuando un estudiante deja de
 * asistir. Reúne cada contacto con la familia hasta cerrarlo con un resultado.
 * Prevenir el abandono es el objetivo de toda la aplicación.
 */
export class Seguimiento {
  #acciones = [];

  constructor({ id, estudianteId, abiertoEn, motivo, abiertoPor, acciones = [], cierre = null }) {
    if (!id) throw new ErrorValidacion('El seguimiento necesita un identificador.', 'id');
    if (!estudianteId) throw new ErrorValidacion('Selecciona al estudiante.', 'estudianteId');
    if (!esFechaValida(abiertoEn)) throw new ErrorValidacion('La fecha de apertura no es válida.', 'abiertoEn');
    this.id = id;
    this.estudianteId = estudianteId;
    this.abiertoEn = abiertoEn;
    this.motivo = texto(motivo, 'motivo', 'El motivo', { min: 5, max: 160 });
    this.abiertoPor = abiertoPor;
    this.#acciones = acciones.map((a) => Object.freeze({ ...a }));
    this.cierre = cierre ? Object.freeze({ ...cierre }) : null;
  }

  get abierto() { return this.cierre === null; }

  get acciones() { return this.#acciones.toSorted((a, b) => a.fecha.localeCompare(b.fecha)); }

  get ultimaAccion() { return this.acciones.at(-1) ?? null; }

  registrarAccion({ tipo, fecha, detalle, actor }, hoy) {
    if (!this.abierto) throw new ErrorReglaNegocio('El seguimiento está cerrado.');
    if (!TipoAccion[tipo]) throw new ErrorValidacion('Selecciona el tipo de acción.', 'tipo');
    if (!esFechaValida(fecha) || fecha < this.abiertoEn || fecha > hoy) {
      throw new ErrorValidacion('La fecha debe estar entre la apertura del caso y hoy.', 'fecha');
    }
    if (!actor) throw new ErrorValidacion('Falta quién registra la acción.', 'actor');
    const accion = Object.freeze({ tipo, fecha, detalle: texto(detalle, 'detalle', 'El detalle', { min: 5, max: 300 }), actor });
    this.#acciones.push(accion);
    return accion;
  }

  /** Regla: un caso se cierra con un resultado y después de al menos un contacto con la familia. */
  cerrar({ resultado, fecha, nota = null, actor }, hoy) {
    if (!this.abierto) throw new ErrorReglaNegocio('El seguimiento ya está cerrado.');
    if (!this.#acciones.length) throw new ErrorReglaNegocio('Registra al menos un contacto con la familia antes de cerrar el caso.');
    if (!ResultadoSeguimiento[resultado]) throw new ErrorValidacion('Selecciona el resultado.', 'resultado');
    if (!esFechaValida(fecha) || fecha < this.abiertoEn || fecha > hoy) {
      throw new ErrorValidacion('La fecha de cierre debe estar entre la apertura y hoy.', 'fecha');
    }
    this.cierre = Object.freeze({ resultado, fecha, nota: texto(nota, 'nota', 'La nota', { min: 3, max: 200, requerido: false }), actor });
  }
}
