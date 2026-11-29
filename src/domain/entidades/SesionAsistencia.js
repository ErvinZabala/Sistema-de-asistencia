import { ErrorReglaNegocio, ErrorValidacion, ErrorNoEncontrado } from '../errores.js';
import { EstadoAsistencia, ESTADOS, esEstadoValido } from '../valores/EstadoAsistencia.js';
import { PoliticaAsistencia } from '../valores/PoliticaAsistencia.js';
import { esFechaValida, validarFechaDeSesion } from '../valores/Fecha.js';

export const LARGO_MINIMO_JUSTIFICACION = 5;
export const LARGO_MAXIMO_JUSTIFICACION = 200;

/**
 * Aggregate SesionAsistencia: la asistencia de un curso en una fecha.
 * Una sesión cerrada (guardada) es de solo lectura hasta que se reabre.
 */
export class SesionAsistencia {
  #registros = new Map();

  constructor({ cursoId, fecha, registros = [], cerrada = false, cerradaEn = null }) {
    if (!cursoId) throw new ErrorValidacion('La sesión necesita un curso.', 'cursoId');
    if (!esFechaValida(fecha)) throw new ErrorValidacion('La fecha de la sesión no es válida.', 'fecha');
    this.cursoId = cursoId;
    this.fecha = fecha;
    this.cerrada = Boolean(cerrada);
    this.cerradaEn = cerradaEn;
    registros.forEach(({ estudianteId, estado, justificacion }) => {
      this.#registros.set(estudianteId, SesionAsistencia.#crearRegistro(estudianteId, estado, justificacion));
    });
  }

  /** Abre una sesión nueva con todos los estudiantes del curso marcados como presentes. */
  static iniciar(curso, fecha, hoy) {
    validarFechaDeSesion(fecha, hoy);
    const sesion = new SesionAsistencia({ cursoId: curso.id, fecha });
    sesion.sincronizarCon(curso);
    return sesion;
  }

  static #crearRegistro(estudianteId, estado, justificacion = '') {
    if (!esEstadoValido(estado)) {
      throw new ErrorValidacion(`Estado de asistencia inválido: "${estado}". Use: ${ESTADOS.join(', ')}.`, 'estado');
    }
    const texto = estado === EstadoAsistencia.LICENCIA ? String(justificacion ?? '').trim() : '';
    if (texto.length > LARGO_MAXIMO_JUSTIFICACION) {
      throw new ErrorValidacion(
        `La justificación no puede superar ${LARGO_MAXIMO_JUSTIFICACION} caracteres.`,
        'justificacion',
        { estudiantes: [estudianteId] },
      );
    }
    return Object.freeze({ estudianteId, estado, justificacion: texto });
  }

  get id() {
    return `${this.cursoId}:${this.fecha}`;
  }

  get registros() {
    return [...this.#registros.values()];
  }

  registroDe(estudianteId) {
    return this.#registros.get(estudianteId) ?? null;
  }

  #asegurarAbierta() {
    if (this.cerrada) {
      throw new ErrorReglaNegocio('La asistencia de esta fecha ya fue guardada. Reábrala para editarla.');
    }
  }

  /** Agrega como "presente" a los estudiantes del curso que aún no tienen registro (solo si está abierta). */
  sincronizarCon(curso) {
    if (this.cerrada) return this;
    curso.estudiantes.forEach((e) => {
      if (!this.#registros.has(e.id)) {
        this.#registros.set(e.id, SesionAsistencia.#crearRegistro(e.id, EstadoAsistencia.PRESENTE));
      }
    });
    for (const id of [...this.#registros.keys()]) {
      if (!curso.tieneEstudiante(id)) this.#registros.delete(id);
    }
    return this;
  }

  marcar(estudianteId, estado, justificacion = '') {
    this.#asegurarAbierta();
    if (!this.#registros.has(estudianteId)) {
      throw new ErrorNoEncontrado('El estudiante no forma parte de esta sesión.', { estudianteId });
    }
    this.#registros.set(estudianteId, SesionAsistencia.#crearRegistro(estudianteId, estado, justificacion));
  }

  marcarTodos(estado) {
    this.#asegurarAbierta();
    for (const id of this.#registros.keys()) this.marcar(id, estado);
  }

  /** Estudiantes con licencia cuya justificación es insuficiente. */
  licenciasSinJustificar() {
    return this.registros
      .filter((r) => r.estado === EstadoAsistencia.LICENCIA && r.justificacion.length < LARGO_MINIMO_JUSTIFICACION)
      .map((r) => r.estudianteId);
  }

  /** Regla de negocio: no se puede guardar una licencia sin justificación. */
  cerrar(momento = null) {
    this.#asegurarAbierta();
    if (this.#registros.size === 0) {
      throw new ErrorReglaNegocio('No hay estudiantes para registrar asistencia.');
    }
    const pendientes = this.licenciasSinJustificar();
    if (pendientes.length > 0) {
      throw new ErrorValidacion(
        `Hay ${pendientes.length} licencia(s) sin justificación (mínimo ${LARGO_MINIMO_JUSTIFICACION} caracteres).`,
        'justificacion',
        { estudiantes: pendientes },
      );
    }
    this.cerrada = true;
    this.cerradaEn = momento;
  }

  reabrir() {
    if (!this.cerrada) throw new ErrorReglaNegocio('La sesión ya está abierta.');
    this.cerrada = false;
    this.cerradaEn = null;
  }

  /**
   * Conteos de la sesión y porcentaje de asistencia del día según la política
   * (las licencias no penalizan; la tardanza cuenta o no según la institución).
   */
  resumen(idsVigentes = null, politica = PoliticaAsistencia.porDefecto()) {
    const registros = idsVigentes ? this.registros.filter((r) => idsVigentes.has(r.estudianteId)) : this.registros;
    const conteo = { presente: 0, tardanza: 0, ausente: 0, licencia: 0 };
    registros.forEach((r) => { conteo[r.estado] += 1; });
    // La conversión "N tardanzas = 1 falta" es acumulativa por estudiante, no por día.
    const politicaDelDia = new PoliticaAsistencia({ ...politica.aPlano(), tardanzasPorFalta: 0 });
    return { total: registros.length, ...conteo, porcentaje: politicaDelDia.calcular(conteo).porcentaje };
  }
}
