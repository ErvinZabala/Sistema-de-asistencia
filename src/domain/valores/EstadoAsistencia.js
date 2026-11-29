/** Value object: los estados posibles de un estudiante en una sesión. */
export const EstadoAsistencia = Object.freeze({
  PRESENTE: 'presente',
  TARDANZA: 'tardanza',
  AUSENTE: 'ausente',
  LICENCIA: 'licencia',
});

export const ESTADOS = Object.freeze(Object.values(EstadoAsistencia));

export function esEstadoValido(estado) {
  return ESTADOS.includes(estado);
}

/** Regla de negocio: la tardanza cuenta como asistencia. */
export function cuentaComoAsistencia(estado) {
  return estado === EstadoAsistencia.PRESENTE || estado === EstadoAsistencia.TARDANZA;
}

/** Regla de negocio: la licencia justificada no penaliza (no entra al denominador). */
export function cuentaParaPorcentaje(estado) {
  return estado !== EstadoAsistencia.LICENCIA;
}
