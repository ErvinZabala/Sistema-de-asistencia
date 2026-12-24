import { ErrorReglaNegocio, ErrorValidacion } from '../errores.js';
import { esFechaValida } from '../valores/Fecha.js';
import { iniciales, nombrePersona, telefono, texto } from '../valores/Texto.js';

export const PARENTESCOS = Object.freeze(['Madre', 'Padre', 'Abuela', 'Abuelo', 'Tía', 'Tío', 'Hermana', 'Hermano', 'Tutor legal']);

/**
 * Entidad Estudiante: inscrita en un paralelo de la gestión, identificada por su
 * código RUDE y con una persona de contacto (madre, padre o tutor) a quien
 * avisar cuando falta. Puede ingresar a mitad de gestión o retirarse.
 */
export class Estudiante {
  constructor({ id, rude, apellidos, nombres, fechaNacimiento, paraleloId, ingreso, retiro = null, tutor }) {
    if (!id) throw new ErrorValidacion('El estudiante necesita un identificador.', 'id');
    const codigo = String(rude ?? '').trim().toUpperCase();
    if (!/^[0-9A-Z]{8,17}$/.test(codigo)) throw new ErrorValidacion('El código RUDE tiene de 8 a 17 letras o números.', 'rude');
    if (!esFechaValida(fechaNacimiento)) throw new ErrorValidacion('La fecha de nacimiento no es válida.', 'fechaNacimiento');
    if (!paraleloId) throw new ErrorValidacion('Selecciona el paralelo.', 'paraleloId');
    if (!esFechaValida(ingreso)) throw new ErrorValidacion('La fecha de inscripción no es válida.', 'ingreso');
    if (fechaNacimiento >= ingreso) throw new ErrorValidacion('La fecha de nacimiento debe ser anterior a la inscripción.', 'fechaNacimiento');
    if (!tutor) throw new ErrorValidacion('Registra a la persona de contacto.', 'tutorNombre');
    if (!PARENTESCOS.includes(tutor.parentesco)) throw new ErrorValidacion('Selecciona el parentesco.', 'tutorParentesco');
    this.id = id;
    this.rude = codigo;
    this.apellidos = nombrePersona(apellidos, 'apellidos', 'Los apellidos');
    this.nombres = nombrePersona(nombres, 'nombres', 'Los nombres');
    this.fechaNacimiento = fechaNacimiento;
    this.paraleloId = paraleloId;
    this.ingreso = ingreso;
    this.retiro = retiro ? Object.freeze({ ...retiro }) : null;
    this.tutor = Object.freeze({
      nombre: nombrePersona(tutor.nombre, 'tutorNombre', 'El nombre de la persona de contacto'),
      parentesco: tutor.parentesco,
      telefono: telefono(tutor.telefono, 'tutorTelefono'),
    });
  }

  /** Formato de las listas oficiales: "Apellidos, Nombres". */
  get nombreCompleto() { return `${this.apellidos}, ${this.nombres}`; }

  get iniciales() { return iniciales(this.nombres, this.apellidos); }

  get activo() { return this.retiro === null; }

  /** ¿Figura en la lista de ese día? Desde su inscripción y hasta antes de su retiro. */
  vigenteEn(fecha) {
    return this.ingreso <= fecha && (this.retiro === null || fecha < this.retiro.fecha);
  }

  edadEn(fecha) {
    const [an, mn, dn] = this.fechaNacimiento.split('-').map(Number);
    const [a, m, d] = fecha.split('-').map(Number);
    return a - an - (m < mn || (m === mn && d < dn) ? 1 : 0);
  }

  /** Retiro o traslado: deja de figurar en las listas desde esa fecha. */
  retirar({ fecha, motivo }) {
    if (!this.activo) throw new ErrorReglaNegocio('El estudiante ya fue retirado.');
    if (!esFechaValida(fecha) || fecha <= this.ingreso) throw new ErrorValidacion('La fecha de retiro debe ser posterior a la inscripción.', 'fecha');
    this.retiro = Object.freeze({ fecha, motivo: texto(motivo, 'motivo', 'El motivo del retiro', { min: 5, max: 120 }) });
  }
}
