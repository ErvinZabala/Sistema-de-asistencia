import { ErrorNoEncontrado } from '../../domain/errores.js';

/** Caso de uso: reabrir una asistencia guardada para corregirla. */
export class ReabrirSesion {
  constructor({ sesionRepositorio }) {
    this.sesiones = sesionRepositorio;
  }

  async ejecutar({ cursoId, fecha }) {
    const sesion = await this.sesiones.obtener(cursoId, fecha);
    if (!sesion) throw new ErrorNoEncontrado('No hay asistencia registrada en esa fecha.', { cursoId, fecha });
    sesion.reabrir();
    await this.sesiones.guardar(sesion);
    return { cursoId, fecha };
  }
}
