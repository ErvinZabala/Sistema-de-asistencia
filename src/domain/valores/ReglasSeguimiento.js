import { entero } from './Texto.js';

const redondear = (n) => Math.round(n * 10) / 10;

export const TipoAlerta = Object.freeze({
  FALTAS_SEGUIDAS: 'faltas-seguidas',
  FALTAS_MES: 'faltas-mes',
  ATRASOS_MES: 'atrasos-mes',
  ASISTENCIA_BAJA: 'asistencia-baja',
});

/**
 * Value object: cuándo la unidad educativa considera que un estudiante necesita
 * seguimiento. No hay un porcentaje que defina la promoción: estas reglas solo
 * sirven para avisar a tiempo a la familia y prevenir el abandono.
 */
export class ReglasSeguimiento {
  constructor({ faltasSeguidas = 3, faltasMes = 5, atrasosMes = 6, asistenciaMinima = 85 } = {}) {
    this.faltasSeguidas = entero(faltasSeguidas, 'faltasSeguidas', 'Las faltas seguidas', 2, 10);
    this.faltasMes = entero(faltasMes, 'faltasMes', 'Las faltas en 30 días', 2, 20);
    this.atrasosMes = entero(atrasosMes, 'atrasosMes', 'Los atrasos en 30 días', 0, 20);
    this.asistenciaMinima = entero(asistenciaMinima, 'asistenciaMinima', 'La asistencia mínima', 50, 100);
    Object.freeze(this);
  }

  /** Porcentaje de asistencia: el atraso cuenta como asistencia y la licencia no se computa. */
  porcentaje({ presente = 0, atraso = 0, falta = 0 }) {
    const computables = presente + atraso + falta;
    return computables === 0 ? null : redondear(((presente + atraso) / computables) * 100);
  }

  aPlano() {
    return { faltasSeguidas: this.faltasSeguidas, faltasMes: this.faltasMes, atrasosMes: this.atrasosMes, asistenciaMinima: this.asistenciaMinima };
  }
}
