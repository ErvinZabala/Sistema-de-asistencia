import { ErrorValidacion } from '../errores.js';
import { correo, iniciales, nombrePersona } from '../valores/Texto.js';

export const TITULOS = Object.freeze(['Lic.', 'Ing.', 'Arq.', 'MSc.', 'Mgr.', 'Dr.', 'PhD']);

/** Entidad Docente: dicta cursos, registra la asistencia y firma las planillas. */
export class Docente {
  constructor({ id, titulo = 'Lic.', nombres, apellidos, correo: email = null }) {
    if (!id) throw new ErrorValidacion('El docente necesita un identificador.', 'id');
    if (!TITULOS.includes(titulo)) throw new ErrorValidacion(`El título debe ser uno de: ${TITULOS.join(', ')}.`, 'titulo');
    this.id = id;
    this.titulo = titulo;
    this.nombres = nombrePersona(nombres, 'nombres', 'Los nombres');
    this.apellidos = nombrePersona(apellidos, 'apellidos', 'Los apellidos');
    this.correo = correo(email);
    Object.freeze(this);
  }

  get nombreCompleto() { return `${this.titulo} ${this.nombres} ${this.apellidos}`; }

  get iniciales() { return iniciales(this.nombres, this.apellidos); }
}
