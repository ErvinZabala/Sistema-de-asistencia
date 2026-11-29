import { ErrorNoEncontrado, ErrorReglaNegocio, ErrorValidacion } from '../errores.js';
import { Estudiante } from './Estudiante.js';
import { BloqueHorario } from '../valores/BloqueHorario.js';

export const CAPACIDAD_MAXIMA = 40;
export const CUPO_LIMITE = 200;

/**
 * Aggregate root Curso: el grupo de estudiantes que comparte la toma de asistencia.
 * En un colegio es un paralelo ("3.º de Secundaria B"); en una universidad,
 * el grupo de una materia ("INF-210 Grupo SA"). Es dueño de sus estudiantes,
 * su cupo y su horario semanal.
 */
export class Curso {
  #estudiantes;
  #horario;

  constructor({
    id, nombre, docente, imagen = null,
    institucionId = null, programaId = null, etapa = null, asignaturaId = null, periodoId = null,
    paralelo = null, aulaId = null, cupo = CAPACIDAD_MAXIMA, horario = [], estudiantes = [],
  }) {
    if (!id) throw new ErrorValidacion('El curso necesita un identificador.', 'id');
    if (!nombre?.trim()) throw new ErrorValidacion('El curso necesita un nombre.', 'nombre');
    if (!docente?.trim() || docente.trim().length < 3) {
      throw new ErrorValidacion('Indica el nombre del docente (mínimo 3 caracteres).', 'docente');
    }
    const cupoNum = typeof cupo === 'string' && cupo.trim() !== '' ? Number(cupo) : cupo;
    if (!Number.isInteger(cupoNum) || cupoNum < 1 || cupoNum > CUPO_LIMITE) {
      throw new ErrorValidacion(`El cupo debe ser un número entero entre 1 y ${CUPO_LIMITE}.`, 'cupo');
    }
    const paraleloLimpio = paralelo ? String(paralelo).trim().toUpperCase() : null;
    if (paraleloLimpio && !/^[A-Z0-9]{1,4}$/.test(paraleloLimpio)) {
      throw new ErrorValidacion('El paralelo o grupo debe tener de 1 a 4 letras o números (ej. A, SB, 2).', 'paralelo');
    }
    this.id = id;
    this.nombre = nombre.trim();
    this.docente = docente.trim().replace(/\s+/g, ' ');
    this.imagen = imagen;
    this.institucionId = institucionId;
    this.programaId = programaId;
    this.etapa = etapa;
    this.asignaturaId = asignaturaId;
    this.periodoId = periodoId;
    this.paralelo = paraleloLimpio;
    this.aulaId = aulaId;
    this.cupo = cupoNum;
    this.#estudiantes = [];
    this.#horario = [];
    estudiantes.forEach((e) => this.agregarEstudiante(e instanceof Estudiante ? e : new Estudiante(e)));
    horario.forEach((b) => this.agregarBloque(b instanceof BloqueHorario ? b : new BloqueHorario(b)));
  }

  get estudiantes() {
    return [...this.#estudiantes];
  }

  get totalEstudiantes() {
    return this.#estudiantes.length;
  }

  get horario() {
    return this.#horario.toSorted((a, b) => a.dia - b.dia || a.minutoInicio - b.minutoInicio);
  }

  agregarEstudiante(estudiante) {
    if (this.#estudiantes.length >= this.cupo) {
      throw new ErrorReglaNegocio(`El curso alcanzó su cupo máximo de ${this.cupo} estudiantes.`);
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

  /** Regla: los bloques de un mismo curso no pueden superponerse. */
  agregarBloque(bloque) {
    const choque = this.#horario.find((b) => b.seCruzaCon(bloque));
    if (choque) {
      throw new ErrorValidacion(`Se superpone con su propio bloque del ${choque.nombreDia} ${choque.inicio}–${choque.fin}.`, 'inicio');
    }
    this.#horario.push(bloque);
    return bloque;
  }

  quitarBloque({ dia, inicio }) {
    const indice = this.#horario.findIndex((b) => b.dia === Number(dia) && b.inicio === inicio);
    if (indice === -1) throw new ErrorNoEncontrado('Ese bloque ya no está en el horario.');
    return this.#horario.splice(indice, 1)[0];
  }

  tieneClaseEl(dia) {
    return this.#horario.some((b) => b.dia === dia);
  }

  /** ¿El curso usa el aula (como aula principal o en algún bloque)? */
  usaAula(aulaId) {
    return this.aulaId === aulaId || this.#horario.some((b) => b.aulaId === aulaId);
  }
}
