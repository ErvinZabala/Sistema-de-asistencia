import { CursoRepositorio } from '../../domain/repositorios/CursoRepositorio.js';
import { Curso } from '../../domain/entidades/Curso.js';

const CLAVE = 'cursos';

/** Mapeo entidad <-> registro plano (formato de persistencia). */
const aRegistro = (curso) => ({
  id: curso.id,
  nombre: curso.nombre,
  docente: curso.docente,
  imagen: curso.imagen,
  institucionId: curso.institucionId,
  programaId: curso.programaId,
  etapa: curso.etapa,
  asignaturaId: curso.asignaturaId,
  periodoId: curso.periodoId,
  paralelo: curso.paralelo,
  aulaId: curso.aulaId,
  cupo: curso.cupo,
  horario: curso.horario.map((b) => b.aPlano()),
  estudiantes: curso.estudiantes.map(({ id, nombre, edad, avatar }) => ({ id, nombre, edad, avatar })),
});

const aEntidad = (registro) => new Curso(registro);

/** Implementación del puerto CursoRepositorio sobre Web Storage. */
export class LocalStorageCursoRepositorio extends CursoRepositorio {
  constructor(almacenamiento) {
    super();
    this.almacenamiento = almacenamiento;
  }

  #leerTodos() {
    return this.almacenamiento.leer(CLAVE, []);
  }

  async obtenerTodos() {
    return this.#leerTodos().map(aEntidad);
  }

  async listarPorInstitucion(institucionId) {
    return this.#leerTodos().filter((c) => c.institucionId === institucionId).map(aEntidad);
  }

  async obtenerPorId(id) {
    const registro = this.#leerTodos().find((c) => c.id === id);
    return registro ? aEntidad(registro) : null;
  }

  async guardar(curso) {
    const todos = this.#leerTodos();
    const indice = todos.findIndex((c) => c.id === curso.id);
    if (indice === -1) todos.push(aRegistro(curso));
    else todos[indice] = aRegistro(curso);
    this.almacenamiento.escribir(CLAVE, todos);
  }

  async eliminar(id) {
    this.almacenamiento.escribir(CLAVE, this.#leerTodos().filter((c) => c.id !== id));
  }
}
