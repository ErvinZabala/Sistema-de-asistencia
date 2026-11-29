/**
 * Puerto de salida para persistir instituciones (con su estructura académica).
 * @interface
 */
export class InstitucionRepositorio {
  /** @returns {Promise<import('../entidades/Institucion.js').Institucion[]>} */
  async obtenerTodas() { throw new Error('InstitucionRepositorio.obtenerTodas no implementado'); }

  /** @returns {Promise<import('../entidades/Institucion.js').Institucion|null>} */
  async obtenerPorId(_id) { throw new Error('InstitucionRepositorio.obtenerPorId no implementado'); }

  /** @returns {Promise<void>} */
  async guardar(_institucion) { throw new Error('InstitucionRepositorio.guardar no implementado'); }
}
