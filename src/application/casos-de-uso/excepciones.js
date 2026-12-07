import { SolicitudExcepcion, EstadoExcepcion } from '../../domain/entidades/SolicitudExcepcion.js';
import { estadisticasDeEstudiante } from '../../domain/servicios/EstadisticasAsistencia.js';
import { ErrorReglaNegocio } from '../../domain/errores.js';
import { cargarCurso, dtoCurso, dtoEstudiante, inscripcionesDe, obtenerOFallar, universidad } from '../comun.js';

/**
 * Caso de uso: registrar una solicitud de excepción para rendir el examen final.
 * Regla: solo si la asistencia está entre el mínimo con excepción y el mínimo
 * para el examen, y no hay otra solicitud pendiente o aprobada.
 */
export class RegistrarExcepcion {
  constructor(d) { this.d = d; }

  async ejecutar({ cursoId, estudianteId, motivo, respaldo }) {
    const { uni } = await cargarCurso(this.d, cursoId);
    const inscrito = (await inscripcionesDe(this.d, cursoId)).some((i) => i.estudianteId === estudianteId);
    if (!inscrito) throw new ErrorReglaNegocio('El estudiante no está inscrito en el curso.');
    const stats = estadisticasDeEstudiante(estudianteId, await this.d.sesiones.listar({ cursoId }), uni.politica);
    if (!uni.politica.admiteExcepcion(stats.porcentaje)) {
      const { umbralExcepcion, umbralExamen } = uni.politica;
      throw new ErrorReglaNegocio(`Solo se admite excepción con una asistencia entre ${umbralExcepcion} % y ${umbralExamen} % (tiene ${stats.porcentaje ?? 0} %).`);
    }
    const previas = await this.d.excepciones.listar({ cursoId, estudianteId });
    if (previas.some((s) => s.estado !== EstadoExcepcion.RECHAZADA)) {
      throw new ErrorReglaNegocio('Ya existe una solicitud pendiente o aprobada para este estudiante en el curso.');
    }
    const solicitud = new SolicitudExcepcion({
      id: this.d.generadorId.generar(), estudianteId, cursoId, motivo, respaldo, creadaEn: this.d.reloj.ahora(),
    });
    await this.d.excepciones.guardar(solicitud);
    return { id: solicitud.id, estado: solicitud.estado };
  }
}

/** Caso de uso: coordinación aprueba o rechaza una solicitud. */
export class ResolverExcepcion {
  constructor(d) { this.d = d; }

  async ejecutar({ id, decision, actor, observacion = null }) {
    const solicitud = await obtenerOFallar(this.d.excepciones, id, 'No existe la solicitud.');
    const datos = { actor, momento: this.d.reloj.ahora(), observacion };
    if (decision === 'aprobar') solicitud.aprobar(datos);
    else solicitud.rechazar(datos);
    await this.d.excepciones.guardar(solicitud);
    return { id, estado: solicitud.estado };
  }
}

/** Caso de uso: bandeja de solicitudes de excepción. */
export class ListarExcepciones {
  constructor(d) { this.d = d; }

  async ejecutar({ estado = null } = {}) {
    const uni = await universidad(this.d);
    const lista = await this.d.excepciones.listar(estado ? { estado } : {});
    const filas = [];
    for (const s of lista) {
      const ctx = await cargarCurso(this.d, s.cursoId);
      const e = await this.d.estudiantes.obtenerPorId(s.estudianteId);
      const stats = estadisticasDeEstudiante(s.estudianteId, await this.d.sesiones.listar({ cursoId: s.cursoId }), uni.politica);
      filas.push({
        id: s.id, estado: s.estado, motivo: s.motivo, respaldo: s.respaldo, creadaEn: s.creadaEn, resolucion: s.resolucion,
        estudiante: e ? dtoEstudiante(e) : null, curso: dtoCurso(ctx), porcentaje: stats.porcentaje,
      });
    }
    return filas.sort((a, b) => (a.estado === 'pendiente' ? -1 : 1) - (b.estado === 'pendiente' ? -1 : 1) || b.creadaEn.localeCompare(a.creadaEn));
  }
}
