import { SesionAsistencia } from '../../domain/entidades/SesionAsistencia.js';
import { estadisticasDeEstudiante } from '../../domain/servicios/EstadisticasAsistencia.js';
import { validarFechaDeSesion } from '../../domain/valores/Fecha.js';
import { diaDeSemana } from '../../domain/valores/BloqueHorario.js';

const restarUnDia = (iso) => {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d - 1)).toISOString().slice(0, 10);
};
import { aDtoCurso, aDtoEstudiante, institucionDeCurso, obtenerCursoOFallar, politicaDe } from '../comun.js';

/**
 * Caso de uso: obtener la hoja de asistencia de un curso en una fecha.
 * Si aún no existe, devuelve un borrador nuevo (no se persiste hasta guardar).
 */
export class ObtenerSesionAsistencia {
  constructor({ cursoRepositorio, sesionRepositorio, institucionRepositorio = null, reloj }) {
    this.cursos = cursoRepositorio;
    this.sesiones = sesionRepositorio;
    this.instituciones = institucionRepositorio;
    this.reloj = reloj;
  }

  async ejecutar({ cursoId, fecha }) {
    const hoy = this.reloj.hoy();
    const curso = await obtenerCursoOFallar(this.cursos, cursoId);
    const institucion = await institucionDeCurso(this.instituciones, curso);
    const politica = politicaDe(institucion);

    // Sin fecha: el último día con clase según el horario (hoy si toca clase),
    // sin salir del periodo.
    const periodo = institucion && curso.periodoId ? institucion.periodo(curso.periodoId) : null;
    let porDefecto = periodo && hoy > periodo.fin ? periodo.fin : hoy;
    if (curso.horario.length > 0) {
      for (let i = 0; i < 7 && !curso.tieneClaseEl(diaDeSemana(porDefecto)); i += 1) {
        const anterior = restarUnDia(porDefecto);
        if (periodo && anterior < periodo.inicio) break;
        porDefecto = anterior;
      }
    }
    const fechaSesion = validarFechaDeSesion(fecha ?? porDefecto, hoy);
    institucion?.validarFechaEnPeriodo(curso.periodoId, fechaSesion);

    const existente = await this.sesiones.obtener(cursoId, fechaSesion);
    const sesion = existente
      ? existente.sincronizarCon(curso)
      : SesionAsistencia.iniciar(curso, fechaSesion, hoy);

    const historial = (await this.sesiones.listarPorCurso(cursoId)).filter((s) => s.fecha !== fechaSesion);
    const vigentes = new Set(curso.estudiantes.map((e) => e.id));

    let estado = 'nueva';
    if (existente) estado = sesion.cerrada ? 'guardada' : 'borrador';

    return {
      curso: aDtoCurso(curso, institucion),
      fecha: fechaSesion,
      hoy,
      hayClase: curso.horario.length === 0 || curso.tieneClaseEl(diaDeSemana(fechaSesion)),
      fechaMinima: periodo?.inicio ?? null,
      fechaMaxima: periodo && periodo.fin < hoy ? periodo.fin : hoy,
      estado,
      editable: !sesion.cerrada,
      cerradaEn: sesion.cerradaEn,
      politica: politica.aPlano(),
      umbralRiesgo: politica.umbralRiesgo,
      resumen: sesion.resumen(vigentes, politica),
      estudiantes: curso.estudiantes.map((e) => {
        const registro = sesion.registroDe(e.id);
        return {
          ...aDtoEstudiante(e),
          estado: registro?.estado ?? null,
          justificacion: registro?.justificacion ?? '',
          historial: estadisticasDeEstudiante(e.id, historial, politica),
        };
      }),
    };
  }
}
