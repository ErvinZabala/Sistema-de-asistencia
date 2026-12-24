import { ErrorValidacion } from '../errores.js';
import { iniciales, nombrePersona, telefono, texto } from '../valores/Texto.js';

/** Entidad Maestro o maestra: pasa lista en su paralelo y firma el centralizador. */
export class Maestro {
  constructor({ id, nombres, apellidos, especialidad = null, telefono: tel = null }) {
    if (!id) throw new ErrorValidacion('La maestra o maestro necesita un identificador.', 'id');
    this.id = id;
    this.nombres = nombrePersona(nombres, 'nombres', 'Los nombres');
    this.apellidos = nombrePersona(apellidos, 'apellidos', 'Los apellidos');
    this.especialidad = texto(especialidad, 'especialidad', 'La especialidad', { min: 3, max: 50, requerido: false });
    this.telefono = telefono(tel, 'telefono', false);
    Object.freeze(this);
  }

  get nombreCompleto() { return `${this.nombres} ${this.apellidos}`; }

  get iniciales() { return iniciales(this.nombres, this.apellidos); }
}
