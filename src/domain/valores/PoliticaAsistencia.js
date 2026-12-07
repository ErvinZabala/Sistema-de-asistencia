import { ErrorValidacion } from '../errores.js';

const redondear = (n) => Math.round(n * 10) / 10;

const entero = (valor, campo, mensaje, min, max) => {
  const n = Number(valor);
  if (!Number.isInteger(n) || n < min || n > max) throw new ErrorValidacion(mensaje, campo);
  return n;
};

/** Situación de un estudiante frente al examen final. */
export const Situacion = Object.freeze({
  SIN_DATOS: 'sin-datos',
  HABILITADO: 'habilitado',
  HABILITADO_EXCEPCION: 'habilitado-excepcion',
  REQUIERE_EXCEPCION: 'requiere-excepcion',
  INHABILITADO: 'inhabilitado',
});

/**
 * Value object: reglamento de asistencia de la universidad.
 * Modela las reglas habituales en Bolivia: 80 % para rendir el examen final,
 * excepción con justificativos a partir de un mínimo (p. ej. 70 %) y, en
 * algunas universidades, un umbral más alto para las clases prácticas.
 */
export class PoliticaAsistencia {
  constructor({
    umbralExamen = 80,
    umbralExcepcion = 70,
    umbralPractica = null,
    tardanzaCuentaComoAsistencia = true,
    tardanzasPorFalta = 3,
  } = {}) {
    this.umbralExamen = entero(umbralExamen, 'umbralExamen', 'El mínimo para el examen debe estar entre 50 y 100 %.', 50, 100);
    this.umbralExcepcion = entero(umbralExcepcion, 'umbralExcepcion',
      `El mínimo con excepción debe estar entre 0 (sin excepción) y ${this.umbralExamen} %.`, 0, this.umbralExamen);
    this.umbralPractica = umbralPractica === null || umbralPractica === '' || umbralPractica === undefined
      ? null
      : entero(umbralPractica, 'umbralPractica', `El mínimo de prácticas debe estar entre ${this.umbralExamen} y 100 %.`, this.umbralExamen, 100);
    this.tardanzaCuentaComoAsistencia = tardanzaCuentaComoAsistencia === true || tardanzaCuentaComoAsistencia === 'true';
    this.tardanzasPorFalta = entero(tardanzasPorFalta, 'tardanzasPorFalta', 'Las tardanzas por falta deben estar entre 0 (no se convierten) y 10.', 0, 10);
    Object.freeze(this);
  }

  static porDefecto() {
    return new PoliticaAsistencia();
  }

  /**
   * Porcentaje de asistencia de un conteo:
   * las licencias no se computan; la tardanza cuenta o no según el reglamento,
   * y cada N tardanzas se convierte en una falta.
   */
  calcular({ presente = 0, tardanza = 0, ausente = 0 }) {
    const computables = presente + tardanza + ausente;
    let tardanzasValidas = 0;
    if (this.tardanzaCuentaComoAsistencia) {
      tardanzasValidas = tardanza - (this.tardanzasPorFalta > 0 ? Math.floor(tardanza / this.tardanzasPorFalta) : 0);
    }
    const asistidas = presente + tardanzasValidas;
    return { asistidas, computables, porcentaje: computables === 0 ? null : redondear((asistidas / computables) * 100) };
  }

  /** Situación frente al examen final (teoría y, si aplica, prácticas). */
  situacion({ porcentaje, porcentajePractica = null, excepcionAprobada = false }) {
    if (porcentaje === null || porcentaje === undefined) return Situacion.SIN_DATOS;
    const practicaInsuficiente = this.umbralPractica !== null && porcentajePractica !== null && porcentajePractica < this.umbralPractica;
    if (practicaInsuficiente) return Situacion.INHABILITADO;
    if (porcentaje >= this.umbralExamen) return Situacion.HABILITADO;
    if (this.umbralExcepcion > 0 && porcentaje >= this.umbralExcepcion) {
      return excepcionAprobada ? Situacion.HABILITADO_EXCEPCION : Situacion.REQUIERE_EXCEPCION;
    }
    return Situacion.INHABILITADO;
  }

  /** ¿El porcentaje permite solicitar una excepción? */
  admiteExcepcion(porcentaje) {
    return porcentaje !== null && this.umbralExcepcion > 0 && porcentaje >= this.umbralExcepcion && porcentaje < this.umbralExamen;
  }

  aPlano() {
    return {
      umbralExamen: this.umbralExamen,
      umbralExcepcion: this.umbralExcepcion,
      umbralPractica: this.umbralPractica,
      tardanzaCuentaComoAsistencia: this.tardanzaCuentaComoAsistencia,
      tardanzasPorFalta: this.tardanzasPorFalta,
    };
  }
}
