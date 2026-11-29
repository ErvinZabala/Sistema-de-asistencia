/** Convierte filas a CSV (separador ';' para que Excel en español lo abra en columnas). */
export function aCsv(filas, separador = ';') {
  const celda = (valor) => {
    const texto = valor === null || valor === undefined ? '' : String(valor);
    const necesitaComillas = texto.includes(separador) || /["\n\r]/.test(texto);
    return necesitaComillas ? `"${texto.replaceAll('"', '""')}"` : texto;
  };
  return filas.map((fila) => fila.map(celda).join(separador)).join('\r\n');
}

/**
 * Caso de uso: exportar el reporte del curso a CSV.
 * Reutiliza GenerarReporteCurso (composición de casos de uso) y entrega
 * el archivo mediante el puerto ServicioDescarga.
 */
export class ExportarReporteCsv {
  constructor({ generarReporteCurso, servicioDescarga, reloj }) {
    this.generarReporte = generarReporteCurso;
    this.descarga = servicioDescarga;
    this.reloj = reloj;
  }

  async ejecutar({ cursoId }) {
    const reporte = await this.generarReporte.ejecutar({ cursoId });
    const filas = [
      ['Estudiante', 'Edad', 'Sesiones', 'Presente', 'Tardanza', 'Ausente', 'Licencia', '% Asistencia', 'Situación'],
      ...reporte.estudiantes.map((e) => [
        e.nombre, e.edad, e.sesiones, e.presente, e.tardanza, e.ausente, e.licencia,
        e.porcentaje === null ? 'Sin datos' : e.porcentaje.toFixed(1).replace('.', ','),
        e.enRiesgo ? 'En riesgo' : 'Regular',
      ]),
    ];
    const nombreArchivo = `asistencia-${reporte.curso.id}-${this.reloj.hoy()}.csv`;
    // BOM para que Excel reconozca UTF-8 (tildes y ñ).
    await this.descarga.descargar(nombreArchivo, `﻿${aCsv(filas)}`, 'text/csv;charset=utf-8');
    return { nombreArchivo, totalFilas: filas.length - 1 };
  }
}
