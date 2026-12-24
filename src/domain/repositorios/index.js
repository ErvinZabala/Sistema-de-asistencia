/**
 * Puertos de salida (interfaces) definidos en el dominio.
 * Todas las colecciones comparten el mismo contrato asíncrono; la
 * infraestructura los implementa (Web Storage hoy, una API REST mañana)
 * sin que dominio, casos de uso ni interfaz cambien.
 *
 * `listar(criterio)` filtra por igualdad de campos: listar({ paraleloId: 'x' }).
 * @interface
 */
class Repositorio {
  constructor(nombre) { this.nombre = nombre; }

  async obtenerPorId(_id) { throw new Error(`${this.nombre}.obtenerPorId no implementado`); }

  async listar(_criterio = {}) { throw new Error(`${this.nombre}.listar no implementado`); }

  async guardar(_entidad) { throw new Error(`${this.nombre}.guardar no implementado`); }

  async eliminar(_id) { throw new Error(`${this.nombre}.eliminar no implementado`); }
}

export class UnidadRepositorio extends Repositorio { constructor() { super('UnidadRepositorio'); } }
export class ParaleloRepositorio extends Repositorio { constructor() { super('ParaleloRepositorio'); } }
export class MaestroRepositorio extends Repositorio { constructor() { super('MaestroRepositorio'); } }
export class EstudianteRepositorio extends Repositorio { constructor() { super('EstudianteRepositorio'); } }
export class ListaRepositorio extends Repositorio { constructor() { super('ListaRepositorio'); } }
export class LicenciaRepositorio extends Repositorio { constructor() { super('LicenciaRepositorio'); } }
export class SeguimientoRepositorio extends Repositorio { constructor() { super('SeguimientoRepositorio'); } }
