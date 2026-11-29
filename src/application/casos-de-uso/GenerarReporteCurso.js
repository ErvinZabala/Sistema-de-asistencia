import { estadisticasDeCurso } from '../../domain/servicios/EstadisticasAsistencia.js';
import { aDtoCurso, aDtoEstudiante, institucionDeCurso, obtenerCursoOFallar, politicaDe, porPorcentajeAscendente } from '../comun.js';

/** Caso de uso: reporte de asistencia acumulada de un curso (según la política de su institución). */
export class GenerarReporteCurso {
  constructor({ cursoRepositorio, sesionRepositorio, institucionRepositorio = null }) {
    this.cursos = cursoRepositorio;
    this.sesiones = sesionRepositorio;
    this.instituciones = institucionRepositorio;
  }

  async ejecutar({ cursoId }) {
    const curso = await obtenerCursoOFallar(this.cursos, cursoId);
    const institucion = await institucionDeCurso(this.instituciones, curso);
    const politica = politicaDe(institucion);
    const sesiones = await this.sesiones.listarPorCurso(cursoId);
    const stats = estadisticasDeCurso(curso, sesiones, politica);
    const vigentes = new Set(curso.estudiantes.map((e) => e.id));

    const estudiantes = curso.estudiantes
      .map((e) => {
        const { estudianteId: _id, ...est } = stats.porEstudiante.find((p) => p.estudianteId === e.id);
        return { ...aDtoEstudiante(e), ...est };
      })
      .sort(porPorcentajeAscendente);

    const conDatos = estudiantes.filter((e) => e.porcentaje !== null);

    return {
      curso: aDtoCurso(curso, institucion),
      umbralRiesgo: politica.umbralRiesgo,
      politica: politica.aPlano(),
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
        .map((s) => ({ fecha: s.fecha, ...s.resumen(vigentes, politica) }))
        .sort((a, b) => b.fecha.localeCompare(a.fecha)),
    };
  }
}
