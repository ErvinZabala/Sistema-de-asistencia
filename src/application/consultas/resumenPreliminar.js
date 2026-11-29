import { cuentaComoAsistencia, cuentaParaPorcentaje } from '../../domain/valores/EstadoAsistencia.js';

/**
 * Consulta de solo lectura: resume registros que aún no se guardaron
 * (contadores en vivo mientras el docente marca). Reutiliza las mismas
 * reglas del dominio para que la UI y el servidor nunca discrepen.
 */
export function resumirRegistros(registros) {
  const marcados = registros.filter((r) => r.estado);
  const conteo = { presente: 0, tardanza: 0, ausente: 0, licencia: 0 };
  marcados.forEach((r) => { conteo[r.estado] += 1; });
  const computables = marcados.filter((r) => cuentaParaPorcentaje(r.estado)).length;
  const asistieron = marcados.filter((r) => cuentaComoAsistencia(r.estado)).length;
  return {
    total: marcados.length,
    ...conteo,
    porcentaje: computables === 0 ? null : Math.round((asistieron / computables) * 1000) / 10,
  };
}
