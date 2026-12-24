import { EstadoAsistencia, conteoVacio } from '../valores/EstadoAsistencia.js';
import { ReglasSeguimiento, TipoAlerta } from '../valores/ReglasSeguimiento.js';
import { sumarDias } from '../valores/Fecha.js';

/** Ventana de las alertas por acumulación: los últimos 30 días. */
export const VENTANA_DIAS = 30;

/**
 * Servicio de dominio (funciones puras) sobre las listas diarias de un paralelo.
 * `listas` son ListaDiaria; solo cuentan las registradas.
 */

/** Marcas de un estudiante, en orden de fecha: [{ fecha, estado, nota }]. */
export function historialDe(estudianteId, listas) {
  return listas
    .filter((l) => l.registrada && l.registroDe(estudianteId))
    .map((l) => ({ fecha: l.fecha, ...l.registroDe(estudianteId) }))
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
}

export function contar(historial, desde = null, hasta = null) {
  const c = conteoVacio();
  historial.filter((h) => (!desde || h.fecha >= desde) && (!hasta || h.fecha <= hasta)).forEach((h) => { c[h.estado] += 1; });
  return c;
}

/**
 * Faltas seguidas al día de hoy: cuenta hacia atrás desde la última lista.
 * La licencia no corta la racha ni la alarga (es una ausencia avisada).
 */
export function faltasSeguidas(historial) {
  let racha = 0;
  for (let i = historial.length - 1; i >= 0; i -= 1) {
    const { estado } = historial[i];
    if (estado === EstadoAsistencia.FALTA) racha += 1;
    else if (estado !== EstadoAsistencia.LICENCIA) break;
  }
  return racha;
}

/**
 * Alertas de un estudiante según las reglas de seguimiento, al día `hoy`:
 * faltas seguidas, faltas o atrasos acumulados en los últimos 30 días y asistencia baja en el trimestre.
 */
export function alertasDe(historial, reglas = new ReglasSeguimiento(), { hoy, trimestre = null }) {
  const alertas = [];
  const seguidas = faltasSeguidas(historial);
  if (seguidas >= reglas.faltasSeguidas) {
    alertas.push({ tipo: TipoAlerta.FALTAS_SEGUIDAS, valor: seguidas, texto: `${seguidas} faltas seguidas`, prioridad: 1 });
  }
  const reciente = contar(historial, sumarDias(hoy, -(VENTANA_DIAS - 1)), hoy);
  if (reciente.falta >= reglas.faltasMes) {
    alertas.push({ tipo: TipoAlerta.FALTAS_MES, valor: reciente.falta, texto: `${reciente.falta} faltas en 30 días`, prioridad: 2 });
  }
  if (reglas.atrasosMes > 0 && reciente.atraso >= reglas.atrasosMes) {
    alertas.push({ tipo: TipoAlerta.ATRASOS_MES, valor: reciente.atraso, texto: `${reciente.atraso} atrasos en 30 días`, prioridad: 4 });
  }
  if (trimestre) {
    const porcentaje = reglas.porcentaje(contar(historial, trimestre.inicio, trimestre.fin));
    if (porcentaje !== null && porcentaje < reglas.asistenciaMinima) {
      alertas.push({ tipo: TipoAlerta.ASISTENCIA_BAJA, valor: porcentaje, texto: `${String(porcentaje).replace('.', ',')} % de asistencia en el trimestre`, prioridad: 3 });
    }
  }
  return alertas.sort((a, b) => a.prioridad - b.prioridad);
}

/** Resumen de un estudiante en un rango: conteo y porcentaje. */
export function resumenDe(historial, reglas, desde, hasta) {
  const conteo = contar(historial, desde, hasta);
  return { ...conteo, dias: conteo.presente + conteo.atraso + conteo.falta + conteo.licencia, porcentaje: reglas.porcentaje(conteo) };
}
