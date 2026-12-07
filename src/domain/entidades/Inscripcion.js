import { ErrorReglaNegocio, ErrorValidacion } from '../errores.js';
import { esFechaValida } from '../valores/Fecha.js';

/** Entidad Inscripcion: vincula a un estudiante con un curso del periodo. */
export class Inscripcion {
  constructor({ id, estudianteId, cursoId, fecha, retiradaEn = null }) {
    if (!id) throw new ErrorValidacion('La inscripción necesita un identificador.', 'id');
    if (!estudianteId) throw new ErrorValidacion('Selecciona al estudiante.', 'estudianteId');
    if (!cursoId) throw new ErrorValidacion('Selecciona el curso.', 'cursoId');
    if (!esFechaValida(fecha)) throw new ErrorValidacion('La fecha de inscripción no es válida.', 'fecha');
    this.id = id;
    this.estudianteId = estudianteId;
    this.cursoId = cursoId;
    this.fecha = fecha;
    this.retiradaEn = retiradaEn;
  }

  get activa() { return this.retiradaEn === null; }

  /** ¿Estaba inscrito (y no retirado) en esa fecha? Define si figura en una clase. */
  vigenteEn(fecha) {
    return this.fecha <= fecha && (this.retiradaEn === null || fecha < this.retiradaEn);
  }

  retirar(fecha) {
    if (!this.activa) throw new ErrorReglaNegocio('La inscripción ya fue retirada.');
    if (!esFechaValida(fecha) || fecha < this.fecha) throw new ErrorValidacion('La fecha de retiro no es válida.', 'fecha');
    this.retiradaEn = fecha;
  }
}
