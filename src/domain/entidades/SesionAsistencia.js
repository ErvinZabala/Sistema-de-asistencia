import { ErrorNoEncontrado, ErrorValidacion } from '../errores.js';
import { EstadoAsistencia, ESTADOS, esEstadoValido } from '../valores/EstadoAsistencia.js';
import { esFechaValida } from '../valores/Fecha.js';
import { TipoClase } from '../valores/BloqueHorario.js';

export const LARGO_MINIMO_JUSTIFICACION = 5;
export const LARGO_MAXIMO_JUSTIFICACION = 200;

/**
 * Aggregate Clase (sesión de asistencia): un bloque del horario de un curso
 * en una fecha concreta. Se identifica por curso + fecha + hora de inicio,
 * así un curso puede tener dos clases el mismo día.
 * Si se puede editar o no lo decide la Planilla del mes (enviada o validada = bloqueada).
 */
export class SesionAsistencia {
  #registros = new Map();

  constructor({ cursoId, fecha, inicio, tipo = TipoClase.TEORIA, registros = [], registradaEn = null }) {
    if (!cursoId) throw new ErrorValidacion('La clase necesita un curso.', 'cursoId');
    if (!esFechaValida(fecha)) throw new ErrorValidacion('La fecha de la clase no es válida.', 'fecha');
    if (!/^\d{2}:\d{2}$/.test(inicio ?? '')) throw new ErrorValidacion('La clase necesita su hora de inicio.', 'inicio');
    this.cursoId = cursoId;
    this.fecha = fecha;
    this.inicio = inicio;
    this.tipo = tipo;
    this.registradaEn = registradaEn;
    registros.forEach((r) => this.#registros.set(r.estudianteId, SesionAsistencia.#registro(r.estudianteId, r.estado, r.justificacion)));
  }

  static idDe(cursoId, fecha, inicio) {
    return `${cursoId}:${fecha}:${inicio}`;
  }

  /** Clase nueva con todos los inscritos como presentes (solo se marcan las excepciones). */
  static iniciar({ cursoId, fecha, inicio, tipo }, estudianteIds) {
    const s = new SesionAsistencia({ cursoId, fecha, inicio, tipo });
    estudianteIds.forEach((id) => s.#registros.set(id, SesionAsistencia.#registro(id, EstadoAsistencia.PRESENTE)));
    return s;
  }

  static #registro(estudianteId, estado, justificacion = '') {
    if (!esEstadoValido(estado)) throw new ErrorValidacion(`Estado inválido: "${estado}". Use: ${ESTADOS.join(', ')}.`, 'estado');
    const textoJ = estado === EstadoAsistencia.LICENCIA ? String(justificacion ?? '').trim() : '';
    if (textoJ.length > LARGO_MAXIMO_JUSTIFICACION) {
      throw new ErrorValidacion(`El motivo no puede superar ${LARGO_MAXIMO_JUSTIFICACION} caracteres.`, 'justificacion', { estudiantes: [estudianteId] });
    }
    return Object.freeze({ estudianteId, estado, justificacion: textoJ });
  }

  get id() { return SesionAsistencia.idDe(this.cursoId, this.fecha, this.inicio); }

  get registros() { return [...this.#registros.values()]; }

  get registrada() { return this.registradaEn !== null; }

  registroDe(estudianteId) { return this.#registros.get(estudianteId) ?? null; }

  /** Ajusta la lista a los inscritos vigentes en la fecha (nuevos como presentes, retirados fuera). */
  sincronizar(estudianteIds) {
    const vigentes = new Set(estudianteIds);
    estudianteIds.forEach((id) => {
      if (!this.#registros.has(id)) this.#registros.set(id, SesionAsistencia.#registro(id, EstadoAsistencia.PRESENTE));
    });
    [...this.#registros.keys()].forEach((id) => { if (!vigentes.has(id)) this.#registros.delete(id); });
    return this;
  }

  marcar(estudianteId, estado, justificacion = '') {
    if (!this.#registros.has(estudianteId)) {
      throw new ErrorNoEncontrado('El estudiante no figura en esta clase.', { estudianteId });
    }
    this.#registros.set(estudianteId, SesionAsistencia.#registro(estudianteId, estado, justificacion));
  }

  licenciasSinMotivo() {
    return this.registros
      .filter((r) => r.estado === EstadoAsistencia.LICENCIA && r.justificacion.length < LARGO_MINIMO_JUSTIFICACION)
      .map((r) => r.estudianteId);
  }

  /** Regla: no se registra una licencia sin motivo. */
  registrar(momento) {
    if (this.#registros.size === 0) throw new ErrorValidacion('La clase no tiene estudiantes inscritos.', 'registros');
    const pendientes = this.licenciasSinMotivo();
    if (pendientes.length) {
      throw new ErrorValidacion(
        `Hay ${pendientes.length} licencia(s) sin motivo (mínimo ${LARGO_MINIMO_JUSTIFICACION} caracteres).`,
        'justificacion',
        { estudiantes: pendientes },
      );
    }
    this.registradaEn = momento;
  }

  conteo(idsVigentes = null) {
    const conteo = { presente: 0, tardanza: 0, ausente: 0, licencia: 0 };
    this.registros
      .filter((r) => !idsVigentes || idsVigentes.has(r.estudianteId))
      .forEach((r) => { conteo[r.estado] += 1; });
    return conteo;
  }
}
