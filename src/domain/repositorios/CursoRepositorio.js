/**
 * Puerto de salida (interfaz) definido en el dominio.
 * La infraestructura lo implementa (localStorage hoy, una API REST mañana)
 * sin que el dominio ni la aplicación cambien. Es asíncrono a propósito.
 * @interface
 */
export class CursoRepositorio {
  /** @returns {Promise<import('../entidades/Curso.js').Curso[]>} */
  async obtenerTodos() { throw new Error('CursoRepositorio.obtenerTodos no implementado'); }

  /** @returns {Promise<import('../entidades/Curso.js').Curso|null>} */
  async obtenerPorId(_id) { throw new Error('CursoRepositorio.obtenerPorId no implementado'); }

  /** @returns {Promise<void>} */
  async guardar(_curso) { throw new Error('CursoRepositorio.guardar no implementado'); }
}
