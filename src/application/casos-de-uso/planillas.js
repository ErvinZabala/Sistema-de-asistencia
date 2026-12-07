import { Planilla, EstadoPlanilla } from '../../domain/entidades/Planilla.js';
import { SesionAsistencia } from '../../domain/entidades/SesionAsistencia.js';
import { clasesProgramadas, recortarAlPeriodo } from '../../domain/servicios/CalendarioClases.js';
import { codigoVerificacion } from '../../domain/servicios/CodigoVerificacion.js';
import { estadisticasDeEstudiante } from '../../domain/servicios/EstadisticasAsistencia.js';
import { Situacion } from '../../domain/valores/PoliticaAsistencia.js';
import { limitesDelMes, mesDe, mesesEntre } from '../../domain/valores/Fecha.js';
import { ErrorValidacion } from '../../domain/errores.js';
import { cargarCurso, dtoCurso, dtoEstudiante, excepcionesAprobadas, porApellidos, universidad } from '../comun.js';

const LETRA = { presente: 'P', tardanza: 'T', ausente: 'A', licencia: 'L' };

/** Mes por defecto: el actual, ajustado al periodo. */
function mesPorDefecto(periodo, hoy) {
  const meses = mesesEntre(periodo.inicio, periodo.fin);
  const actual = mesDe(hoy);
  if (actual < meses[0]) return meses[0];
  if (actual > meses.at(-1)) return meses.at(-1);
  return actual;
}

/**
 * Consulta central del producto: la planilla mensual oficial de un curso.
 * Columnas = clases programadas del mes según el horario; filas = inscritos;
 * celdas = P/T/A/L. Incluye el % del mes, el % acumulado del periodo y la
 * situación frente al examen final.
 */
export async function construirPlanilla(d, cursoId, mes = null) {
  const ctx = await cargarCurso(d, cursoId);
  const { curso, uni, periodo, materia } = ctx;
  const hoy = d.reloj.hoy();
  const meses = mesesEntre(periodo.inicio, periodo.fin);
  const mesElegido = mes ?? mesPorDefecto(periodo, hoy);
  if (!meses.includes(mesElegido)) throw new ErrorValidacion('El mes está fuera del periodo académico.', 'mes');
  const { desde, hasta } = recortarAlPeriodo(periodo, limitesDelMes(mesElegido).desde, limitesDelMes(mesElegido).hasta);

  const sesiones = await d.sesiones.listar({ cursoId });
  const porId = new Map(sesiones.map((s) => [s.id, s]));
  const columnas = clasesProgramadas(curso, desde, hasta).map((c) => {
    const sesion = porId.get(SesionAsistencia.idDe(cursoId, c.fecha, c.inicio));
    return { ...c, futura: c.fecha > hoy, registrada: Boolean(sesion?.registrada), sesion };
  });

  const inscripciones = (await d.inscripciones.listar({ cursoId }))
    .filter((i) => i.fecha <= hasta && (i.retiradaEn === null || i.retiradaEn > desde));
  const aprobadas = await excepcionesAprobadas(d, cursoId);
  const filas = [];
  for (const insc of inscripciones) {
    const e = await d.estudiantes.obtenerPorId(insc.estudianteId);
    if (!e) continue;
    const conteoMes = { presente: 0, tardanza: 0, ausente: 0, licencia: 0 };
    const marcas = columnas.map((c) => {
      if (!insc.vigenteEn(c.fecha)) return '—';
      const r = c.registrada ? c.sesion.registroDe(e.id) : null;
      if (!r) return '';
      conteoMes[r.estado] += 1;
      return LETRA[r.estado];
    });
    const acumulado = estadisticasDeEstudiante(e.id, sesiones, uni.politica, { excepcionAprobada: aprobadas.has(e.id) });
    filas.push({
      estudiante: dtoEstudiante(e),
      nombre: e.nombreCompleto,
      retirado: !insc.activa,
      marcas,
      conteoMes,
      porcentajeMes: uni.politica.calcular(conteoMes).porcentaje,
      porcentajeAcumulado: acumulado.porcentaje,
      porcentajePractica: acumulado.porcentajePractica,
      situacion: insc.activa ? acumulado.situacion : 'retirado',
    });
  }
  filas.sort(porApellidos);

  const planilla = await d.planillas.obtenerPorId(Planilla.idDe(cursoId, mesElegido)) ?? new Planilla({ cursoId, mes: mesElegido });
  const registradas = columnas.filter((c) => c.registrada);
  const conteoGrupo = filas.reduce((acc, f) => {
    Object.keys(acc).forEach((k) => { acc[k] += f.conteoMes[k]; });
    return acc;
  }, { presente: 0, tardanza: 0, ausente: 0, licencia: 0 });

  const contenidoOficial = { cursoId, mes: mesElegido, estado: planilla.estado, filas: filas.map((f) => [f.estudiante.codigo, f.marcas.join('')]) };
  return {
    curso: dtoCurso(ctx),
    universidad: { nombre: uni.nombre, sigla: uni.sigla, coordinacion: uni.coordinacion },
    politica: uni.politica.aPlano(),
    mes: mesElegido,
    meses,
    hoy,
    columnas: columnas.map(({ sesion: _s, ...c }) => c),
    filas,
    resumen: {
      clasesProgramadas: columnas.filter((c) => !c.futura).length,
      clasesRegistradas: registradas.length,
      clasesSinRegistrar: columnas.filter((c) => !c.futura && !c.registrada).length,
      inscritos: filas.filter((f) => !f.retirado).length,
      porcentajeGrupo: uni.politica.calcular(conteoGrupo).porcentaje,
      inhabilitados: filas.filter((f) => f.situacion === Situacion.INHABILITADO).length,
      requierenExcepcion: filas.filter((f) => f.situacion === Situacion.REQUIERE_EXCEPCION).length,
    },
    planilla: {
      estado: planilla.estado,
      bloqueada: planilla.bloqueada,
      eventos: planilla.eventos,
      puedeEnviar: planilla.estado === EstadoPlanilla.BORRADOR || planilla.estado === EstadoPlanilla.OBSERVADA,
      puedeValidar: planilla.estado === EstadoPlanilla.ENVIADA,
      puedeReabrir: planilla.estado === EstadoPlanilla.VALIDADA,
    },
    codigoVerificacion: codigoVerificacion(`PA-${mesElegido.slice(2).replace('-', '')}-${materia.sigla.replace('-', '')}${curso.grupo}`, contenidoOficial),
  };
}

export class ObtenerPlanilla {
  constructor(d) { this.d = d; }

  /** Sin mes: el actual; si aún no tiene clases registradas, el anterior (el que suele revisarse). */
  async ejecutar({ cursoId, mes = null }) {
    const planilla = await construirPlanilla(this.d, cursoId, mes);
    if (mes || planilla.resumen.clasesRegistradas > 0) return planilla;
    const anterior = planilla.meses[planilla.meses.indexOf(planilla.mes) - 1];
    return anterior ? construirPlanilla(this.d, cursoId, anterior) : planilla;
  }
}

async function cargarOCrearPlanilla(d, cursoId, mes) {
  return await d.planillas.obtenerPorId(Planilla.idDe(cursoId, mes)) ?? new Planilla({ cursoId, mes });
}

/** Caso de uso: el docente envía la planilla mensual a coordinación. */
export class EnviarPlanilla {
  constructor(d) { this.d = d; }

  async ejecutar({ cursoId, mes, actor }) {
    const datos = await construirPlanilla(this.d, cursoId, mes);
    const planilla = await cargarOCrearPlanilla(this.d, cursoId, datos.mes);
    planilla.enviar({ actor, momento: this.d.reloj.ahora(), clasesSinRegistrar: datos.resumen.clasesSinRegistrar });
    await this.d.planillas.guardar(planilla);
    return { estado: planilla.estado };
  }
}

/** Casos de uso de coordinación sobre una planilla enviada o validada. */
export class ResolverPlanilla {
  constructor(d) { this.d = d; }

  async ejecutar({ cursoId, mes, accion, actor, motivo = null }) {
    await cargarCurso(this.d, cursoId);
    const planilla = await cargarOCrearPlanilla(this.d, cursoId, mes);
    const momento = this.d.reloj.ahora();
    if (accion === 'validar') planilla.validar({ actor, momento });
    else if (accion === 'observar') planilla.observar({ actor, momento, motivo });
    else if (accion === 'reabrir') planilla.reabrir({ actor, momento, motivo });
    else throw new ErrorValidacion(`Acción desconocida: ${accion}.`, 'accion');
    await this.d.planillas.guardar(planilla);
    return { estado: planilla.estado };
  }
}

/** Caso de uso: bandeja de planillas de un mes para coordinación. */
export class ListarPlanillas {
  constructor(d) { this.d = d; }

  async ejecutar({ mes = null, estado = null } = {}) {
    const uni = await universidad(this.d);
    const hoy = this.d.reloj.hoy();
    const periodo = uni.periodoVigente(hoy);
    if (!periodo) return { mes: null, meses: [], filas: [], conteo: {} };
    const cursos = await this.d.cursos.listar({ periodoId: periodo.id });
    // Por defecto: el mes más reciente con planillas por validar (lo urgente para coordinación).
    const idsCursos = new Set(cursos.map((c) => c.id));
    const conPendientes = (await this.d.planillas.listar({ estado: EstadoPlanilla.ENVIADA }))
      .filter((p) => idsCursos.has(p.cursoId)).map((p) => p.mes).sort();
    const mesElegido = mes ?? conPendientes.at(-1) ?? mesPorDefecto(periodo, hoy);
    const { desde, hasta } = recortarAlPeriodo(periodo, limitesDelMes(mesElegido).desde, limitesDelMes(mesElegido).hasta);

    const filas = [];
    for (const curso of cursos) {
      const ctx = await cargarCurso(this.d, curso.id);
      const planilla = await this.d.planillas.obtenerPorId(Planilla.idDe(curso.id, mesElegido));
      const sesiones = await this.d.sesiones.listar({ cursoId: curso.id });
      const registradas = new Set(sesiones.filter((s) => s.registrada).map((s) => `${s.fecha}:${s.inicio}`));
      const programadas = clasesProgramadas(curso, desde, hasta < hoy ? hasta : hoy);
      const enviada = planilla?.eventos.filter((e) => e.tipo === 'enviada').at(-1) ?? null;
      filas.push({
        curso: dtoCurso(ctx),
        estado: planilla?.estado ?? EstadoPlanilla.BORRADOR,
        clasesProgramadas: programadas.length,
        clasesRegistradas: programadas.filter((c) => registradas.has(`${c.fecha}:${c.inicio}`)).length,
        enviadaEn: enviada?.momento ?? null,
        ultimoEvento: planilla?.ultimoEvento ?? null,
      });
    }
    const conteo = Object.fromEntries(Object.values(EstadoPlanilla).map((e) => [e, filas.filter((f) => f.estado === e).length]));
    const prioridad = { enviada: 0, observada: 1, borrador: 2, validada: 3 };
    return {
      mes: mesElegido,
      meses: mesesEntre(periodo.inicio, periodo.fin),
      periodo: { ...periodo },
      conteo,
      filas: filas
        .filter((f) => !estado || f.estado === estado)
        .sort((a, b) => prioridad[a.estado] - prioridad[b.estado] || a.curso.sigla.localeCompare(b.curso.sigla)),
    };
  }
}
