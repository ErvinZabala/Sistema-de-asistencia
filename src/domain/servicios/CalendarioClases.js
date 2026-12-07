import { diaDeSemana } from '../valores/BloqueHorario.js';
import { sumarDias } from '../valores/Fecha.js';

/**
 * Servicio de dominio: clases programadas de un curso entre dos fechas,
 * según su horario semanal (una por cada bloque cuyo día coincide).
 */
export function clasesProgramadas(curso, desde, hasta) {
  const clases = [];
  if (!desde || !hasta || desde > hasta) return clases;
  for (let fecha = desde; fecha <= hasta; fecha = sumarDias(fecha, 1)) {
    const dia = diaDeSemana(fecha);
    curso.horario
      .filter((b) => b.dia === dia)
      .forEach((b) => clases.push({ fecha, inicio: b.inicio, fin: b.fin, tipo: b.tipo, aulaId: b.aulaId }));
  }
  return clases;
}

/** Intersección de un rango con el periodo académico. */
export function recortarAlPeriodo(periodo, desde, hasta) {
  return { desde: desde < periodo.inicio ? periodo.inicio : desde, hasta: hasta > periodo.fin ? periodo.fin : hasta };
}
