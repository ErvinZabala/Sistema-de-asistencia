import { PoliticaAsistencia } from '../valores/PoliticaAsistencia.js';

/** Umbral por defecto (cada institución puede definir el suyo en su PoliticaAsistencia). */
export const UMBRAL_RIESGO = 80;

const comoPolitica = (p) => {
  if (p instanceof PoliticaAsistencia) return p;
  if (typeof p === 'number') return new PoliticaAsistencia({ umbralRiesgo: p });
  return new PoliticaAsistencia(p ?? {});
};

/**
 * Servicio de dominio (funciones puras, sin estado): calcula estadísticas
 * a partir de sesiones aplicando la política de la institución.
 * Solo cuentan las sesiones guardadas (cerradas); las abiertas son borradores.
 */
export function estadisticasDeEstudiante(estudianteId, sesiones, politica = PoliticaAsistencia.porDefecto()) {
  const reglas = comoPolitica(politica);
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
  const { porcentaje } = reglas.calcular(conteo);
  return {
    estudianteId,
    sesiones: sesionesConRegistro,
    ...conteo,
    porcentaje,
    enRiesgo: reglas.estaEnRiesgo(porcentaje),
  };
}

/** Promedio ponderado del curso (asistencias / registros computables de estudiantes vigentes). */
export function estadisticasDeCurso(curso, sesiones, politica = PoliticaAsistencia.porDefecto()) {
  const reglas = comoPolitica(politica);
  const cerradas = sesiones.filter((s) => s.cerrada && s.cursoId === curso.id);
  const porEstudiante = curso.estudiantes.map((e) => estadisticasDeEstudiante(e.id, cerradas, reglas));
  const totales = porEstudiante.reduce((acc, e) => {
    const { asistidas, computables } = reglas.calcular(e);
    return { asistidas: acc.asistidas + asistidas, computables: acc.computables + computables };
  }, { asistidas: 0, computables: 0 });
  const fechas = cerradas.map((s) => s.fecha).sort();
  return {
    cursoId: curso.id,
    sesionesRegistradas: cerradas.length,
    porcentajePromedio: totales.computables === 0 ? null : Math.round((totales.asistidas / totales.computables) * 1000) / 10,
    estudiantesEnRiesgo: porEstudiante.filter((e) => e.enRiesgo).length,
    ultimaSesion: fechas.at(-1) ?? null,
    porEstudiante,
  };
}
