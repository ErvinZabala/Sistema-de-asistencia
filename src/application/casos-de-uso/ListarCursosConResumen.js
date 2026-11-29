import { estadisticasDeCurso, UMBRAL_RIESGO } from '../../domain/servicios/EstadisticasAsistencia.js';
import { aDtoCurso, porPorcentajeAscendente } from '../comun.js';

/** Caso de uso: panel principal con todos los cursos, KPIs globales y alertas de riesgo. */
export class ListarCursosConResumen {
  constructor({ cursoRepositorio, sesionRepositorio }) {
    this.cursos = cursoRepositorio;
    this.sesiones = sesionRepositorio;
  }

  async ejecutar({ limiteAlertas = 6 } = {}) {
    const cursos = await this.cursos.obtenerTodos();
    const resultado = [];
    const alertas = [];

    for (const curso of cursos) {
      const sesiones = await this.sesiones.listarPorCurso(curso.id);
      const stats = estadisticasDeCurso(curso, sesiones);
      resultado.push({
        ...aDtoCurso(curso),
        porcentajePromedio: stats.porcentajePromedio,
        sesionesRegistradas: stats.sesionesRegistradas,
        estudiantesEnRiesgo: stats.estudiantesEnRiesgo,
        ultimaSesion: stats.ultimaSesion,
      });
      stats.porEstudiante.filter((e) => e.enRiesgo).forEach((e) => {
        const est = curso.estudiantes.find((x) => x.id === e.estudianteId);
        alertas.push({
          cursoId: curso.id,
          curso: curso.nombre,
          estudianteId: e.estudianteId,
          nombre: est.nombre,
          avatar: est.avatar,
          porcentaje: e.porcentaje,
          ausencias: e.ausente,
        });
      });
    }

    const conDatos = resultado.filter((c) => c.porcentajePromedio !== null);
    return {
      cursos: resultado,
      global: {
        totalCursos: resultado.length,
        totalEstudiantes: resultado.reduce((n, c) => n + c.totalEstudiantes, 0),
        porcentajePromedio: conDatos.length
          ? Math.round((conDatos.reduce((n, c) => n + c.porcentajePromedio, 0) / conDatos.length) * 10) / 10
          : null,
        estudiantesEnRiesgo: alertas.length,
        sesionesRegistradas: resultado.reduce((n, c) => n + c.sesionesRegistradas, 0),
        umbralRiesgo: UMBRAL_RIESGO,
      },
      alertas: alertas.sort(porPorcentajeAscendente).slice(0, limiteAlertas),
    };
  }
}
