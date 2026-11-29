import { cuentaComoAsistencia, cuentaParaPorcentaje } from '../valores/EstadoAsistencia.js';

/** Regla de negocio: por debajo de este porcentaje el estudiante está "en riesgo". */
export const UMBRAL_RIESGO = 80;

const redondear = (n) => Math.round(n * 10) / 10;

/**
 * Servicio de dominio (funciones puras, sin estado): calcula estadísticas
 * a partir de sesiones. Solo cuentan las sesiones guardadas (cerradas);
 * las abiertas son borradores.
 */
export function estadisticasDeEstudiante(estudianteId, sesiones, umbral = UMBRAL_RIESGO) {
  const conteo = { presente: 0, tardanza: 0, ausente: 0, licencia: 0 };
  let sesionesConRegistro = 0;
  sesiones
    .filter((s) => s.cerrada)
    .forEach((s) => {
      const r = s.registroDe(estudianteId);
      if (!r) return;
      sesionesConRegistro += 1;
      conteo[r.estado] += 1;
    });
  const computables = sesionesConRegistro - conteo.licencia;
  const asistidas = conteo.presente + conteo.tardanza;
  const porcentaje = computables === 0 ? null : redondear((asistidas / computables) * 100);
  return {
    estudianteId,
    sesiones: sesionesConRegistro,
    ...conteo,
    porcentaje,
    enRiesgo: porcentaje !== null && porcentaje < umbral,
  };
}

/** Promedio ponderado del curso (asistencias / registros computables de estudiantes vigentes). */
export function estadisticasDeCurso(curso, sesiones, umbral = UMBRAL_RIESGO) {
  const cerradas = sesiones.filter((s) => s.cerrada && s.cursoId === curso.id);
  const vigentes = new Set(curso.estudiantes.map((e) => e.id));
  let computables = 0;
  let asistidas = 0;
  cerradas.forEach((s) => s.registros.forEach((r) => {
    if (!vigentes.has(r.estudianteId)) return;
    if (cuentaParaPorcentaje(r.estado)) computables += 1;
    if (cuentaComoAsistencia(r.estado)) asistidas += 1;
  }));
  const porEstudiante = curso.estudiantes.map((e) => estadisticasDeEstudiante(e.id, cerradas, umbral));
  const fechas = cerradas.map((s) => s.fecha).sort();
  return {
    cursoId: curso.id,
    sesionesRegistradas: cerradas.length,
    porcentajePromedio: computables === 0 ? null : redondear((asistidas / computables) * 100),
    estudiantesEnRiesgo: porEstudiante.filter((e) => e.enRiesgo).length,
    ultimaSesion: fechas.at(-1) ?? null,
    porEstudiante,
  };
}
