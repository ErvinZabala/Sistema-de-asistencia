import { PoliticaAsistencia } from '../../domain/valores/PoliticaAsistencia.js';

/**
 * Consulta de solo lectura: resume registros que aún no se guardaron
 * (contadores en vivo mientras el docente marca). Reutiliza la misma
 * política del dominio para que la UI y el guardado nunca discrepen.
 */
export function resumirRegistros(registros, politica = {}) {
  const marcados = registros.filter((r) => r.estado);
  const conteo = { presente: 0, tardanza: 0, ausente: 0, licencia: 0 };
  marcados.forEach((r) => { conteo[r.estado] += 1; });
  const delDia = new PoliticaAsistencia({ ...politica, tardanzasPorFalta: 0 });
  return { total: marcados.length, ...conteo, porcentaje: delDia.calcular(conteo).porcentaje };
}
