import { Curso } from '../../domain/entidades/Curso.js';
import { Docente } from '../../domain/entidades/Docente.js';
import { Estudiante } from '../../domain/entidades/Estudiante.js';
import { Inscripcion } from '../../domain/entidades/Inscripcion.js';
import { EstadoExcepcion } from '../../domain/entidades/SolicitudExcepcion.js';
import { BloqueHorario, DIAS } from '../../domain/valores/BloqueHorario.js';
import { choquesDeEstudiante, detectarChoques } from '../../domain/servicios/DetectorChoques.js';
import { normalizar } from '../../domain/valores/Texto.js';
import { ErrorReglaNegocio, ErrorValidacion } from '../../domain/errores.js';
import { cargarCurso, dtoCurso, dtoDocente, dtoEstudiante, inscripcionesDe, obtenerOFallar, porApellidos, universidad } from '../comun.js';

// ---------------------------------------------------------------- universidad
export class ObtenerUniversidad {
  constructor(d) { this.d = d; }

  async ejecutar() {
    const uni = await universidad(this.d);
    const hoy = this.d.reloj.hoy();
    const vigente = uni.periodoVigente(hoy);
    return {
      id: uni.id,
      nombre: uni.nombre,
      sigla: uni.sigla,
      coordinacion: uni.coordinacion,
      politica: uni.politica.aPlano(),
      hoy,
      periodoVigente: vigente ? { ...vigente } : null,
      periodos: uni.periodos.map((p) => ({ ...p })),
      carreras: uni.carreras.map((c) => ({ ...c })),
      excepcionesPendientes: (await this.d.excepciones.listar({ estado: EstadoExcepcion.PENDIENTE })).length,
      planillasPorValidar: (await this.d.planillas.listar({ estado: 'enviada' })).length,
    };
  }
}

/** Caso de uso: cambiar el reglamento de asistencia y quién firma por coordinación. */
export class ActualizarReglamento {
  constructor(d) { this.d = d; }

  async ejecutar({ coordinacion = undefined, ...politica }) {
    const uni = await universidad(this.d);
    uni.actualizarPolitica(politica);
    if (coordinacion !== undefined) uni.cambiarCoordinacion(coordinacion);
    await this.d.instituciones.guardar(uni);
    return { politica: uni.politica.aPlano(), coordinacion: uni.coordinacion };
  }
}

// ------------------------------------------------------------------- padrón
export class ListarEstudiantes {
  constructor(d) { this.d = d; }

  async ejecutar({ busqueda = '', carreraId = null } = {}) {
    const uni = await universidad(this.d);
    const texto = normalizar(busqueda);
    const todos = await this.d.estudiantes.listar(carreraId ? { carreraId } : {});
    const filas = [];
    for (const e of todos) {
      if (texto && !normalizar(`${e.codigo} ${e.apellidos} ${e.nombres}`).includes(texto)) continue;
      const activas = (await this.d.inscripciones.listar({ estudianteId: e.id })).filter((i) => i.activa).length;
      let carrera = null;
      try { carrera = e.carreraId ? uni.carrera(e.carreraId).nombre : null; } catch { carrera = null; }
      filas.push({ ...dtoEstudiante(e), carrera, inscripcionesActivas: activas });
    }
    return filas.sort(porApellidos);
  }
}

export class RegistrarEstudiante {
  constructor(d) { this.d = d; }

  async ejecutar({ codigo, apellidos, nombres, carreraId = null, correo = null }) {
    const uni = await universidad(this.d);
    if (carreraId) uni.carrera(carreraId);
    const estudiante = new Estudiante({ id: this.d.generadorId.generar(), codigo, apellidos, nombres, carreraId, correo });
    if ((await this.d.estudiantes.listar({ codigo: estudiante.codigo })).length) {
      throw new ErrorValidacion(`El código ${estudiante.codigo} ya pertenece a otro estudiante.`, 'codigo');
    }
    await this.d.estudiantes.guardar(estudiante);
    return dtoEstudiante(estudiante);
  }
}

// ----------------------------------------------------------------- docentes
export class ListarDocentes {
  constructor(d) { this.d = d; }

  async ejecutar() {
    const uni = await universidad(this.d);
    const periodo = uni.periodoVigente(this.d.reloj.hoy());
    const filas = [];
    for (const doc of await this.d.docentes.listar()) {
      const cursos = periodo ? await this.d.cursos.listar({ docenteId: doc.id, periodoId: periodo.id }) : [];
      const siglas = cursos.map((c) => `${uni.materia(c.materiaId).sigla} ${c.grupo}`);
      filas.push({ ...dtoDocente(doc), cursos: siglas });
    }
    return filas.sort((a, b) => a.apellidos.localeCompare(b.apellidos, 'es'));
  }
}

export class RegistrarDocente {
  constructor(d) { this.d = d; }

  async ejecutar(datos) {
    const docente = new Docente({ ...datos, id: this.d.generadorId.generar() });
    const existentes = await this.d.docentes.listar();
    if (existentes.some((x) => normalizar(`${x.nombres} ${x.apellidos}`) === normalizar(`${docente.nombres} ${docente.apellidos}`))) {
      throw new ErrorValidacion(`Ya existe ${docente.nombres} ${docente.apellidos} en el plantel.`, 'apellidos');
    }
    await this.d.docentes.guardar(docente);
    return dtoDocente(docente);
  }
}

// ------------------------------------------------------------------- cursos
export class ObtenerCurso {
  constructor(d) { this.d = d; }

  async ejecutar({ cursoId }) {
    const ctx = await cargarCurso(this.d, cursoId);
    const inscritos = [];
    for (const i of await this.d.inscripciones.listar({ cursoId })) {
      const e = await this.d.estudiantes.obtenerPorId(i.estudianteId);
      if (e) inscritos.push({ inscripcionId: i.id, fecha: i.fecha, activa: i.activa, retiradaEn: i.retiradaEn, ...dtoEstudiante(e) });
    }
    return {
      ...dtoCurso(ctx),
      inscritos: inscritos.sort(porApellidos),
      activos: inscritos.filter((i) => i.activa).length,
      aulas: ctx.uni.aulas.map((a) => ({ ...a })),
    };
  }
}

export class CrearCurso {
  constructor(d) { this.d = d; }

  async ejecutar({ materiaId, periodoId, grupo, docenteId, aulaId = null, cupo = null }) {
    const uni = await universidad(this.d);
    if (!materiaId) throw new ErrorValidacion('Selecciona la materia.', 'materiaId');
    const materia = uni.materia(materiaId);
    if (!periodoId) throw new ErrorValidacion('Selecciona el periodo académico.', 'periodoId');
    uni.periodo(periodoId);
    if (!docenteId) throw new ErrorValidacion('Selecciona el docente.', 'docenteId');
    await obtenerOFallar(this.d.docentes, docenteId, 'No existe el docente seleccionado.');
    const aula = aulaId ? uni.aula(aulaId) : null;
    const cupoFinal = cupo === null || cupo === '' ? (aula?.capacidad ?? 40) : Number(cupo);
    if (aula && cupoFinal > aula.capacidad) {
      throw new ErrorValidacion(`El cupo (${cupoFinal}) supera la capacidad de ${aula.nombre} (${aula.capacidad}).`, 'cupo');
    }
    const curso = new Curso({
      id: this.d.generadorId.generar(), institucionId: uni.id, materiaId, periodoId, grupo, docenteId, aulaId: aula?.id ?? null, cupo: cupoFinal,
    });
    const repetido = (await this.d.cursos.listar({ materiaId, periodoId })).some((c) => c.grupo === curso.grupo);
    if (repetido) throw new ErrorValidacion(`Ya existe ${materia.sigla} grupo ${curso.grupo} en ese periodo.`, 'grupo');
    await this.d.cursos.guardar(curso);
    return dtoCurso(await cargarCurso(this.d, curso.id));
  }
}

/** Caso de uso: agregar un bloque al horario sin choques de aula, docente ni estudiantes. */
export class AgregarBloqueHorario {
  constructor(d) { this.d = d; }

  async ejecutar({ cursoId, dia, inicio, fin, aulaId = null, tipo = 'teoria' }) {
    const { curso, uni } = await cargarCurso(this.d, cursoId);
    const aulaFinal = aulaId || curso.aulaId || null;
    const aula = aulaFinal ? uni.aula(aulaFinal) : null;
    const activos = await inscripcionesDe(this.d, cursoId);
    if (aula && activos.length > aula.capacidad) {
      throw new ErrorReglaNegocio(`${aula.nombre} tiene capacidad para ${aula.capacidad} y el curso tiene ${activos.length} inscritos.`);
    }
    const bloque = new BloqueHorario({ dia, inicio, fin, aulaId: aulaFinal, tipo });
    const delPeriodo = await this.d.cursos.listar({ periodoId: curso.periodoId });
    const choques = detectarChoques(bloque, { cursoId, docenteId: curso.docenteId }, delPeriodo);
    if (choques.length) {
      const c = choques[0];
      const otro = delPeriodo.find((x) => x.id === c.cursoId);
      const nombre = `${uni.materia(otro.materiaId).sigla} ${otro.grupo}`;
      const franja = `${DIAS[c.bloque.dia]} ${c.bloque.inicio}–${c.bloque.fin}`;
      throw new ErrorReglaNegocio(c.tipo === 'aula'
        ? `${aula?.nombre ?? 'El aula'} ya está ocupada el ${franja} por ${nombre}.`
        : `El docente ya dicta ${nombre} el ${franja}.`, { choques });
    }
    // Estudiantes ya inscritos que quedarían con un cruce de horario.
    const prueba = new Curso({ ...cursoPlano(curso), horario: [...curso.horario, bloque] });
    let afectados = 0;
    for (const insc of activos) {
      const suyos = await cursosActivosDe(this.d, insc.estudianteId, curso.periodoId);
      if (choquesDeEstudiante(prueba, suyos).length) afectados += 1;
    }
    if (afectados) throw new ErrorReglaNegocio(`${afectados} estudiante(s) inscrito(s) tendrían un cruce de horario con otra materia.`);
    curso.agregarBloque(bloque);
    await this.d.cursos.guardar(curso);
    return dtoCurso(await cargarCurso(this.d, cursoId)).horario;
  }
}

export class QuitarBloqueHorario {
  constructor(d) { this.d = d; }

  async ejecutar({ cursoId, dia, inicio }) {
    const { curso } = await cargarCurso(this.d, cursoId);
    curso.quitarBloque({ dia, inicio });
    await this.d.cursos.guardar(curso);
    return dtoCurso(await cargarCurso(this.d, cursoId)).horario;
  }
}

const cursoPlano = (c) => ({
  id: c.id, institucionId: c.institucionId, materiaId: c.materiaId, periodoId: c.periodoId,
  grupo: c.grupo, docenteId: c.docenteId, aulaId: c.aulaId, cupo: c.cupo,
});

async function cursosActivosDe(d, estudianteId, periodoId) {
  const cursos = [];
  for (const i of await d.inscripciones.listar({ estudianteId })) {
    if (!i.activa) continue;
    const c = await d.cursos.obtenerPorId(i.cursoId);
    if (c && c.periodoId === periodoId) cursos.push(c);
  }
  return cursos;
}

// ------------------------------------------------------------- inscripciones
/** Caso de uso: inscribir a un estudiante. Reglas: activo, sin duplicar, con cupo y sin cruce de horario. */
export class InscribirEstudiante {
  constructor(d) { this.d = d; }

  async ejecutar({ cursoId, estudianteId }) {
    const { curso, uni } = await cargarCurso(this.d, cursoId);
    const estudiante = await obtenerOFallar(this.d.estudiantes, estudianteId, 'No existe el estudiante seleccionado.');
    if (!estudiante.activo) throw new ErrorReglaNegocio('El estudiante está dado de baja.');
    const activos = await inscripcionesDe(this.d, cursoId);
    if (activos.some((i) => i.estudianteId === estudianteId)) throw new ErrorReglaNegocio(`${estudiante.nombreCompleto} ya está inscrito en este curso.`);
    if (activos.length >= curso.cupo) throw new ErrorReglaNegocio(`El curso alcanzó su cupo de ${curso.cupo} estudiantes.`);
    const suyos = await cursosActivosDe(this.d, estudianteId, curso.periodoId);
    const mismaMateria = suyos.find((c) => c.materiaId === curso.materiaId);
    if (mismaMateria) throw new ErrorReglaNegocio(`Ya cursa ${uni.materia(curso.materiaId).sigla} en el grupo ${mismaMateria.grupo}.`);
    const [choque] = choquesDeEstudiante(curso, suyos);
    if (choque) {
      const otro = suyos.find((c) => c.id === choque.cursoId);
      throw new ErrorReglaNegocio(`Cruce de horario con ${uni.materia(otro.materiaId).sigla} ${otro.grupo} (${DIAS[choque.bloque.dia]} ${choque.bloque.inicio}–${choque.bloque.fin}).`);
    }
    const inscripcion = new Inscripcion({ id: this.d.generadorId.generar(), estudianteId, cursoId, fecha: this.d.reloj.hoy() });
    await this.d.inscripciones.guardar(inscripcion);
    return { id: inscripcion.id, estudiante: dtoEstudiante(estudiante) };
  }
}

export class RetirarInscripcion {
  constructor(d) { this.d = d; }

  async ejecutar({ inscripcionId }) {
    const inscripcion = await obtenerOFallar(this.d.inscripciones, inscripcionId, 'No existe la inscripción.');
    inscripcion.retirar(this.d.reloj.hoy());
    await this.d.inscripciones.guardar(inscripcion);
    return { id: inscripcion.id, retiradaEn: inscripcion.retiradaEn };
  }
}

// ---------------------------------------------------------------- estructura
const TIPOS = { carrera: 'agregarCarrera', materia: 'agregarMateria', periodo: 'agregarPeriodo', aula: 'agregarAula' };

export class ObtenerEstructura {
  constructor(d) { this.d = d; }

  async ejecutar() {
    const uni = await universidad(this.d);
    const cursos = await this.d.cursos.listar();
    const estudiantes = await this.d.estudiantes.listar();
    const contar = (fn) => cursos.filter(fn).length;
    const vigente = uni.periodoVigente(this.d.reloj.hoy());
    return {
      carreras: uni.carreras.map((c) => ({
        ...c,
        materias: uni.materias.filter((m) => m.carreraId === c.id).length,
        estudiantes: estudiantes.filter((e) => e.carreraId === c.id).length,
      })),
      materias: uni.materias.map((m) => ({ ...m, carrera: uni.carrera(m.carreraId).nombre, cursos: contar((c) => c.materiaId === m.id) })),
      periodos: uni.periodos.map((p) => ({ ...p, vigente: p.id === vigente?.id, cursos: contar((c) => c.periodoId === p.id) })),
      aulas: uni.aulas.map((a) => ({ ...a, cursos: contar((c) => c.usaAula(a.id)) })),
    };
  }
}

export class AgregarElementoEstructura {
  constructor(d) { this.d = d; }

  async ejecutar({ tipo, datos }) {
    if (!TIPOS[tipo]) throw new ErrorValidacion(`Tipo de elemento desconocido: ${tipo}.`, 'tipo');
    const uni = await universidad(this.d);
    if (tipo === 'materia' && !datos.carreraId) throw new ErrorValidacion('Selecciona la carrera.', 'carreraId');
    const elemento = uni[TIPOS[tipo]]({ ...datos, id: this.d.generadorId.generar() });
    await this.d.instituciones.guardar(uni);
    return { ...elemento };
  }
}

export class EliminarElementoEstructura {
  constructor(d) { this.d = d; }

  async ejecutar({ tipo, id }) {
    const uni = await universidad(this.d);
    const cursos = await this.d.cursos.listar();
    const usados = {
      materia: () => cursos.filter((c) => c.materiaId === id).length,
      periodo: () => cursos.filter((c) => c.periodoId === id).length,
      aula: () => cursos.filter((c) => c.usaAula(id)).length,
      carrera: () => 0,
    }[tipo]?.() ?? 0;
    if (usados) throw new ErrorReglaNegocio(`No se puede eliminar: lo usan ${usados} curso(s).`);
    if (tipo === 'carrera' && (await this.d.estudiantes.listar({ carreraId: id })).length) {
      throw new ErrorReglaNegocio('No se puede eliminar: hay estudiantes registrados en la carrera.');
    }
    const eliminado = uni.eliminar(tipo, id);
    await this.d.instituciones.guardar(uni);
    return { ...eliminado };
  }
}
