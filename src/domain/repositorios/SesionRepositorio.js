/**
 * Puerto de salida para persistir sesiones de asistencia.
 * @interface
 */
export class SesionRepositorio {
  /** @returns {Promise<import('../entidades/SesionAsistencia.js').SesionAsistencia|null>} */
  async obtener(_cursoId, _fecha) { throw new Error('SesionRepositorio.obtener no implementado'); }

  /** @returns {Promise<import('../entidades/SesionAsistencia.js').SesionAsistencia[]>} ordenadas por fecha ascendente */
  async listarPorCurso(_cursoId) { throw new Error('SesionRepositorio.listarPorCurso no implementado'); }

  /** @returns {Promise<void>} */
  async guardar(_sesion) { throw new Error('SesionRepositorio.guardar no implementado'); }
}
