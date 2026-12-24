import { ErrorValidacion } from '../../domain/errores.js';
import { codigoVerificacion } from '../../domain/servicios/CodigoVerificacion.js';
import { contar, resumenDe } from '../../domain/servicios/Asistencia.js';
import { conteoVacio } from '../../domain/valores/EstadoAsistencia.js';
import { limitesDelMes, mesesEntre } from '../../domain/valores/Fecha.js';
import { NIVELES } from '../../domain/valores/Nivel.js';
import { normalizar } from '../../domain/valores/Texto.js';
import {
  alertasActuales, cargarTodo, dtoEstudiante, dtoParalelo, dtoSeguimiento, dtoTrimestre, listasPendientes, obtenerOFallar, seguimientoAbiertoDe,
} from '../comun.js';
import { RegistroMensual } from './asistencia.js';

const sumar = (a, b) => { Object.keys(a).forEach((k) => { a[k] += b[k]; }); return a; };

/** Trimestre pedido o el vigente. */
const trimestreElegido = (u, hoy, numero) => (numero ? u.trimestre(numero) : u.trimestreVigente(hoy));

/**
 * Caso de uso: centralizador trimestral de asistencia de un paralelo, el
 * documento que dirección firma al cerrar el trimestre.
 */
export async function construirCentralizador(d, { paraleloId, trimestre: numero = null }) {
  const todo = await cargarTodo(d);
  const { unidad: u, hoy } = todo;
  const paralelo = todo.paraleloPorId.get(paraleloId) ?? await obtenerOFallar(d.paralelos, null, 'No existe el paralelo seleccionado.');
  const t = trimestreElegido(u, hoy, numero);
  const meses = mesesEntre(t.inicio, t.fin).map((mes) => {
    const { desde, hasta } = limitesDelMes(mes);
    return { mes, desde: desde < t.inicio ? t.inicio : desde, hasta: hasta > t.fin ? t.fin : hasta };
  }).map((m) => ({ ...m, dias: u.diasLectivos(m.desde, m.hasta < hoy ? m.hasta : hoy).length }));

  const filas = todo.estudiantes
    .filter((e) => e.paraleloId === paraleloId && e.ingreso <= t.fin && (e.activo || e.retiro.fecha > t.inicio))
    .map((e) => {
      const h = todo.historiales.get(e.id) ?? [];
      const porMes = meses.map((m) => {
        const c = contar(h, m.desde, m.hasta);
        return { asistidos: c.presente + c.atraso, porcentaje: u.reglas.porcentaje(c) };
      });
      const total = resumenDe(h, u.reglas, t.inicio, t.fin);
      let observacion = null;
      if (!e.activo && e.retiro.fecha <= t.fin) observacion = `Retiro ${e.retiro.fecha.slice(8)}/${e.retiro.fecha.slice(5, 7)}: ${e.retiro.motivo}`;
      else if (e.ingreso > t.inicio) observacion = `Ingreso ${e.ingreso.slice(8)}/${e.ingreso.slice(5, 7)}`;
      return { estudiante: dtoEstudiante(e), porMes, total, bajo: total.porcentaje !== null && total.porcentaje < u.reglas.asistenciaMinima, observacion };
    });

  const total = filas.reduce((acc, f) => sumar(acc, { presente: f.total.presente, atraso: f.total.atraso, falta: f.total.falta, licencia: f.total.licencia }), conteoVacio());
  const pendientes = listasPendientes(todo, paralelo, t.inicio, t.fin);
  const maestro = todo.maestroPorId.get(paralelo.maestroId);
  return {
    unidad: { nombre: u.nombre, codigoSie: u.codigoSie, distrito: u.distrito, director: u.director, gestion: u.gestion },
    paralelo: dtoParalelo(paralelo, maestro),
    trimestre: dtoTrimestre(t),
    trimestres: u.trimestres.map(dtoTrimestre),
    hoy,
    meses,
    filas,
    reglas: u.reglas.aPlano(),
    resumen: {
      inscritos: filas.filter((f) => f.estudiante.activo).length,
      porcentaje: u.reglas.porcentaje(total),
      bajoMinimo: filas.filter((f) => f.bajo).length,
      listasPendientes: pendientes.length,
      ...total,
    },
    codigoVerificacion: codigoVerificacion(
      `CT${t.numero}-${u.gestion}-${paralelo.id.toUpperCase()}`,
      { paraleloId, t: t.numero, cerrado: t.cerradoEn, filas: filas.map((f) => [f.estudiante.rude, f.total.presente, f.total.atraso, f.total.falta, f.total.licencia]) },
    ),
  };
}

export class Centralizador {
  constructor(d) { this.d = d; }

  ejecutar(datos) { return construirCentralizador(this.d, datos); }
}

/** Caso de uso: resumen de la unidad educativa por nivel y paralelo en un trimestre. */
export class ResumenUnidad {
  constructor(d) { this.d = d; }

  async ejecutar({ trimestre: numero = null } = {}) {
    const todo = await cargarTodo(this.d);
    const { unidad: u, hoy } = todo;
    const t = trimestreElegido(u, hoy, numero);

    const filas = todo.paralelos.map((p) => {
      const estudiantes = todo.estudiantes.filter((e) => e.paraleloId === p.id);
      const activos = estudiantes.filter((e) => e.activo);
      const conteo = estudiantes.reduce((acc, e) => sumar(acc, contar(todo.historiales.get(e.id) ?? [], t.inicio, t.fin)), conteoVacio());
      return {
        ...dtoParalelo(p, todo.maestroPorId.get(p.maestroId)),
        inscritos: activos.length,
        retirados: estudiantes.length - activos.length,
        conteo,
        porcentaje: u.reglas.porcentaje(conteo),
        conAlerta: activos.filter((e) => alertasActuales(todo, e).length).length,
        enSeguimiento: activos.filter((e) => seguimientoAbiertoDe(todo, e.id)).length,
        listasPendientes: listasPendientes(todo, p, t.inicio, t.fin).length,
      };
    });

    const niveles = Object.values(NIVELES).map((n) => {
      const delNivel = filas.filter((f) => f.nivel === n.clave);
      const conteo = delNivel.reduce((acc, f) => sumar(acc, f.conteo), conteoVacio());
      return { clave: n.clave, nombre: n.nombre, corto: n.corto, paralelos: delNivel, inscritos: delNivel.reduce((s, f) => s + f.inscritos, 0), porcentaje: u.reglas.porcentaje(conteo) };
    }).filter((n) => n.paralelos.length);

    const conteo = filas.reduce((acc, f) => sumar(acc, f.conteo), conteoVacio());
    return {
      hoy,
      trimestre: dtoTrimestre(t),
      trimestres: u.trimestres.map(dtoTrimestre),
      niveles,
      totales: {
        inscritos: filas.reduce((s, f) => s + f.inscritos, 0),
        retirados: filas.reduce((s, f) => s + f.retirados, 0),
        porcentaje: u.reglas.porcentaje(conteo),
        conAlerta: filas.reduce((s, f) => s + f.conAlerta, 0),
        enSeguimiento: todo.seguimientos.filter((s) => s.abierto).length,
        listasPendientes: filas.reduce((s, f) => s + f.listasPendientes, 0),
      },
      reglas: u.reglas.aPlano(),
    };
  }
}

/** Caso de uso: dirección cierra el trimestre. Regla: todas las listas del trimestre tomadas. */
export class CerrarTrimestre {
  constructor(d) { this.d = d; }

  async ejecutar({ numero, actor }) {
    const todo = await cargarTodo(this.d);
    const t = todo.unidad.trimestre(numero);
    const pendientes = todo.paralelos.reduce((n, p) => n + listasPendientes(todo, p, t.inicio, t.fin).length, 0);
    todo.unidad.cerrarTrimestre(numero, { actor, momento: this.d.reloj.ahora(), hoy: todo.hoy, listasPendientes: pendientes });
    await this.d.unidades.guardar(todo.unidad);
    return dtoTrimestre(todo.unidad.trimestre(numero));
  }
}

/** Caso de uso: ficha de un estudiante (asistencia por trimestre, licencias y seguimiento). */
export class FichaEstudiante {
  constructor(d) { this.d = d; }

  async ejecutar({ id }) {
    const e = await obtenerOFallar(this.d.estudiantes, id, 'No existe el estudiante.');
    const todo = await cargarTodo(this.d);
    const { unidad: u, hoy } = todo;
    const h = todo.historiales.get(e.id) ?? [];
    const p = todo.paraleloPorId.get(e.paraleloId);
    return {
      estudiante: dtoEstudiante(e),
      edad: e.edadEn(hoy),
      paralelo: p ? dtoParalelo(p, todo.maestroPorId.get(p.maestroId)) : null,
      hoy,
      reglas: u.reglas.aPlano(),
      alertas: alertasActuales(todo, e),
      trimestres: u.trimestres.filter((t) => t.inicio <= hoy).map((t) => ({ ...dtoTrimestre(t), ...resumenDe(h, u.reglas, t.inicio, t.fin) })),
      gestion: resumenDe(h, u.reglas, u.inicio, u.fin),
      ultimosDias: h.slice(-30),
      ausencias: h.filter((x) => x.estado !== 'presente').slice(-12).reverse(),
      licencias: todo.licencias.filter((l) => l.estudianteId === e.id).map((l) => ({ ...l })).sort((a, b) => b.desde.localeCompare(a.desde)),
      seguimientos: todo.seguimientos.filter((s) => s.estudianteId === e.id).map(dtoSeguimiento).sort((a, b) => b.abiertoEn.localeCompare(a.abiertoEn)),
    };
  }
}

const csv = (filas) => `﻿${filas.map((f) => f.map((v) => {
  const t = String(v ?? '');
  return /[;"\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}).join(';')).join('\r\n')}`;

const pctCsv = (v) => (v === null || v === undefined ? '' : String(v).replace('.', ','));

/** "2.ª sección A" → "2secciona" para el nombre de un archivo. */
const archivo = (t) => normalizar(t).replace(/[^\w]+/g, '');

/** Caso de uso: exporta el centralizador o el registro mensual a CSV (abre en Excel). */
export class ExportarCsv {
  constructor(d) { this.d = d; }

  async ejecutar({ reporte, paraleloId, trimestre = null, mes = null }) {
    let nombreArchivo;
    let filas;
    if (reporte === 'centralizador') {
      const c = await construirCentralizador(this.d, { paraleloId, trimestre });
      nombreArchivo = `centralizador-${archivo(c.paralelo.nombre)}-${c.paralelo.nivel}-T${c.trimestre.numero}-${c.unidad.gestion}.csv`;
      filas = [
        [c.unidad.nombre, `SIE ${c.unidad.codigoSie}`, `Gestión ${c.unidad.gestion}`],
        [`Centralizador de asistencia · ${c.trimestre.nombre}`, c.paralelo.nombreCompleto, c.paralelo.maestro.nombre],
        [],
        ['N.º', 'RUDE', 'Apellidos y nombres', ...c.meses.map((m) => `Asistió ${m.mes}`), 'Presente', 'Atraso', 'Falta', 'Licencia', '% asistencia', 'Observación'],
        ...c.filas.map((f, i) => [i + 1, f.estudiante.rude, f.estudiante.nombre, ...f.porMes.map((m) => m.asistidos),
          f.total.presente, f.total.atraso, f.total.falta, f.total.licencia, pctCsv(f.total.porcentaje), f.observacion ?? '']),
        [],
        ['Código de verificación', c.codigoVerificacion],
      ];
    } else if (reporte === 'registro') {
      const r = await new RegistroMensual(this.d).ejecutar({ paraleloId, mes });
      nombreArchivo = `registro-${archivo(r.paralelo.nombre)}-${r.paralelo.nivel}-${r.mes}.csv`;
      filas = [
        [r.unidad.nombre, r.paralelo.nombreCompleto, r.mes],
        [],
        ['N.º', 'RUDE', 'Apellidos y nombres', ...r.dias.map((x) => x.fecha.slice(8)), 'P', 'A', 'F', 'L', '%'],
        ...r.filas.map((f, i) => [i + 1, f.estudiante.rude, f.estudiante.nombre, ...f.marcas, f.conteo.presente, f.conteo.atraso, f.conteo.falta, f.conteo.licencia, pctCsv(f.porcentaje)]),
      ];
    } else {
      throw new ErrorValidacion(`Reporte desconocido: ${reporte}.`, 'reporte');
    }
    this.d.servicioDescarga.descargar(nombreArchivo, csv(filas), 'text/csv;charset=utf-8');
    return { nombreArchivo, filas: filas.length };
  }
}
