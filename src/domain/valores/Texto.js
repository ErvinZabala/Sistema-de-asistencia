import { ErrorValidacion } from '../errores.js';

const PATRON_NOMBRE = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' .-]+$/;

/** Clave sin tildes ni mayúsculas para comparar nombres. */
export const normalizar = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

export const limpiar = (t) => String(t ?? '').trim().replace(/\s+/g, ' ');

/** Texto libre obligatorio u opcional con largo mínimo y máximo. */
export function texto(valor, campo, etiqueta, { min = 2, max = 80, requerido = true } = {}) {
  const limpio = limpiar(valor);
  if (!limpio && !requerido) return null;
  if (limpio.length < min) throw new ErrorValidacion(`${etiqueta} debe tener al menos ${min} caracteres.`, campo);
  if (limpio.length > max) throw new ErrorValidacion(`${etiqueta} no puede superar ${max} caracteres.`, campo);
  return limpio;
}

/** Nombres o apellidos de una persona (letras, espacios, apóstrofes y guiones). */
export function nombrePersona(valor, campo, etiqueta) {
  const limpio = texto(valor, campo, etiqueta, { min: 2, max: 60 });
  if (!PATRON_NOMBRE.test(limpio)) throw new ErrorValidacion(`${etiqueta} solo puede contener letras y espacios.`, campo);
  return limpio;
}

export function entero(valor, campo, etiqueta, min, max) {
  const n = typeof valor === 'string' && valor.trim() !== '' ? Number(valor) : valor;
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new ErrorValidacion(`${etiqueta} debe ser un número entero entre ${min} y ${max}.`, campo);
  }
  return n;
}

export const iniciales = (nombres, apellidos) => `${limpiar(nombres)[0] ?? ''}${limpiar(apellidos)[0] ?? ''}`.toUpperCase();

/** Teléfono boliviano de 8 dígitos (celular 6xxxxxxx / 7xxxxxxx o fijo con código de área). */
export function telefono(valor, campo = 'telefono', requerido = true) {
  const limpio = String(valor ?? '').replace(/[\s.-]/g, '');
  if (!limpio && !requerido) return null;
  if (!/^[2-7]\d{7}$/.test(limpio)) throw new ErrorValidacion('El teléfono debe tener 8 dígitos (ej. 71234567).', campo);
  return limpio;
}
