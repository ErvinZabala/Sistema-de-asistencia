import { ErrorNoEncontrado, ErrorValidacion } from '../errores.js';
import { BloqueHorario } from '../valores/BloqueHorario.js';
import { entero } from '../valores/Texto.js';

export const CUPO_POR_DEFECTO = 40;

/**
 * Aggregate root Curso (grupo de una materia en un periodo):
 * docente, aula, cupo y horario semanal. Los estudiantes se vinculan
 * mediante Inscripcion, no viven dentro del curso.
 */
export class Curso {
  #horario = [];

  constructor({ id, institucionId, materiaId, periodoId, grupo, docenteId, aulaId = null, cupo = CUPO_POR_DEFECTO, horario = [] }) {
    if (!id) throw new ErrorValidacion('El curso necesita un identificador.', 'id');
    if (!materiaId) throw new ErrorValidacion('Selecciona la materia.', 'materiaId');
    if (!periodoId) throw new ErrorValidacion('Selecciona el periodo académico.', 'periodoId');
    if (!docenteId) throw new ErrorValidacion('Selecciona el docente.', 'docenteId');
    const grupoLimpio = String(grupo ?? '').trim().toUpperCase();
    if (!/^[A-Z0-9]{1,4}$/.test(grupoLimpio)) throw new ErrorValidacion('El grupo debe tener de 1 a 4 letras o números (ej. SA, Z1).', 'grupo');
    this.id = id;
    this.institucionId = institucionId;
    this.materiaId = materiaId;
    this.periodoId = periodoId;
    this.grupo = grupoLimpio;
    this.docenteId = docenteId;
    this.aulaId = aulaId || null;
    this.cupo = entero(cupo, 'cupo', 'El cupo', 1, 300);
    horario.forEach((b) => this.agregarBloque(b instanceof BloqueHorario ? b : new BloqueHorario(b)));
  }

  get horario() {
    return this.#horario.toSorted((a, b) => a.dia - b.dia || a.minutoInicio - b.minutoInicio);
  }

  /** Regla: los bloques de un mismo curso no se superponen. */
  agregarBloque(bloque) {
    const choque = this.#horario.find((b) => b.seCruzaCon(bloque));
    if (choque) throw new ErrorValidacion(`Se superpone con su bloque del ${choque.nombreDia} ${choque.inicio}–${choque.fin}.`, 'inicio');
    this.#horario.push(bloque);
    return bloque;
  }

  quitarBloque({ dia, inicio }) {
    const i = this.#horario.findIndex((b) => b.dia === Number(dia) && b.inicio === inicio);
    if (i === -1) throw new ErrorNoEncontrado('Ese bloque ya no está en el horario.');
    return this.#horario.splice(i, 1)[0];
  }

  bloque(dia, inicio) {
    return this.#horario.find((b) => b.dia === dia && b.inicio === inicio) ?? null;
  }

  tieneClaseEl(dia) {
    return this.#horario.some((b) => b.dia === dia);
  }

  usaAula(aulaId) {
    return this.aulaId === aulaId || this.#horario.some((b) => b.aulaId === aulaId);
  }

  cambiarDocente(docenteId) {
    if (!docenteId) throw new ErrorValidacion('Selecciona el docente.', 'docenteId');
    this.docenteId = docenteId;
  }
}
