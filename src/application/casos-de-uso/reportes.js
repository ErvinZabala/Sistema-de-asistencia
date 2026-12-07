import { EstadoPlanilla } from '../../domain/entidades/Planilla.js';
import { EstadoExcepcion } from '../../domain/entidades/SolicitudExcepcion.js';
import { codigoVerificacion } from '../../domain/servicios/CodigoVerificacion.js';
import { estadisticasDeEstudiante } from '../../domain/servicios/EstadisticasAsistencia.js';
import { Situacion } from '../../domain/valores/PoliticaAsistencia.js';
import { mesesEntre } from '../../domain/valores/Fecha.js';
import { ErrorValidacion } from '../../domain/errores.js';
import { cargarCurso, dtoCurso, dtoEstudiante, inscripcionesDe, obtenerOFallar, porApellidos, universidad } from '../comun.js';
import { construirPlanilla } from './planillas.js';
import { ListarCursos } from './docencia.js';

const ETIQUETA_SITUACION = {
  [Situacion.HABILITADO]: 'Habilitado',
  [Situacion.HABILITADO_EXCEPCION]: 'Habilitado por excepción',
  [Situacion.REQUIERE_EXCEPCION]: 'Requiere excepción',
  [Situacion.INHABILITADO]: 'Inhabilitado',
  [Situacion.SIN_DATOS]: 'Sin datos',
  retirado: 'Retirado',
};

/** Caso de uso: lista oficial de habilitados para el examen final de un curso. */
export class ReporteHabilitados {
  constructor(d) { this.d = d; }

  async ejecutar({ cursoId }) {
    const ctx = await cargarCurso(this.d, cursoId);
    const { uni, materia, curso } = ctx;
    const sesiones = await this.d.sesiones.listar({ cursoId });
    const solicitudes = await this.d.excepciones.listar({ cursoId });
    const filas = [];
    for (const insc of await inscripcionesDe(this.d, cursoId)) {
      const e = await this.d.estudiantes.obtenerPorId(insc.estudianteId);
      if (!e) continue;
      const suyas = solicitudes.filter((s) => s.estudianteId === e.id).sort((a, b) => a.creadaEn.localeCompare(b.creadaEn));
      const solicitud = suyas.at(-1) ?? null;
      const stats = estadisticasDeEstudiante(e.id, sesiones, uni.politica, {
        excepcionAprobada: suyas.some((s) => s.estado === EstadoExcepcion.APROBADA),
      });
      filas.push({
        estudiante: dtoEstudiante(e),
        nombre: e.nombreCompleto,
        ...stats,
        etiquetaSituacion: ETIQUETA_SITUACION[stats.situacion],
        solicitud: solicitud ? { id: solicitud.id, estado: solicitud.estado, motivo: solicitud.motivo, respaldo: solicitud.respaldo } : null,
        puedeSolicitar: stats.situacion === Situacion.REQUIERE_EXCEPCION && !suyas.some((s) => s.estado !== EstadoExcepcion.RECHAZADA),
      });
    }
    filas.sort(porApellidos);
    const contar = (s) => filas.filter((f) => f.situacion === s).length;
    return {
      curso: dtoCurso(ctx),
      universidad: { nombre: uni.nombre, coordinacion: uni.coordinacion },
      politica: uni.politica.aPlano(),
      emitidoEl: this.d.reloj.hoy(),
      clasesRegistradas: sesiones.filter((s) => s.registrada).length,
      filas,
      totales: {
        inscritos: filas.length,
        habilitados: contar(Situacion.HABILITADO),
        porExcepcion: contar(Situacion.HABILITADO_EXCEPCION),
        requierenExcepcion: contar(Situacion.REQUIERE_EXCEPCION),
        inhabilitados: contar(Situacion.INHABILITADO),
      },
      codigoVerificacion: codigoVerificacion(`HE-${materia.sigla.replace('-', '')}${curso.grupo}`,
        filas.map((f) => [f.estudiante.codigo, f.porcentaje, f.situacion])),
    };
  }
}

/** Caso de uso: consolidado institucional del periodo, agrupado por carrera. */
export class ReporteConsolidado {
  constructor(d) { this.d = d; }

  async ejecutar({ periodoId = null } = {}) {
    const uni = await universidad(this.d);
    const { periodo, cursos, mesActual } = await new ListarCursos(this.d).ejecutar({ periodoId });
    if (!periodo) return { periodo: null, carreras: [], totales: {} };
    const meses = mesesEntre(periodo.inicio, periodo.fin).filter((m) => m <= mesActual);

    const filas = [];
    for (const c of cursos) {
      const planillas = await this.d.planillas.listar({ cursoId: c.id });
      const estadoDe = (mes) => planillas.find((p) => p.mes === mes)?.estado ?? EstadoPlanilla.BORRADOR;
      filas.push({
        ...c,
        planillas: meses.map((mes) => ({ mes, estado: estadoDe(mes) })),
        planillasValidadas: meses.filter((m) => estadoDe(m) === EstadoPlanilla.VALIDADA).length,
        planillasPorValidar: meses.filter((m) => estadoDe(m) === EstadoPlanilla.ENVIADA).length,
      });
    }
    const pendientes = await this.d.excepciones.listar({ estado: EstadoExcepcion.PENDIENTE });
    const carreras = uni.carreras
      .map((carrera) => {
        const suyas = filas.filter((f) => f.carreraId === carrera.id);
        const conDatos = suyas.filter((f) => f.porcentajePromedio !== null);
        return {
          ...carrera,
          cursos: suyas,
          inscripciones: suyas.reduce((n, f) => n + f.inscritos, 0),
          porcentajePromedio: conDatos.length ? Math.round((conDatos.reduce((n, f) => n + f.porcentajePromedio, 0) / conDatos.length) * 10) / 10 : null,
          inhabilitados: suyas.reduce((n, f) => n + f.inhabilitados, 0),
        };
      })
      .filter((c) => c.cursos.length);
    const conDatos = filas.filter((f) => f.porcentajePromedio !== null);
    return {
      periodo,
      meses,
      universidad: { nombre: uni.nombre, coordinacion: uni.coordinacion },
      emitidoEl: this.d.reloj.hoy(),
      carreras,
      totales: {
        cursos: filas.length,
        inscripciones: filas.reduce((n, f) => n + f.inscritos, 0),
        porcentajePromedio: conDatos.length ? Math.round((conDatos.reduce((n, f) => n + f.porcentajePromedio, 0) / conDatos.length) * 10) / 10 : null,
        inhabilitados: filas.reduce((n, f) => n + f.inhabilitados, 0),
        requierenExcepcion: filas.reduce((n, f) => n + f.requierenExcepcion, 0),
        planillasPorValidar: filas.reduce((n, f) => n + f.planillasPorValidar, 0),
        clasesSinRegistrar: filas.reduce((n, f) => n + f.clasesSinRegistrar, 0),
        excepcionesPendientes: pendientes.length,
      },
    };
  }
}

/** Caso de uso: constancia de asistencia de un estudiante (todas sus materias del periodo). */
export class ConstanciaEstudiante {
  constructor(d) { this.d = d; }

  async ejecutar({ estudianteId, periodoId = null }) {
    const uni = await universidad(this.d);
    const e = await obtenerOFallar(this.d.estudiantes, estudianteId, 'No existe el estudiante seleccionado.');
    const periodo = periodoId ? uni.periodo(periodoId) : uni.periodoVigente(this.d.reloj.hoy());
    const cursos = [];
    for (const insc of await this.d.inscripciones.listar({ estudianteId })) {
      const ctx = await cargarCurso(this.d, insc.cursoId);
      if (periodo && ctx.periodo.id !== periodo.id) continue;
      const sesiones = await this.d.sesiones.listar({ cursoId: insc.cursoId });
      const aprobada = (await this.d.excepciones.listar({ cursoId: insc.cursoId, estudianteId, estado: EstadoExcepcion.APROBADA })).length > 0;
      const stats = estadisticasDeEstudiante(e.id, sesiones, uni.politica, { excepcionAprobada: aprobada });
      cursos.push({
        inscripcionId: insc.id,
        inscritoEl: insc.fecha,
        activa: insc.activa,
        curso: dtoCurso(ctx),
        ...stats,
        etiquetaSituacion: ETIQUETA_SITUACION[insc.activa ? stats.situacion : 'retirado'],
      });
    }
    cursos.sort((a, b) => a.curso.sigla.localeCompare(b.curso.sigla));
    let carrera = null;
    try { carrera = e.carreraId ? uni.carrera(e.carreraId) : null; } catch { carrera = null; }
    return {
      estudiante: dtoEstudiante(e),
      carrera: carrera ? { ...carrera } : null,
      periodo: periodo ? { ...periodo } : null,
      universidad: { nombre: uni.nombre, coordinacion: uni.coordinacion },
      politica: uni.politica.aPlano(),
      emitidoEl: this.d.reloj.hoy(),
      cursos,
      codigoVerificacion: codigoVerificacion(`CA-${e.codigo.replace('-', '')}`, cursos.map((c) => [c.curso.sigla, c.curso.grupo, c.porcentaje])),
    };
  }
}

/** Convierte filas a CSV (separador ';' para Excel en español). */
export function aCsv(filas, separador = ';') {
  const celda = (valor) => {
    const t = valor === null || valor === undefined ? '' : String(valor);
    return t.includes(separador) || /["\n\r]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t;
  };
  return filas.map((f) => f.map(celda).join(separador)).join('\r\n');
}

const pct = (v) => (v === null || v === undefined ? '' : v.toFixed(1).replace('.', ','));

/** Caso de uso: exportar un reporte a CSV (Excel) mediante el puerto de descarga. */
export class ExportarReporte {
  constructor(d) { this.d = d; }

  async ejecutar({ reporte, cursoId = null, mes = null, periodoId = null, estudianteId = null }) {
    let nombre;
    let filas;
    if (reporte === 'planilla') {
      const p = await construirPlanilla(this.d, cursoId, mes);
      nombre = `planilla-${p.curso.sigla}-${p.curso.grupo}-${p.mes}`;
      filas = [
        ['N.º', 'Código', 'Apellidos y nombres', ...p.columnas.map((c) => `${c.fecha} ${c.inicio}`), 'P', 'T', 'A', 'L', '% mes', '% acumulado', 'Situación'],
        ...p.filas.map((f, i) => [i + 1, f.estudiante.codigo, f.nombre, ...f.marcas, f.conteoMes.presente, f.conteoMes.tardanza,
          f.conteoMes.ausente, f.conteoMes.licencia, pct(f.porcentajeMes), pct(f.porcentajeAcumulado), ETIQUETA_SITUACION[f.situacion]]),
      ];
    } else if (reporte === 'habilitados') {
      const r = await new ReporteHabilitados(this.d).ejecutar({ cursoId });
      nombre = `habilitados-${r.curso.sigla}-${r.curso.grupo}`;
      filas = [
        ['N.º', 'Código', 'Apellidos y nombres', 'Clases', 'P', 'T', 'A', 'L', '% asistencia', '% práctica', 'Situación'],
        ...r.filas.map((f, i) => [i + 1, f.estudiante.codigo, f.nombre, f.clases, f.presente, f.tardanza, f.ausente, f.licencia,
          pct(f.porcentaje), pct(f.porcentajePractica), f.etiquetaSituacion]),
      ];
    } else if (reporte === 'consolidado') {
      const r = await new ReporteConsolidado(this.d).ejecutar({ periodoId });
      nombre = `consolidado-${r.periodo?.nombre ?? 'periodo'}`.replace(/\s+/g, '-');
      filas = [
        ['Carrera', 'Sigla', 'Materia', 'Grupo', 'Docente', 'Inscritos', '% promedio', 'Inhabilitados', 'Requieren excepción', 'Planillas validadas'],
        ...r.carreras.flatMap((c) => c.cursos.map((f) => [c.nombre, f.sigla, f.materia, f.grupo, f.docente.nombre, f.inscritos,
          pct(f.porcentajePromedio), f.inhabilitados, f.requierenExcepcion, `${f.planillasValidadas}/${f.planillas.length}`])),
      ];
    } else if (reporte === 'constancia') {
      const r = await new ConstanciaEstudiante(this.d).ejecutar({ estudianteId, periodoId });
      nombre = `constancia-${r.estudiante.codigo}`;
      filas = [
        ['Sigla', 'Materia', 'Grupo', 'Docente', 'Clases', '% asistencia', 'Situación'],
        ...r.cursos.map((c) => [c.curso.sigla, c.curso.materia, c.curso.grupo, c.curso.docente.nombre, c.clases, pct(c.porcentaje), c.etiquetaSituacion]),
      ];
    } else {
      throw new ErrorValidacion(`Reporte desconocido: ${reporte}.`, 'reporte');
    }
    const nombreArchivo = `${reporte === 'planilla' ? nombre : `${nombre}-${this.d.reloj.hoy()}`}.csv`.toLowerCase();
    await this.d.servicioDescarga.descargar(nombreArchivo, `﻿${aCsv(filas)}`, 'text/csv;charset=utf-8');
    return { nombreArchivo, totalFilas: filas.length - 1 };
  }
}

export { ETIQUETA_SITUACION };
