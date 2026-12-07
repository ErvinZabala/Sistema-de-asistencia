import { PoliticaAsistencia, Situacion } from '../valores/PoliticaAsistencia.js';
import { TipoClase } from '../valores/BloqueHorario.js';

const vacio = () => ({ presente: 0, tardanza: 0, ausente: 0, licencia: 0 });

/**
 * Servicio de dominio (funciones puras): asistencia de un estudiante en un
 * curso según el reglamento. Solo cuentan las clases registradas. Si el
 * reglamento fija un mínimo para prácticas, se calcula también por separado.
 */
export function estadisticasDeEstudiante(estudianteId, sesiones, politica = PoliticaAsistencia.porDefecto(), { excepcionAprobada = false } = {}) {
  const total = vacio();
  const practica = vacio();
  let clases = 0;
  let clasesPractica = 0;
  for (const s of sesiones) {
    if (!s.registrada) continue;
    const r = s.registroDe(estudianteId);
    if (!r) continue;
    clases += 1;
    total[r.estado] += 1;
    if (s.tipo === TipoClase.PRACTICA) {
      clasesPractica += 1;
      practica[r.estado] += 1;
    }
  }
  const { porcentaje } = politica.calcular(total);
  const porcentajePractica = clasesPractica ? politica.calcular(practica).porcentaje : null;
  return {
    estudianteId,
    clases,
    ...total,
    porcentaje,
    porcentajePractica,
    situacion: politica.situacion({ porcentaje, porcentajePractica, excepcionAprobada }),
    enRiesgo: porcentaje !== null && porcentaje < politica.umbralExamen,
  };
}

/** Resumen de un curso: estadísticas por estudiante y totales por situación. */
export function estadisticasDeCurso(estudianteIds, sesiones, politica = PoliticaAsistencia.porDefecto(), excepcionesAprobadas = new Set()) {
  const porEstudiante = estudianteIds.map((id) => estadisticasDeEstudiante(id, sesiones, politica, { excepcionAprobada: excepcionesAprobadas.has(id) }));
  const totales = porEstudiante.reduce((acc, e) => {
    const { asistidas, computables } = politica.calcular(e);
    return { asistidas: acc.asistidas + asistidas, computables: acc.computables + computables };
  }, { asistidas: 0, computables: 0 });
  const contar = (situacion) => porEstudiante.filter((e) => e.situacion === situacion).length;
  return {
    porEstudiante,
    clasesRegistradas: sesiones.filter((s) => s.registrada).length,
    porcentajePromedio: totales.computables ? Math.round((totales.asistidas / totales.computables) * 1000) / 10 : null,
    habilitados: contar(Situacion.HABILITADO) + contar(Situacion.HABILITADO_EXCEPCION),
    requierenExcepcion: contar(Situacion.REQUIERE_EXCEPCION),
    inhabilitados: contar(Situacion.INHABILITADO),
  };
}
