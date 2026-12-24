import { ErrorNoEncontrado, ErrorValidacion } from '../errores.js';
import { EstadoAsistencia, ESTADOS, conteoVacio, esEstadoValido } from '../valores/EstadoAsistencia.js';
import { esFechaValida } from '../valores/Fecha.js';

export const LARGO_MAXIMO_NOTA = 120;

/**
 * Aggregate Lista diaria: la asistencia de un paralelo en un día de clases.
 * Al abrirla, todos figuran presentes y solo se marcan las excepciones.
 * Una licencia siempre lleva su motivo.
 */
export class ListaDiaria {
  #registros = new Map();

  constructor({ paraleloId, fecha, registros = [], registradaPor = null, registradaEn = null }) {
    if (!paraleloId) throw new ErrorValidacion('La lista necesita un paralelo.', 'paraleloId');
    if (!esFechaValida(fecha)) throw new ErrorValidacion('La fecha de la lista no es válida.', 'fecha');
    this.paraleloId = paraleloId;
    this.fecha = fecha;
    this.registradaPor = registradaPor;
    this.registradaEn = registradaEn;
    registros.forEach((r) => this.#registros.set(r.estudianteId, ListaDiaria.#registro(r.estudianteId, r.estado, r.nota)));
  }

  static idDe(paraleloId, fecha) { return `${paraleloId}:${fecha}`; }

  /** Lista nueva: todos presentes, salvo quienes tienen licencia registrada para ese día. */
  static iniciar({ paraleloId, fecha }, estudianteIds, licencias = new Map()) {
    const lista = new ListaDiaria({ paraleloId, fecha });
    return lista.sincronizar(estudianteIds, licencias);
  }

  static #registro(estudianteId, estado, nota = '') {
    if (!esEstadoValido(estado)) throw new ErrorValidacion(`Estado inválido: "${estado}". Use: ${ESTADOS.join(', ')}.`, 'estado');
    const limpia = String(nota ?? '').trim();
    if (limpia.length > LARGO_MAXIMO_NOTA) {
      throw new ErrorValidacion(`La nota no puede superar ${LARGO_MAXIMO_NOTA} caracteres.`, 'nota', { estudiantes: [estudianteId] });
    }
    return Object.freeze({ estudianteId, estado, nota: estado === EstadoAsistencia.PRESENTE ? '' : limpia });
  }

  get id() { return ListaDiaria.idDe(this.paraleloId, this.fecha); }

  get registros() { return [...this.#registros.values()]; }

  get registrada() { return this.registradaEn !== null; }

  registroDe(estudianteId) { return this.#registros.get(estudianteId) ?? null; }

  /**
   * Ajusta la lista a quienes figuran ese día: agrega a los nuevos (presentes,
   * o con licencia si la tienen) y quita a los retirados.
   */
  sincronizar(estudianteIds, licencias = new Map()) {
    const vigentes = new Set(estudianteIds);
    estudianteIds.forEach((id) => {
      if (this.#registros.has(id)) return;
      const motivo = licencias.get(id);
      this.#registros.set(id, ListaDiaria.#registro(id, motivo ? EstadoAsistencia.LICENCIA : EstadoAsistencia.PRESENTE, motivo ?? ''));
    });
    [...this.#registros.keys()].forEach((id) => { if (!vigentes.has(id)) this.#registros.delete(id); });
    return this;
  }

  marcar(estudianteId, estado, nota = '') {
    if (!this.#registros.has(estudianteId)) throw new ErrorNoEncontrado('El estudiante no figura en esta lista.', { estudianteId });
    this.#registros.set(estudianteId, ListaDiaria.#registro(estudianteId, estado, nota));
  }

  licenciasSinMotivo() {
    return this.registros.filter((r) => r.estado === EstadoAsistencia.LICENCIA && r.nota.length < 3).map((r) => r.estudianteId);
  }

  /** Regla: no se registra una licencia sin motivo. */
  registrar({ actor, momento }) {
    if (this.#registros.size === 0) throw new ErrorValidacion('El paralelo no tiene estudiantes inscritos.', 'registros');
    if (!actor) throw new ErrorValidacion('Falta quién pasa lista.', 'actor');
    const pendientes = this.licenciasSinMotivo();
    if (pendientes.length) {
      throw new ErrorValidacion(pendientes.length === 1 ? 'Falta el motivo de una licencia.' : `Falta el motivo de ${pendientes.length} licencias.`, 'nota', { estudiantes: pendientes });
    }
    this.registradaPor = actor;
    this.registradaEn = momento;
  }

  conteo() {
    const c = conteoVacio();
    this.registros.forEach((r) => { c[r.estado] += 1; });
    return c;
  }
}
