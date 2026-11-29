import { ErrorValidacion } from '../errores.js';

export const EDAD_MINIMA = 3; // el rango fino depende del tipo de institución (PlantillaInstitucion)
export const EDAD_MAXIMA = 99;
const PATRON_NOMBRE = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' .-]+$/;

/** Entidad Estudiante: se valida a sí misma al construirse (siempre en estado válido). */
export class Estudiante {
  constructor({ id, nombre, edad, avatar = null }) {
    if (!id || typeof id !== 'string') {
      throw new ErrorValidacion('El estudiante necesita un identificador.', 'id');
    }
    this.id = id;
    this.nombre = Estudiante.validarNombre(nombre);
    this.edad = Estudiante.validarEdad(edad);
    this.avatar = avatar || null;
    Object.freeze(this);
  }

  static validarNombre(nombre) {
    const limpio = String(nombre ?? '').trim().replace(/\s+/g, ' ');
    if (limpio.length < 3) {
      throw new ErrorValidacion('El nombre debe tener al menos 3 caracteres.', 'nombre');
    }
    if (limpio.length > 60) {
      throw new ErrorValidacion('El nombre no puede superar los 60 caracteres.', 'nombre');
    }
    if (!PATRON_NOMBRE.test(limpio)) {
      throw new ErrorValidacion('El nombre solo puede contener letras y espacios.', 'nombre');
    }
    return limpio;
  }

  static validarEdad(edad) {
    const numero = typeof edad === 'string' && edad.trim() !== '' ? Number(edad) : edad;
    if (!Number.isInteger(numero)) {
      throw new ErrorValidacion('La edad debe ser un número entero.', 'edad');
    }
    if (numero < EDAD_MINIMA || numero > EDAD_MAXIMA) {
      throw new ErrorValidacion(`La edad debe estar entre ${EDAD_MINIMA} y ${EDAD_MAXIMA} años.`, 'edad');
    }
    return numero;
  }

  /** Clave para detectar duplicados sin importar mayúsculas ni tildes. */
  get claveNombre() {
    return this.nombre.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  }
}
