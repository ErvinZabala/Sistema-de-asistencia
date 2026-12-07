import { ErrorReglaNegocio, ErrorValidacion } from '../errores.js';
import { esMesValido } from '../valores/Fecha.js';

export const EstadoPlanilla = Object.freeze({
  BORRADOR: 'borrador',
  ENVIADA: 'enviada',
  OBSERVADA: 'observada',
  VALIDADA: 'validada',
});

const LARGO_MINIMO_OBSERVACION = 10;

/**
 * Aggregate Planilla mensual de un curso: el circuito que vuelve oficial la
 * asistencia. Borrador → Enviada (docente) → Validada (coordinación), o bien
 * Enviada → Observada (vuelve al docente con un motivo) → Enviada de nuevo.
 * Enviada o validada = bloqueada: nadie puede modificar las clases del mes.
 */
export class Planilla {
  #eventos = [];

  constructor({ cursoId, mes, estado = EstadoPlanilla.BORRADOR, eventos = [] }) {
    if (!cursoId) throw new ErrorValidacion('La planilla necesita un curso.', 'cursoId');
    if (!esMesValido(mes)) throw new ErrorValidacion('El mes de la planilla no es válido.', 'mes');
    if (!Object.values(EstadoPlanilla).includes(estado)) throw new ErrorValidacion('Estado de planilla desconocido.', 'estado');
    this.cursoId = cursoId;
    this.mes = mes;
    this.estado = estado;
    this.#eventos = eventos.map((e) => Object.freeze({ ...e }));
  }

  static idDe(cursoId, mes) { return `${cursoId}:${mes}`; }

  get id() { return Planilla.idDe(this.cursoId, this.mes); }

  get eventos() { return [...this.#eventos]; }

  get bloqueada() { return this.estado === EstadoPlanilla.ENVIADA || this.estado === EstadoPlanilla.VALIDADA; }

  get ultimoEvento() { return this.#eventos.at(-1) ?? null; }

  #registrar(tipo, actor, momento, nota = null) {
    if (!actor) throw new ErrorValidacion('Falta quién realiza la acción.', 'actor');
    this.#eventos.push(Object.freeze({ tipo, actor, momento, nota }));
  }

  /** El docente envía la planilla. Regla: no puede haber clases sin registrar en el mes. */
  enviar({ actor, momento, clasesSinRegistrar = 0 }) {
    if (this.estado !== EstadoPlanilla.BORRADOR && this.estado !== EstadoPlanilla.OBSERVADA) {
      throw new ErrorReglaNegocio('Solo se envía una planilla en borrador u observada.');
    }
    if (clasesSinRegistrar > 0) {
      throw new ErrorReglaNegocio(`Faltan ${clasesSinRegistrar} clase(s) por registrar en el mes antes de enviar la planilla.`);
    }
    this.estado = EstadoPlanilla.ENVIADA;
    this.#registrar('enviada', actor, momento);
  }

  /** Coordinación valida: la planilla queda oficial y bloqueada. */
  validar({ actor, momento }) {
    if (this.estado !== EstadoPlanilla.ENVIADA) throw new ErrorReglaNegocio('Solo se valida una planilla enviada por el docente.');
    this.estado = EstadoPlanilla.VALIDADA;
    this.#registrar('validada', actor, momento);
  }

  /** Coordinación devuelve la planilla al docente con un motivo. */
  observar({ actor, momento, motivo }) {
    if (this.estado !== EstadoPlanilla.ENVIADA) throw new ErrorReglaNegocio('Solo se observa una planilla enviada por el docente.');
    const nota = String(motivo ?? '').trim();
    if (nota.length < LARGO_MINIMO_OBSERVACION) {
      throw new ErrorValidacion(`Explica la observación (mínimo ${LARGO_MINIMO_OBSERVACION} caracteres).`, 'motivo');
    }
    this.estado = EstadoPlanilla.OBSERVADA;
    this.#registrar('observada', actor, momento, nota);
  }

  /** Coordinación reabre una planilla validada (corrección excepcional, con motivo). */
  reabrir({ actor, momento, motivo }) {
    if (this.estado !== EstadoPlanilla.VALIDADA) throw new ErrorReglaNegocio('Solo se reabre una planilla validada.');
    const nota = String(motivo ?? '').trim();
    if (nota.length < LARGO_MINIMO_OBSERVACION) {
      throw new ErrorValidacion(`Explica por qué se reabre (mínimo ${LARGO_MINIMO_OBSERVACION} caracteres).`, 'motivo');
    }
    this.estado = EstadoPlanilla.OBSERVADA;
    this.#registrar('reabierta', actor, momento, nota);
  }
}
