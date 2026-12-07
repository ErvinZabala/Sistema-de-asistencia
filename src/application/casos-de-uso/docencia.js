import { SesionAsistencia } from '../../domain/entidades/SesionAsistencia.js';
import { Planilla, EstadoPlanilla } from '../../domain/entidades/Planilla.js';
import { ErrorReglaNegocio, ErrorValidacion } from '../../domain/errores.js';
import { clasesProgramadas } from '../../domain/servicios/CalendarioClases.js';
import { estadisticasDeCurso, estadisticasDeEstudiante } from '../../domain/servicios/EstadisticasAsistencia.js';
import { diaDeSemana } from '../../domain/valores/BloqueHorario.js';
import { mesDe, validarFechaDeSesion } from '../../domain/valores/Fecha.js';
import { cargarCurso, dtoCurso, dtoEstudiante, excepcionesAprobadas, inscripcionesDe, porApellidos, universidad } from '../comun.js';

const finHasta = (periodo, hoy) => (hoy < periodo.fin ? hoy : periodo.fin);

/** Caso de uso: clases de hoy según el horario (de un docente o de toda la universidad). */
export class ListarClasesDeHoy {
  constructor(d) { this.d = d; }

  async ejecutar({ docenteId = null } = {}) {
    const uni = await universidad(this.d);
    const hoy = this.d.reloj.hoy();
    const periodo = uni.periodoVigente(hoy);
    const enPeriodo = periodo && periodo.inicio <= hoy && hoy <= periodo.fin;
    const criterio = { periodoId: periodo?.id, ...(docenteId ? { docenteId } : {}) };
    const cursos = periodo ? await this.d.cursos.listar(criterio) : [];

    const clases = [];
    for (const curso of cursos) {
      const programadas = enPeriodo ? clasesProgramadas(curso, hoy, hoy) : [];
      if (!programadas.length) continue;
      const ctx = await cargarCurso(this.d, curso.id);
      const inscritos = (await inscripcionesDe(this.d, curso.id, hoy)).length;
      for (const c of programadas) {
        const sesion = await this.d.sesiones.obtenerPorId(SesionAsistencia.idDe(curso.id, hoy, c.inicio));
        clases.push({ ...c, curso: dtoCurso(ctx), inscritos, registrada: Boolean(sesion?.registrada) });
      }
    }

    const planillas = docenteId ? await this.#planillasDelDocente(cursos) : [];
    return {
      hoy,
      periodo: periodo ? { ...periodo } : null,
      clases: clases.sort((a, b) => a.inicio.localeCompare(b.inicio)),
      planillasObservadas: planillas.filter((p) => p.estado === EstadoPlanilla.OBSERVADA),
    };
  }

  async #planillasDelDocente(cursos) {
    const resultado = [];
    for (const curso of cursos) {
      for (const p of await this.d.planillas.listar({ cursoId: curso.id })) {
        const ctx = await cargarCurso(this.d, curso.id);
        resultado.push({ cursoId: curso.id, mes: p.mes, estado: p.estado, curso: dtoCurso(ctx), ultimoEvento: p.ultimoEvento });
      }
    }
    return resultado;
  }
}

/** Caso de uso: cursos del periodo (de un docente o todos) con su situación de asistencia. */
export class ListarCursos {
  constructor(d) { this.d = d; }

  async ejecutar({ docenteId = null, periodoId = null } = {}) {
    const uni = await universidad(this.d);
    const hoy = this.d.reloj.hoy();
    const periodo = periodoId ? uni.periodo(periodoId) : uni.periodoVigente(hoy);
    if (!periodo) return { periodo: null, cursos: [] };
    const cursos = await this.d.cursos.listar({ periodoId: periodo.id, ...(docenteId ? { docenteId } : {}) });
    const mesActual = mesDe(finHasta(periodo, hoy));

    const filas = [];
    for (const curso of cursos) {
      const ctx = await cargarCurso(this.d, curso.id);
      const ids = (await inscripcionesDe(this.d, curso.id)).map((i) => i.estudianteId);
      const sesiones = await this.d.sesiones.listar({ cursoId: curso.id });
      const stats = estadisticasDeCurso(ids, sesiones, uni.politica, await excepcionesAprobadas(this.d, curso.id));
      const registradas = new Set(sesiones.filter((s) => s.registrada).map((s) => `${s.fecha}:${s.inicio}`));
      const pendientes = clasesProgramadas(curso, periodo.inicio, finHasta(periodo, hoy))
        .filter((c) => !registradas.has(`${c.fecha}:${c.inicio}`)).length;
      const planilla = await this.d.planillas.obtenerPorId(Planilla.idDe(curso.id, mesActual));
      filas.push({
        ...dtoCurso(ctx),
        inscritos: ids.length,
        clasesRegistradas: stats.clasesRegistradas,
        clasesSinRegistrar: pendientes,
        porcentajePromedio: stats.porcentajePromedio,
        inhabilitados: stats.inhabilitados,
        requierenExcepcion: stats.requierenExcepcion,
        planillaMes: { mes: mesActual, estado: planilla?.estado ?? EstadoPlanilla.BORRADOR },
      });
    }
    return { periodo: { ...periodo }, mesActual, cursos: filas.sort((a, b) => a.sigla.localeCompare(b.sigla) || a.grupo.localeCompare(b.grupo)) };
  }
}

/** Ubica el bloque del horario que corresponde a una fecha (y hora de inicio, si hay dos). */
function bloqueDe(curso, fecha, inicio) {
  const delDia = curso.horario.filter((b) => b.dia === diaDeSemana(fecha));
  const bloque = inicio ? delDia.find((b) => b.inicio === inicio) : delDia[0];
  if (!bloque) throw new ErrorValidacion('Según el horario del curso no hay clase en esa fecha y hora.', 'fecha');
  return bloque;
}

/**
 * Caso de uso: hoja para registrar la asistencia de una clase.
 * Sin fecha, abre la última clase programada hasta hoy.
 */
export class ObtenerHojaAsistencia {
  constructor(d) { this.d = d; }

  async ejecutar({ cursoId, fecha = null, inicio = null }) {
    const ctx = await cargarCurso(this.d, cursoId);
    const { curso, uni, periodo } = ctx;
    const hoy = this.d.reloj.hoy();
    const programadas = clasesProgramadas(curso, periodo.inicio, finHasta(periodo, hoy));
    if (!fecha) {
      const ultima = programadas.at(-1);
      if (!ultima) throw new ErrorValidacion('El curso todavía no tiene clases programadas hasta hoy.', 'fecha');
      ({ fecha, inicio } = ultima);
    }
    validarFechaDeSesion(fecha, hoy);
    uni.validarFechaEnPeriodo(periodo.id, fecha);
    const bloque = bloqueDe(curso, fecha, inicio);

    const ids = (await inscripcionesDe(this.d, cursoId, fecha)).map((i) => i.estudianteId);
    const planilla = await this.d.planillas.obtenerPorId(Planilla.idDe(cursoId, mesDe(fecha)));
    const bloqueada = Boolean(planilla?.bloqueada);
    const existente = await this.d.sesiones.obtenerPorId(SesionAsistencia.idDe(cursoId, fecha, bloque.inicio));
    let sesion = existente;
    if (!sesion) sesion = SesionAsistencia.iniciar({ cursoId, fecha, inicio: bloque.inicio, tipo: bloque.tipo }, ids);
    else if (!bloqueada) sesion.sincronizar(ids);

    const otras = (await this.d.sesiones.listar({ cursoId })).filter((s) => s.id !== sesion.id);
    const aprobadas = await excepcionesAprobadas(this.d, cursoId);
    const estudiantes = [];
    for (const r of sesion.registros) {
      const e = await this.d.estudiantes.obtenerPorId(r.estudianteId);
      if (!e) continue;
      const historial = estadisticasDeEstudiante(e.id, otras, uni.politica, { excepcionAprobada: aprobadas.has(e.id) });
      estudiantes.push({ ...dtoEstudiante(e), estado: r.estado, justificacion: r.justificacion, historial });
    }

    const registradas = new Set(otras.filter((s) => s.registrada).map((s) => `${s.fecha}:${s.inicio}`));
    if (existente?.registrada) registradas.add(`${fecha}:${bloque.inicio}`);
    return {
      curso: dtoCurso(ctx),
      fecha,
      inicio: bloque.inicio,
      fin: bloque.fin,
      tipo: bloque.tipo,
      hoy,
      estado: existente?.registrada ? 'registrada' : 'nueva',
      registradaEn: existente?.registradaEn ?? null,
      editable: !bloqueada,
      planilla: { mes: mesDe(fecha), estado: planilla?.estado ?? EstadoPlanilla.BORRADOR },
      politica: uni.politica.aPlano(),
      estudiantes: estudiantes.sort(porApellidos),
      clasesRecientes: programadas.slice(-12).reverse().map((c) => ({ ...c, registrada: registradas.has(`${c.fecha}:${c.inicio}`) })),
    };
  }
}

/**
 * Caso de uso: registrar la asistencia de una clase.
 * Reglas: la clase debe existir en el horario, no puede ser futura ni estar
 * fuera del periodo, y la planilla del mes no puede estar enviada ni validada.
 */
export class GuardarAsistencia {
  constructor(d) { this.d = d; }

  async ejecutar({ cursoId, fecha, inicio, registros }) {
    if (!Array.isArray(registros) || registros.length === 0) {
      throw new ErrorValidacion('Debe enviar al menos un registro de asistencia.', 'registros');
    }
    const { curso, uni, periodo } = await cargarCurso(this.d, cursoId);
    validarFechaDeSesion(fecha, this.d.reloj.hoy());
    uni.validarFechaEnPeriodo(periodo.id, fecha);
    const bloque = bloqueDe(curso, fecha, inicio);

    const planilla = await this.d.planillas.obtenerPorId(Planilla.idDe(cursoId, mesDe(fecha)));
    if (planilla?.bloqueada) {
      throw new ErrorReglaNegocio(`La planilla de ${mesDe(fecha)} está ${planilla.estado}: no se puede modificar la asistencia.`);
    }

    const ids = (await inscripcionesDe(this.d, cursoId, fecha)).map((i) => i.estudianteId);
    const ajenos = registros.filter((r) => !ids.includes(r.estudianteId));
    if (ajenos.length) {
      throw new ErrorValidacion('Hay registros de estudiantes que no están inscritos en el curso.', 'registros', { estudiantes: ajenos.map((r) => r.estudianteId) });
    }
    const sesion = (await this.d.sesiones.obtenerPorId(SesionAsistencia.idDe(cursoId, fecha, bloque.inicio)))?.sincronizar(ids)
      ?? SesionAsistencia.iniciar({ cursoId, fecha, inicio: bloque.inicio, tipo: bloque.tipo }, ids);
    registros.forEach((r) => sesion.marcar(r.estudianteId, r.estado, r.justificacion));
    sesion.registrar(this.d.reloj.ahora());
    await this.d.sesiones.guardar(sesion);
    return { cursoId, fecha, inicio: bloque.inicio, registradaEn: sesion.registradaEn, conteo: sesion.conteo() };
  }
}
