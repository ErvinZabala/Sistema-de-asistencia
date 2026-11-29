import { estadisticasDeCurso } from '../../domain/servicios/EstadisticasAsistencia.js';
import { diaDeSemana } from '../../domain/valores/BloqueHorario.js';
import { aDtoCurso, aDtoInstitucion, obtenerInstitucionOFallar, politicaDe, porPorcentajeAscendente } from '../comun.js';

/** Caso de uso: panel de una institución con KPIs, clases de hoy y alertas de riesgo. */
export class ListarCursosConResumen {
  constructor({ cursoRepositorio, sesionRepositorio, institucionRepositorio, reloj }) {
    this.cursos = cursoRepositorio;
    this.sesiones = sesionRepositorio;
    this.instituciones = institucionRepositorio;
    this.reloj = reloj;
  }

  async ejecutar({ institucionId, limiteAlertas = 6 } = {}) {
    const institucion = await obtenerInstitucionOFallar(this.instituciones, institucionId);
    const politica = politicaDe(institucion);
    const cursos = await this.cursos.listarPorInstitucion(institucionId);
    const resultado = [];
    const alertas = [];

    for (const curso of cursos) {
      const sesiones = await this.sesiones.listarPorCurso(curso.id);
      const stats = estadisticasDeCurso(curso, sesiones, politica);
      resultado.push({
        ...aDtoCurso(curso, institucion),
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

    const hoy = this.reloj?.hoy();
    const dia = hoy ? diaDeSemana(hoy) : null;
    const clasesDeHoy = resultado
      .flatMap((c) => c.horario.filter((b) => b.dia === dia).map((b) => ({
        cursoId: c.id, curso: c.nombre, paralelo: c.paralelo, docente: c.docente,
        inicio: b.inicio, fin: b.fin, aula: b.aula ?? c.aula?.nombre ?? null,
        registrada: c.ultimaSesion === hoy,
      })))
      .sort((a, b) => a.inicio.localeCompare(b.inicio));

    const conDatos = resultado.filter((c) => c.porcentajePromedio !== null);
    return {
      institucion: aDtoInstitucion(institucion),
      hoy,
      cursos: resultado,
      clasesDeHoy,
      global: {
        totalCursos: resultado.length,
        totalEstudiantes: resultado.reduce((n, c) => n + c.totalEstudiantes, 0),
        porcentajePromedio: conDatos.length
          ? Math.round((conDatos.reduce((n, c) => n + c.porcentajePromedio, 0) / conDatos.length) * 10) / 10
          : null,
        estudiantesEnRiesgo: alertas.length,
        sesionesRegistradas: resultado.reduce((n, c) => n + c.sesionesRegistradas, 0),
        umbralRiesgo: politica.umbralRiesgo,
      },
      alertas: alertas.sort(porPorcentajeAscendente).slice(0, limiteAlertas),
    };
  }
}
