/**
 * Value object: estados de un estudiante en la lista del día, con las letras
 * que se usan en los registros de las unidades educativas bolivianas:
 * P presente, A atraso, F falta, L licencia.
 */
export const EstadoAsistencia = Object.freeze({
  PRESENTE: 'presente',
  ATRASO: 'atraso',
  FALTA: 'falta',
  LICENCIA: 'licencia',
});

export const ESTADOS = Object.freeze(Object.values(EstadoAsistencia));

export const LETRA = Object.freeze({ presente: 'P', atraso: 'A', falta: 'F', licencia: 'L' });

export const esEstadoValido = (estado) => ESTADOS.includes(estado);

/** El atraso cuenta como asistencia: la normativa pide no dejar fuera al que llega tarde. */
export const cuentaComoAsistencia = (estado) => estado === EstadoAsistencia.PRESENTE || estado === EstadoAsistencia.ATRASO;

export const conteoVacio = () => ({ presente: 0, atraso: 0, falta: 0, licencia: 0 });
