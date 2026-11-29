import { SesionAsistencia } from '../../domain/entidades/SesionAsistencia.js';
import { estadisticasDeEstudiante, UMBRAL_RIESGO } from '../../domain/servicios/EstadisticasAsistencia.js';
import { validarFechaDeSesion } from '../../domain/valores/Fecha.js';
import { aDtoCurso, aDtoEstudiante, obtenerCursoOFallar } from '../comun.js';

/**
 * Caso de uso: obtener la hoja de asistencia de un curso en una fecha.
 * Si aún no existe, devuelve un borrador nuevo (no se persiste hasta guardar).
 */
export class ObtenerSesionAsistencia {
  constructor({ cursoRepositorio, sesionRepositorio, reloj }) {
    this.cursos = cursoRepositorio;
    this.sesiones = sesionRepositorio;
    this.reloj = reloj;
  }

  async ejecutar({ cursoId, fecha }) {
    const hoy = this.reloj.hoy();
    const fechaSesion = validarFechaDeSesion(fecha ?? hoy, hoy);
    const curso = await obtenerCursoOFallar(this.cursos, cursoId);

    const existente = await this.sesiones.obtener(cursoId, fechaSesion);
    const sesion = existente
      ? existente.sincronizarCon(curso)
      : SesionAsistencia.iniciar(curso, fechaSesion, hoy);

    const historial = (await this.sesiones.listarPorCurso(cursoId)).filter((s) => s.fecha !== fechaSesion);
    const vigentes = new Set(curso.estudiantes.map((e) => e.id));

    let estado = 'nueva';
    if (existente) estado = sesion.cerrada ? 'guardada' : 'borrador';

    return {
      curso: aDtoCurso(curso),
      fecha: fechaSesion,
      hoy,
      estado,
      editable: !sesion.cerrada,
      cerradaEn: sesion.cerradaEn,
      umbralRiesgo: UMBRAL_RIESGO,
      resumen: sesion.resumen(vigentes),
      estudiantes: curso.estudiantes.map((e) => {
        const registro = sesion.registroDe(e.id);
        return {
          ...aDtoEstudiante(e),
          estado: registro?.estado ?? null,
          justificacion: registro?.justificacion ?? '',
          historial: estadisticasDeEstudiante(e.id, historial),
        };
      }),
    };
  }
}
