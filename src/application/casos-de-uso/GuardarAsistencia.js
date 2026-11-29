import { SesionAsistencia } from '../../domain/entidades/SesionAsistencia.js';
import { ErrorReglaNegocio, ErrorValidacion } from '../../domain/errores.js';
import { institucionDeCurso, obtenerCursoOFallar, politicaDe } from '../comun.js';

/**
 * Caso de uso: registrar (cerrar) la asistencia de un curso en una fecha.
 * Orquesta: carga el agregado, aplica los cambios, valida reglas y persiste.
 */
export class GuardarAsistencia {
  constructor({ cursoRepositorio, sesionRepositorio, institucionRepositorio = null, reloj }) {
    this.cursos = cursoRepositorio;
    this.sesiones = sesionRepositorio;
    this.instituciones = institucionRepositorio;
    this.reloj = reloj;
  }

  async ejecutar({ cursoId, fecha, registros }) {
    if (!Array.isArray(registros) || registros.length === 0) {
      throw new ErrorValidacion('Debe enviar al menos un registro de asistencia.', 'registros');
    }
    const curso = await obtenerCursoOFallar(this.cursos, cursoId);
    const institucion = await institucionDeCurso(this.instituciones, curso);
    const hoy = this.reloj.hoy();

    let sesion = await this.sesiones.obtener(cursoId, fecha);
    if (sesion?.cerrada) {
      throw new ErrorReglaNegocio('La asistencia de esta fecha ya fue guardada. Reábrala para editarla.');
    }
    sesion = sesion ? sesion.sincronizarCon(curso) : SesionAsistencia.iniciar(curso, fecha, hoy);
    institucion?.validarFechaEnPeriodo(curso.periodoId, fecha);

    const desconocidos = registros.filter((r) => !curso.tieneEstudiante(r.estudianteId));
    if (desconocidos.length > 0) {
      throw new ErrorValidacion('Hay registros de estudiantes que no pertenecen al curso.', 'registros', {
        estudiantes: desconocidos.map((r) => r.estudianteId),
      });
    }

    registros.forEach((r) => sesion.marcar(r.estudianteId, r.estado, r.justificacion));
    sesion.cerrar(this.reloj.ahora());
    await this.sesiones.guardar(sesion);

    return {
      cursoId,
      fecha: sesion.fecha,
      cerradaEn: sesion.cerradaEn,
      resumen: sesion.resumen(null, politicaDe(institucion)),
    };
  }
}
