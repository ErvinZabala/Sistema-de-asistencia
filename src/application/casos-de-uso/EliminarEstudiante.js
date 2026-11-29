import { aDtoEstudiante, obtenerCursoOFallar } from '../comun.js';

/**
 * Caso de uso: dar de baja a un estudiante del curso.
 * Su historial en sesiones ya guardadas se conserva (auditoría), pero deja
 * de contar en las estadísticas del curso.
 */
export class EliminarEstudiante {
  constructor({ cursoRepositorio }) {
    this.cursos = cursoRepositorio;
  }

  async ejecutar({ cursoId, estudianteId }) {
    const curso = await obtenerCursoOFallar(this.cursos, cursoId);
    const eliminado = curso.eliminarEstudiante(estudianteId);
    await this.cursos.guardar(curso);
    return aDtoEstudiante(eliminado);
  }
}
