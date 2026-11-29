import { ErrorValidacion } from '../errores.js';

const redondear = (n) => Math.round(n * 10) / 10;

/**
 * Value object: reglas de asistencia de una institución.
 * Cada colegio o universidad define las suyas (no hay un estándar único).
 */
export class PoliticaAsistencia {
  constructor({ umbralRiesgo = 80, tardanzaCuentaComoAsistencia = true, tardanzasPorFalta = 0 } = {}) {
    const umbral = Number(umbralRiesgo);
    if (!Number.isInteger(umbral) || umbral < 50 || umbral > 100) {
      throw new ErrorValidacion('El umbral de riesgo debe ser un número entero entre 50 y 100.', 'umbralRiesgo');
    }
    const porFalta = Number(tardanzasPorFalta);
    if (!Number.isInteger(porFalta) || porFalta < 0 || porFalta > 10) {
      throw new ErrorValidacion('Las tardanzas por falta deben estar entre 0 (desactivado) y 10.', 'tardanzasPorFalta');
    }
    this.umbralRiesgo = umbral;
    this.tardanzaCuentaComoAsistencia = tardanzaCuentaComoAsistencia === true || tardanzaCuentaComoAsistencia === 'true';
    this.tardanzasPorFalta = porFalta;
    Object.freeze(this);
  }

  static porDefecto() {
    return new PoliticaAsistencia();
  }

  /**
   * Aplica la política a un conteo de estados.
   * - Las licencias nunca penalizan (no entran en el denominador).
   * - Si la tardanza no cuenta, equivale a una falta.
   * - Si cuenta, cada `tardanzasPorFalta` tardanzas se convierte en una falta.
   */
  calcular({ presente = 0, tardanza = 0, ausente = 0 }) {
    const computables = presente + tardanza + ausente;
    let tardanzasValidas = 0;
    if (this.tardanzaCuentaComoAsistencia) {
      const convertidas = this.tardanzasPorFalta > 0 ? Math.floor(tardanza / this.tardanzasPorFalta) : 0;
      tardanzasValidas = tardanza - convertidas;
    }
    const asistidas = presente + tardanzasValidas;
    return {
      asistidas,
      computables,
      porcentaje: computables === 0 ? null : redondear((asistidas / computables) * 100),
    };
  }

  estaEnRiesgo(porcentaje) {
    return porcentaje !== null && porcentaje !== undefined && porcentaje < this.umbralRiesgo;
  }

  aPlano() {
    return {
      umbralRiesgo: this.umbralRiesgo,
      tardanzaCuentaComoAsistencia: this.tardanzaCuentaComoAsistencia,
      tardanzasPorFalta: this.tardanzasPorFalta,
    };
  }
}
