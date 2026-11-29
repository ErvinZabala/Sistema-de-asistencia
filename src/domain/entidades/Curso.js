import { ErrorNoEncontrado, ErrorReglaNegocio, ErrorValidacion } from '../errores.js';
import { Estudiante } from './Estudiante.js';

export const CAPACIDAD_MAXIMA = 40;

/** Aggregate root Curso: dueño de su lista de estudiantes y sus invariantes. */
export class Curso {
  #estudiantes;

  constructor({ id, nombre, docente, imagen = null, estudiantes = [] }) {
    if (!id) throw new ErrorValidacion('El curso necesita un identificador.', 'id');
    if (!nombre?.trim()) throw new ErrorValidacion('El curso necesita un nombre.', 'nombre');
    if (!docente?.trim()) throw new ErrorValidacion('El curso necesita un docente.', 'docente');
    this.id = id;
    this.nombre = nombre.trim();
    this.docente = docente.trim();
    this.imagen = imagen;
    this.#estudiantes = [];
    estudiantes.forEach((e) => this.agregarEstudiante(e instanceof Estudiante ? e : new Estudiante(e)));
  }

  get estudiantes() {
    return [...this.#estudiantes];
  }

  get totalEstudiantes() {
    return this.#estudiantes.length;
  }

  agregarEstudiante(estudiante) {
    if (this.#estudiantes.length >= CAPACIDAD_MAXIMA) {
      throw new ErrorReglaNegocio(`El curso alcanzó su capacidad máxima de ${CAPACIDAD_MAXIMA} estudiantes.`);
    }
    if (this.#estudiantes.some((e) => e.id === estudiante.id)) {
      throw new ErrorReglaNegocio('Ya existe un estudiante con ese identificador.');
    }
    if (this.#estudiantes.some((e) => e.claveNombre === estudiante.claveNombre)) {
      throw new ErrorValidacion(`"${estudiante.nombre}" ya está inscrito en ${this.nombre}.`, 'nombre');
    }
    this.#estudiantes.push(estudiante);
    return estudiante;
  }

  eliminarEstudiante(estudianteId) {
    const indice = this.#estudiantes.findIndex((e) => e.id === estudianteId);
    if (indice === -1) throw new ErrorNoEncontrado('El estudiante no pertenece a este curso.');
    return this.#estudiantes.splice(indice, 1)[0];
  }

  tieneEstudiante(estudianteId) {
    return this.#estudiantes.some((e) => e.id === estudianteId);
  }
}
