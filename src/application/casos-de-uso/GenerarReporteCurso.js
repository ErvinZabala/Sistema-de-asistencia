import { estadisticasDeCurso, UMBRAL_RIESGO } from '../../domain/servicios/EstadisticasAsistencia.js';
import { aDtoCurso, aDtoEstudiante, obtenerCursoOFallar, porPorcentajeAscendente } from '../comun.js';

/** Caso de uso: reporte de asistencia acumulada de un curso. */
export class GenerarReporteCurso {
  constructor({ cursoRepositorio, sesionRepositorio }) {
    this.cursos = cursoRepositorio;
    this.sesiones = sesionRepositorio;
  }

  async ejecutar({ cursoId }) {
    const curso = await obtenerCursoOFallar(this.cursos, cursoId);
    const sesiones = await this.sesiones.listarPorCurso(cursoId);
    const stats = estadisticasDeCurso(curso, sesiones);
    const vigentes = new Set(curso.estudiantes.map((e) => e.id));

    const estudiantes = curso.estudiantes
      .map((e) => {
        const { estudianteId: _id, ...est } = stats.porEstudiante.find((p) => p.estudianteId === e.id);
        return { ...aDtoEstudiante(e), ...est };
      })
      .sort(porPorcentajeAscendente);

    const conDatos = estudiantes.filter((e) => e.porcentaje !== null);

    return {
      curso: aDtoCurso(curso),
      umbralRiesgo: UMBRAL_RIESGO,
      resumen: {
        totalEstudiantes: curso.totalEstudiantes,
        sesionesRegistradas: stats.sesionesRegistradas,
        porcentajePromedio: stats.porcentajePromedio,
        estudiantesEnRiesgo: stats.estudiantesEnRiesgo,
        ultimaSesion: stats.ultimaSesion,
        mejorAsistencia: conDatos.length ? conDatos.at(-1) : null,
      },
      estudiantes,
      sesiones: sesiones
        .filter((s) => s.cerrada)
        .map((s) => ({ fecha: s.fecha, ...s.resumen(vigentes) }))
        .sort((a, b) => b.fecha.localeCompare(a.fecha)),
    };
  }
}
