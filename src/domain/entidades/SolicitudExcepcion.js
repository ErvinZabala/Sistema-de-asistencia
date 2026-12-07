import { ErrorReglaNegocio, ErrorValidacion } from '../errores.js';
import { texto } from '../valores/Texto.js';

export const EstadoExcepcion = Object.freeze({ PENDIENTE: 'pendiente', APROBADA: 'aprobada', RECHAZADA: 'rechazada' });

/**
 * Entidad Solicitud de excepción: el estudiante que no llega al mínimo para el
 * examen, pero sí al mínimo con excepción, presenta justificativos y
 * coordinación decide. Si se aprueba, queda "habilitado por excepción".
 */
export class SolicitudExcepcion {
  constructor({ id, estudianteId, cursoId, motivo, respaldo, creadaEn, estado = EstadoExcepcion.PENDIENTE, resolucion = null }) {
    if (!id) throw new ErrorValidacion('La solicitud necesita un identificador.', 'id');
    if (!estudianteId || !cursoId) throw new ErrorValidacion('La solicitud necesita estudiante y curso.', 'cursoId');
    this.id = id;
    this.estudianteId = estudianteId;
    this.cursoId = cursoId;
    this.motivo = texto(motivo, 'motivo', 'El motivo', { min: 10, max: 300 });
    this.respaldo = texto(respaldo, 'respaldo', 'El documento de respaldo', { min: 3, max: 120 });
    this.creadaEn = creadaEn;
    this.estado = estado;
    this.resolucion = resolucion ? Object.freeze({ ...resolucion }) : null;
  }

  get pendiente() { return this.estado === EstadoExcepcion.PENDIENTE; }

  #resolver(estado, { actor, momento, observacion = null }) {
    if (!this.pendiente) throw new ErrorReglaNegocio('La solicitud ya fue resuelta.');
    if (!actor) throw new ErrorValidacion('Falta quién resuelve la solicitud.', 'actor');
    this.estado = estado;
    this.resolucion = Object.freeze({ actor, momento, observacion: observacion ? String(observacion).trim() : null });
  }

  aprobar(datos) { this.#resolver(EstadoExcepcion.APROBADA, datos); }

  rechazar(datos) {
    if (!String(datos?.observacion ?? '').trim()) throw new ErrorValidacion('Indica el motivo del rechazo.', 'observacion');
    this.#resolver(EstadoExcepcion.RECHAZADA, datos);
  }
}
