import { Licencia } from '../../domain/entidades/Licencia.js';
import { ListaDiaria } from '../../domain/entidades/ListaDiaria.js';
import { ResultadoSeguimiento, Seguimiento, TipoAccion } from '../../domain/entidades/Seguimiento.js';
import { ErrorReglaNegocio, ErrorValidacion } from '../../domain/errores.js';
import { resumenDe } from '../../domain/servicios/Asistencia.js';
import { fechasEntre } from '../../domain/valores/Fecha.js';
import {
  alertasActuales, cargarTodo, dtoEstudiante, dtoParalelo, dtoSeguimiento, dtoTrimestre, obtenerOFallar, seguimientoAbiertoDe, unidad,
} from '../comun.js';

const conParalelo = (todo, e) => {
  const p = todo.paraleloPorId.get(e.paraleloId);
  return { estudiante: dtoEstudiante(e), paralelo: p ? dtoParalelo(p, todo.maestroPorId.get(p.maestroId)) : null };
};

/**
 * Caso de uso: bandeja de seguimiento de regencia.
 * - Sin atender: estudiantes con alertas y sin un caso abierto.
 * - En seguimiento: casos abiertos (con sus alertas actuales).
 * - Cerrados: casos con resultado.
 */
export class ListarSeguimiento {
  constructor(d) { this.d = d; }

  async ejecutar() {
    const todo = await cargarTodo(this.d);
    const sinAtender = [];
    for (const e of todo.estudiantes) {
      const alertas = alertasActuales(todo, e);
      if (alertas.length && !seguimientoAbiertoDe(todo, e.id)) sinAtender.push({ ...conParalelo(todo, e), alertas });
    }
    sinAtender.sort((a, b) => a.alertas[0].prioridad - b.alertas[0].prioridad || b.alertas[0].valor - a.alertas[0].valor);

    const casos = todo.seguimientos.map((s) => {
      const e = todo.estudiantes.find((x) => x.id === s.estudianteId);
      return e ? { ...dtoSeguimiento(s), ...conParalelo(todo, e), alertas: alertasActuales(todo, e) } : null;
    }).filter(Boolean);
    const enSeguimiento = casos.filter((c) => c.abierto).sort((a, b) => (a.ultimaAccion?.fecha ?? a.abiertoEn).localeCompare(b.ultimaAccion?.fecha ?? b.abiertoEn));
    const cerrados = casos.filter((c) => !c.abierto).sort((a, b) => b.cierre.fecha.localeCompare(a.cierre.fecha));
    return { hoy: todo.hoy, sinAtender, enSeguimiento, cerrados, tiposAccion: TipoAccion, resultados: ResultadoSeguimiento };
  }
}

/** Caso de uso: abrir un caso de seguimiento. Regla: un solo caso abierto por estudiante. */
export class AbrirSeguimiento {
  constructor(d) { this.d = d; }

  async ejecutar({ estudianteId, motivo, actor }) {
    const e = await obtenerOFallar(this.d.estudiantes, estudianteId, 'No existe el estudiante.');
    if (!e.activo) throw new ErrorReglaNegocio('El estudiante ya fue retirado.');
    const abiertos = await this.d.seguimientos.listar({ estudianteId, abierto: true });
    if (abiertos.length) throw new ErrorReglaNegocio('Ese estudiante ya tiene un seguimiento abierto.');
    const s = new Seguimiento({ id: this.d.generadorId.generar(), estudianteId, abiertoEn: this.d.reloj.hoy(), motivo, abiertoPor: actor });
    await this.d.seguimientos.guardar(s);
    return dtoSeguimiento(s);
  }
}

/** Caso de uso: detalle de un caso, con lo que regencia necesita para llamar a la familia. */
export class ObtenerSeguimiento {
  constructor(d) { this.d = d; }

  async ejecutar({ id }) {
    const s = await obtenerOFallar(this.d.seguimientos, id, 'No existe ese seguimiento.');
    const todo = await cargarTodo(this.d);
    const e = todo.estudiantes.find((x) => x.id === s.estudianteId);
    const historial = todo.historiales.get(e.id) ?? [];
    const trimestre = todo.unidad.trimestreVigente(todo.hoy);
    return {
      ...dtoSeguimiento(s),
      ...conParalelo(todo, e),
      hoy: todo.hoy,
      alertas: alertasActuales(todo, e),
      trimestre: dtoTrimestre(trimestre),
      resumenTrimestre: trimestre ? resumenDe(historial, todo.unidad.reglas, trimestre.inicio, trimestre.fin) : null,
      ultimosDias: historial.slice(-20),
      tiposAccion: TipoAccion,
      resultados: ResultadoSeguimiento,
    };
  }
}

export class RegistrarAccion {
  constructor(d) { this.d = d; }

  async ejecutar({ seguimientoId, tipo, fecha, detalle, actor }) {
    const s = await obtenerOFallar(this.d.seguimientos, seguimientoId, 'No existe ese seguimiento.');
    const accion = s.registrarAccion({ tipo, fecha, detalle, actor }, this.d.reloj.hoy());
    await this.d.seguimientos.guardar(s);
    return accion;
  }
}

/**
 * Caso de uso: cerrar un caso. Si el resultado es traslado o abandono,
 * el estudiante se retira del paralelo con esa fecha.
 */
export class CerrarSeguimiento {
  constructor(d) { this.d = d; }

  async ejecutar({ seguimientoId, resultado, fecha, nota = null, actor }) {
    const s = await obtenerOFallar(this.d.seguimientos, seguimientoId, 'No existe ese seguimiento.');
    s.cerrar({ resultado, fecha, nota, actor }, this.d.reloj.hoy());
    let retirado = false;
    if (resultado === 'traslado' || resultado === 'abandono') {
      const e = await obtenerOFallar(this.d.estudiantes, s.estudianteId, 'No existe el estudiante.');
      if (e.activo) {
        e.retirar({ fecha, motivo: ResultadoSeguimiento[resultado] });
        await this.d.estudiantes.guardar(e);
        retirado = true;
      }
    }
    await this.d.seguimientos.guardar(s);
    return { ...dtoSeguimiento(s), retirado };
  }
}

/**
 * Caso de uso: registrar la licencia que pide la familia. Las listas ya tomadas
 * en esas fechas (de trimestres abiertos) pasan a licencia para no contar como falta.
 */
export class RegistrarLicencia {
  constructor(d) { this.d = d; }

  async ejecutar({ estudianteId, desde, hasta, motivo, solicitante, actor }) {
    const e = await obtenerOFallar(this.d.estudiantes, estudianteId, 'Selecciona al estudiante.');
    const u = await unidad(this.d);
    const licencia = new Licencia({
      id: this.d.generadorId.generar(), estudianteId, desde, hasta: hasta || desde, motivo, solicitante, registradaPor: actor, registradaEn: this.d.reloj.ahora(),
    });
    if (!e.vigenteEn(licencia.desde)) throw new ErrorValidacion('El estudiante no está inscrito en esa fecha.', 'desde');
    const cerrado = u.trimestres.find((t) => t.cerradoEn && licencia.desde <= t.fin && t.inicio <= licencia.hasta);
    if (cerrado) throw new ErrorReglaNegocio(`El ${cerrado.numero}.er trimestre está cerrado: no se registran licencias en esas fechas.`);
    const choque = (await this.d.licencias.listar({ estudianteId })).find((l) => licencia.desde <= l.hasta && l.desde <= licencia.hasta);
    if (choque) throw new ErrorValidacion('Ya tiene una licencia en esas fechas.', 'desde');

    let actualizadas = 0;
    for (const fecha of fechasEntre(licencia.desde, licencia.hasta)) {
      const lista = await this.d.listas.obtenerPorId(ListaDiaria.idDe(e.paraleloId, fecha));
      const r = lista?.registroDe(e.id);
      if (!r || r.estado === 'licencia') continue;
      lista.marcar(e.id, 'licencia', `${licencia.motivo} (licencia)`);
      await this.d.listas.guardar(lista);
      actualizadas += 1;
    }
    await this.d.licencias.guardar(licencia);
    return { id: licencia.id, listasActualizadas: actualizadas };
  }
}

/** Caso de uso: licencias vigentes hoy, próximas y recientes. */
export class ListarLicencias {
  constructor(d) { this.d = d; }

  async ejecutar() {
    const todo = await cargarTodo(this.d);
    const filas = todo.licencias.map((l) => {
      const e = todo.estudiantes.find((x) => x.id === l.estudianteId);
      return e ? { ...l, ...conParalelo(todo, e) } : null;
    }).filter(Boolean);
    const hoy = todo.hoy;
    return {
      hoy,
      vigentes: filas.filter((l) => l.desde <= hoy && hoy <= l.hasta).sort((a, b) => a.hasta.localeCompare(b.hasta)),
      proximas: filas.filter((l) => l.desde > hoy).sort((a, b) => a.desde.localeCompare(b.desde)),
      pasadas: filas.filter((l) => l.hasta < hoy).sort((a, b) => b.desde.localeCompare(a.desde)),
      estudiantes: todo.estudiantes.filter((e) => e.activo).map((e) => conParalelo(todo, e)),
    };
  }
}
