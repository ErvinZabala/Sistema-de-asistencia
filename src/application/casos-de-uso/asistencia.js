import { ListaDiaria } from '../../domain/entidades/ListaDiaria.js';
import { ErrorValidacion } from '../../domain/errores.js';
import { alertasDe, faltasSeguidas, resumenDe } from '../../domain/servicios/Asistencia.js';
import { conteoVacio, LETRA } from '../../domain/valores/EstadoAsistencia.js';
import { limitesDelMes, mesDe, mesesEntre, sumarDias } from '../../domain/valores/Fecha.js';
import {
  alertasActuales, cargarTodo, dtoEstudiante, dtoParalelo, dtoTrimestre, listasPendientes, obtenerOFallar, porApellidos, seguimientoAbiertoDe, unidad,
} from '../comun.js';

/** Último día de clases hasta `hoy` (hoy mismo si lo es). */
function ultimoLectivo(u, hoy) {
  if (!u.inicio) return null;
  for (let f = hoy < u.fin ? hoy : u.fin; f >= u.inicio; f = sumarDias(f, -1)) if (u.esDiaLectivo(f)) return f;
  return null;
}

/** Licencias registradas que cubren una fecha: estudianteId → motivo. */
async function licenciasDelDia(d, fecha) {
  const todas = await d.licencias.listar();
  return new Map(todas.filter((l) => l.cubre(fecha)).map((l) => [l.estudianteId, `${l.motivo} (licencia)`]));
}

/**
 * Caso de uso: panorama del día para regencia (todos los paralelos) o para una
 * maestra (los suyos): qué listas se tomaron, quiénes faltaron y si ya tienen seguimiento.
 */
export class PanelDelDia {
  constructor(d) { this.d = d; }

  async ejecutar({ maestroId = null } = {}) {
    const todo = await cargarTodo(this.d);
    const { unidad: u, hoy } = todo;
    const lectivo = u.esDiaLectivo(hoy);
    const paralelos = todo.paralelos.filter((p) => !maestroId || p.maestroId === maestroId);

    const filas = paralelos.map((p) => {
      const inscritos = todo.estudiantes.filter((e) => e.paraleloId === p.id && e.vigenteEn(hoy));
      const lista = todo.listaPorId.get(ListaDiaria.idDe(p.id, hoy));
      return {
        ...dtoParalelo(p, todo.maestroPorId.get(p.maestroId)),
        inscritos: inscritos.length,
        lista: lista?.registrada ? { registrada: true, registradaPor: lista.registradaPor, registradaEn: lista.registradaEn, conteo: lista.conteo() } : { registrada: false },
        conAlerta: inscritos.filter((e) => alertasActuales(todo, e).length).length,
      };
    });

    const ausentes = [];
    for (const p of paralelos) {
      const lista = todo.listaPorId.get(ListaDiaria.idDe(p.id, hoy));
      if (!lista?.registrada) continue;
      for (const r of lista.registros.filter((x) => x.estado === 'falta' || x.estado === 'licencia')) {
        const e = todo.estudiantes.find((x) => x.id === r.estudianteId);
        if (!e) continue;
        const seguimiento = seguimientoAbiertoDe(todo, e.id);
        ausentes.push({
          estudiante: dtoEstudiante(e), paralelo: dtoParalelo(p), estado: r.estado, nota: r.nota,
          alertas: alertasActuales(todo, e), seguimientoId: seguimiento?.id ?? null,
        });
      }
    }
    ausentes.sort((a, b) => (a.estado === b.estado ? 0 : a.estado === 'falta' ? -1 : 1) || b.alertas.length - a.alertas.length);

    const total = conteoVacio();
    filas.filter((f) => f.lista.registrada).forEach((f) => Object.keys(total).forEach((k) => { total[k] += f.lista.conteo[k]; }));
    return {
      hoy,
      lectivo,
      motivoNoLectivo: u.motivoNoLectivo(hoy),
      trimestre: dtoTrimestre(u.trimestreDe(hoy)),
      paralelos: filas,
      ausentes,
      totales: { ...total, listasTomadas: filas.filter((f) => f.lista.registrada).length, paralelos: filas.length, porcentaje: u.reglas.porcentaje(total) },
    };
  }
}

/**
 * Caso de uso: la lista de un paralelo en un día, lista para pasar.
 * Sin fecha, abre la de hoy (o el último día de clases).
 */
export class ObtenerLista {
  constructor(d) { this.d = d; }

  async ejecutar({ paraleloId, fecha = null }) {
    const paralelo = await obtenerOFallar(this.d.paralelos, paraleloId, 'No existe el paralelo seleccionado.');
    const u = await unidad(this.d);
    const hoy = this.d.reloj.hoy();
    const dia = fecha ?? ultimoLectivo(u, hoy);
    if (!dia) throw new ErrorValidacion('No hay días de clases recientes en la gestión.', 'fecha');
    let editable = true;
    let motivoBloqueo = null;
    try {
      u.validarDiaDeRegistro(dia, hoy);
    } catch (error) {
      const t = u.trimestreDe(dia);
      if (!t?.cerradoEn) throw error;
      editable = false;
      motivoBloqueo = error.message;
    }

    const todos = (await this.d.estudiantes.listar({ paraleloId })).sort(porApellidos);
    const vigentes = todos.filter((e) => e.vigenteEn(dia));
    const licencias = await licenciasDelDia(this.d, dia);
    const existente = await this.d.listas.obtenerPorId(ListaDiaria.idDe(paraleloId, dia));
    const lista = existente
      ? (editable ? existente.sincronizar(vigentes.map((e) => e.id), licencias) : existente)
      : ListaDiaria.iniciar({ paraleloId, fecha: dia }, vigentes.map((e) => e.id), licencias);

    const anteriores = (await this.d.listas.listar({ paraleloId })).filter((l) => l.registrada && l.fecha < dia);
    const trimestre = u.trimestreDe(dia);
    const estudiantes = vigentes.map((e) => {
      const r = lista.registroDe(e.id);
      const historial = anteriores.map((l) => ({ fecha: l.fecha, ...l.registroDe(e.id) })).filter((h) => h.estado).sort((a, b) => a.fecha.localeCompare(b.fecha));
      return {
        ...dtoEstudiante(e),
        estado: r?.estado ?? 'presente',
        nota: r?.nota ?? '',
        licencia: licencias.get(e.id) ?? null,
        faltasSeguidas: faltasSeguidas(historial),
        alertas: alertasDe(historial, u.reglas, { hoy: dia, trimestre }),
        porcentajeTrimestre: trimestre ? resumenDe(historial, u.reglas, trimestre.inicio, trimestre.fin).porcentaje : null,
      };
    });

    const registradas = new Set(anteriores.map((l) => l.fecha));
    if (existente?.registrada) registradas.add(dia);
    const recientes = [];
    for (let f = ultimoLectivo(u, hoy); f && recientes.length < 10; f = ultimoLectivo(u, sumarDias(f, -1))) {
      recientes.push({ fecha: f, registrada: registradas.has(f) });
    }
    if (!recientes.some((r) => r.fecha === dia)) recientes.push({ fecha: dia, registrada: registradas.has(dia) });

    return {
      paralelo: dtoParalelo(paralelo, await this.d.maestros.obtenerPorId(paralelo.maestroId)),
      fecha: dia,
      hoy,
      estado: existente?.registrada ? 'registrada' : 'nueva',
      registradaPor: existente?.registradaPor ?? null,
      registradaEn: existente?.registradaEn ?? null,
      editable,
      motivoBloqueo,
      estudiantes,
      diasRecientes: recientes.sort((a, b) => b.fecha.localeCompare(a.fecha)),
    };
  }
}

/**
 * Caso de uso: guardar la lista del día.
 * Reglas: día de clases, no futuro, trimestre abierto, solo estudiantes del paralelo
 * y toda licencia con su motivo.
 */
export class GuardarLista {
  constructor(d) { this.d = d; }

  async ejecutar({ paraleloId, fecha, registros, actor }) {
    if (!Array.isArray(registros) || registros.length === 0) throw new ErrorValidacion('La lista está vacía.', 'registros');
    await obtenerOFallar(this.d.paralelos, paraleloId, 'No existe el paralelo seleccionado.');
    const u = await unidad(this.d);
    u.validarDiaDeRegistro(fecha, this.d.reloj.hoy());
    const ids = (await this.d.estudiantes.listar({ paraleloId })).filter((e) => e.vigenteEn(fecha)).map((e) => e.id);
    const ajenos = registros.filter((r) => !ids.includes(r.estudianteId));
    if (ajenos.length) {
      throw new ErrorValidacion('Hay estudiantes que no pertenecen a este paralelo.', 'registros', { estudiantes: ajenos.map((r) => r.estudianteId) });
    }
    const licencias = await licenciasDelDia(this.d, fecha);
    const lista = (await this.d.listas.obtenerPorId(ListaDiaria.idDe(paraleloId, fecha)))?.sincronizar(ids, licencias)
      ?? ListaDiaria.iniciar({ paraleloId, fecha }, ids, licencias);
    registros.forEach((r) => lista.marcar(r.estudianteId, r.estado, r.nota));
    lista.registrar({ actor, momento: this.d.reloj.ahora() });
    await this.d.listas.guardar(lista);
    return { fecha, conteo: lista.conteo(), registradaEn: lista.registradaEn };
  }
}

/** Mes por defecto: el de hoy, ajustado a la gestión. */
const mesPorDefecto = (u, hoy) => {
  const meses = mesesEntre(u.inicio, u.fin);
  const actual = mesDe(hoy);
  if (actual < meses[0]) return meses[0];
  return actual > meses.at(-1) ? meses.at(-1) : actual;
};

/**
 * Caso de uso: registro mensual de un paralelo (el cuadro de asistencia):
 * filas = estudiantes, columnas = días de clases del mes, celdas = P/A/F/L.
 */
export class RegistroMensual {
  constructor(d) { this.d = d; }

  async ejecutar({ paraleloId, mes = null }) {
    const todo = await cargarTodo(this.d);
    const { unidad: u, hoy } = todo;
    const paralelo = todo.paraleloPorId.get(paraleloId);
    if (!paralelo) await obtenerOFallar(this.d.paralelos, null, 'No existe el paralelo seleccionado.');
    const meses = mesesEntre(u.inicio, u.fin).filter((m) => u.diasLectivos(limitesDelMes(m).desde, limitesDelMes(m).hasta).length);
    const elegido = mes ?? mesPorDefecto(u, hoy);
    if (!meses.includes(elegido)) throw new ErrorValidacion('Ese mes no tiene días de clases en la gestión.', 'mes');
    const { desde, hasta } = limitesDelMes(elegido);
    const dias = u.diasLectivos(desde, hasta).map((fecha) => {
      const lista = todo.listaPorId.get(ListaDiaria.idDe(paraleloId, fecha));
      return { fecha, futura: fecha > hoy, registrada: Boolean(lista?.registrada), lista };
    });

    const filas = todo.estudiantes
      .filter((e) => e.paraleloId === paraleloId && e.ingreso <= hasta && (e.activo || e.retiro.fecha > desde))
      .map((e) => {
        const conteo = conteoVacio();
        const marcas = dias.map((dia) => {
          if (!e.vigenteEn(dia.fecha)) return '—';
          const r = dia.registrada ? dia.lista.registroDe(e.id) : null;
          if (!r) return '';
          conteo[r.estado] += 1;
          return LETRA[r.estado];
        });
        return { estudiante: dtoEstudiante(e), marcas, conteo, porcentaje: u.reglas.porcentaje(conteo), alertas: alertasActuales(todo, e) };
      });

    const total = conteoVacio();
    filas.forEach((f) => Object.keys(total).forEach((k) => { total[k] += f.conteo[k]; }));
    return {
      paralelo: dtoParalelo(paralelo, todo.maestroPorId.get(paralelo.maestroId)),
      unidad: { nombre: u.nombre, codigoSie: u.codigoSie, gestion: u.gestion },
      mes: elegido,
      meses,
      hoy,
      dias: dias.map(({ lista: _l, ...x }) => x),
      noLectivos: u.noLectivos.filter((n) => n.desde <= hasta && n.hasta >= desde),
      filas,
      resumen: {
        diasDeClases: dias.filter((x) => !x.futura).length,
        listasPendientes: listasPendientes(todo, paralelo, desde, hasta).length,
        inscritos: filas.filter((f) => f.estudiante.activo).length,
        porcentaje: u.reglas.porcentaje(total),
        conAlerta: filas.filter((f) => f.alertas.length).length,
        ...total,
      },
    };
  }
}
