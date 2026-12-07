/**
 * Puertos de salida (interfaces) definidos en el dominio.
 * Todas las colecciones comparten el mismo contrato asíncrono; la
 * infraestructura los implementa (Web Storage hoy, una API REST mañana)
 * sin que dominio, casos de uso ni interfaz cambien.
 *
 * `listar(criterio)` filtra por igualdad de campos: listar({ cursoId: 'x' }).
 * @interface
 */
class Repositorio {
  constructor(nombre) { this.nombre = nombre; }

  async obtenerPorId(_id) { throw new Error(`${this.nombre}.obtenerPorId no implementado`); }

  async listar(_criterio = {}) { throw new Error(`${this.nombre}.listar no implementado`); }

  async guardar(_entidad) { throw new Error(`${this.nombre}.guardar no implementado`); }

  async eliminar(_id) { throw new Error(`${this.nombre}.eliminar no implementado`); }
}

export class InstitucionRepositorio extends Repositorio { constructor() { super('InstitucionRepositorio'); } }
export class EstudianteRepositorio extends Repositorio { constructor() { super('EstudianteRepositorio'); } }
export class DocenteRepositorio extends Repositorio { constructor() { super('DocenteRepositorio'); } }
export class CursoRepositorio extends Repositorio { constructor() { super('CursoRepositorio'); } }
export class InscripcionRepositorio extends Repositorio { constructor() { super('InscripcionRepositorio'); } }
export class SesionRepositorio extends Repositorio { constructor() { super('SesionRepositorio'); } }
export class PlanillaRepositorio extends Repositorio { constructor() { super('PlanillaRepositorio'); } }
export class ExcepcionRepositorio extends Repositorio { constructor() { super('ExcepcionRepositorio'); } }
