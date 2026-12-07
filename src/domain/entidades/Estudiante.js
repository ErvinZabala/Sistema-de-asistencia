import { ErrorReglaNegocio, ErrorValidacion } from '../errores.js';
import { correo, iniciales, nombrePersona } from '../valores/Texto.js';

const PATRON_CODIGO = /^[A-Z]{2,4}-?\d{4,8}$/;

/**
 * Entidad Estudiante: pertenece al padrón de la universidad (no a un curso).
 * Se inscribe en varios cursos a través de Inscripcion.
 */
export class Estudiante {
  constructor({ id, codigo, apellidos, nombres, carreraId = null, correo: email = null, activo = true }) {
    if (!id) throw new ErrorValidacion('El estudiante necesita un identificador.', 'id');
    const cod = String(codigo ?? '').trim().toUpperCase();
    if (!PATRON_CODIGO.test(cod)) {
      throw new ErrorValidacion('El código universitario debe tener el formato LETRAS-NÚMEROS (ej. UH-21034).', 'codigo');
    }
    this.id = id;
    this.codigo = cod;
    this.apellidos = nombrePersona(apellidos, 'apellidos', 'Los apellidos');
    this.nombres = nombrePersona(nombres, 'nombres', 'Los nombres');
    this.carreraId = carreraId;
    this.correo = correo(email);
    this.activo = activo !== false;
  }

  /** Formato oficial de listas: "Apellidos, Nombres". */
  get nombreCompleto() { return `${this.apellidos}, ${this.nombres}`; }

  get nombreCorto() { return `${this.nombres.split(' ')[0]} ${this.apellidos.split(' ')[0]}`; }

  get iniciales() { return iniciales(this.nombres, this.apellidos); }

  darDeBaja() {
    if (!this.activo) throw new ErrorReglaNegocio('El estudiante ya está dado de baja.');
    this.activo = false;
  }
}
