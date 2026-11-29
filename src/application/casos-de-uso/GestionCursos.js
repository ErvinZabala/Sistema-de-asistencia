import { Curso, CAPACIDAD_MAXIMA } from '../../domain/entidades/Curso.js';
import { ErrorReglaNegocio, ErrorValidacion } from '../../domain/errores.js';
import { aDtoCurso, obtenerCursoOFallar, obtenerInstitucionOFallar } from '../comun.js';

const normalizar = (t) => String(t ?? '').trim().toUpperCase();

/**
 * Caso de uso: abrir un curso (paralelo en colegio, grupo de materia en universidad)
 * dentro de la estructura académica, validando coherencia, cupo y aula.
 */
export class CrearCurso {
  constructor({ institucionRepositorio, cursoRepositorio, generadorId }) {
    this.instituciones = institucionRepositorio;
    this.cursos = cursoRepositorio;
    this.generadorId = generadorId;
  }

  async ejecutar({ institucionId, programaId, etapa, asignaturaId = null, periodoId, paralelo, docente, cupo, aulaId = null }) {
    const inst = await obtenerInstitucionOFallar(this.instituciones, institucionId);
    const { etiquetas: et, requiereAsignatura } = inst.plantilla;
    // Si se elige la asignatura, de ella se deducen el programa y la etapa.
    if (asignaturaId && (!programaId || !etapa)) {
      const a = inst.asignatura(asignaturaId);
      programaId = programaId || a.programaId;
      etapa = etapa || a.etapa;
    }
    if (requiereAsignatura && !asignaturaId) {
      throw new ErrorValidacion(`Selecciona la ${et.asignatura.toLowerCase()} del ${et.curso.toLowerCase()}.`, 'asignaturaId');
    }

    if (!programaId) throw new ErrorValidacion(`Selecciona ${et.programa === 'Nivel' ? 'un nivel' : 'una carrera'}.`, 'programaId');
    const programa = inst.programa(programaId);
    const numEtapa = Number(etapa);
    if (!Number.isInteger(numEtapa) || numEtapa < 1 || numEtapa > programa.etapas) {
      throw new ErrorValidacion(`Elige un ${et.etapa.toLowerCase()} entre 1 y ${programa.etapas}.`, 'etapa');
    }

    let asignatura = null;
    if (requiereAsignatura && !asignaturaId) {
      throw new ErrorValidacion(`Selecciona la ${et.asignatura.toLowerCase()} del ${et.curso.toLowerCase()}.`, 'asignaturaId');
    }
    if (asignaturaId) {
      asignatura = inst.asignatura(asignaturaId);
      if (asignatura.programaId !== programaId || asignatura.etapa !== numEtapa) {
        throw new ErrorValidacion(`La ${et.asignatura.toLowerCase()} no pertenece a ${inst.nombreEtapa(programaId, numEtapa)} de ${programa.nombre}.`, 'asignaturaId');
      }
    }

    if (!periodoId) throw new ErrorValidacion(`Selecciona ${et.periodo === 'Gestión' ? 'la gestión' : 'el periodo académico'}.`, 'periodoId');
    inst.periodo(periodoId);
    if (!paralelo?.trim()) throw new ErrorValidacion(`Indica el ${et.curso.toLowerCase()} (ej. A, B, SA).`, 'paralelo');

    const aula = aulaId ? inst.aula(aulaId) : null;
    const cupoFinal = cupo === undefined || cupo === null || cupo === '' ? (aula?.capacidad ?? CAPACIDAD_MAXIMA) : Number(cupo);
    if (aula && cupoFinal > aula.capacidad) {
      throw new ErrorValidacion(`El cupo (${cupoFinal}) supera la capacidad de ${aula.nombre} (${aula.capacidad}).`, 'cupo');
    }

    const existentes = await this.cursos.listarPorInstitucion(institucionId);
    const duplicado = existentes.find((c) => c.periodoId === periodoId && c.programaId === programaId
      && c.etapa === numEtapa && (c.asignaturaId ?? null) === (asignaturaId ?? null) && normalizar(c.paralelo) === normalizar(paralelo));
    if (duplicado) {
      throw new ErrorValidacion(`Ya existe "${duplicado.nombre}" con ${et.curso.toLowerCase()} ${normalizar(paralelo)} en ese periodo.`, 'paralelo');
    }

    const nombre = inst.plantilla.nombreCurso({
      etapaNombre: inst.nombreEtapa(programaId, numEtapa),
      paralelo: normalizar(paralelo),
      asignaturaNombre: asignatura?.nombre,
    });
    const curso = new Curso({
      id: this.generadorId.generar(), nombre, docente, institucionId, programaId, etapa: numEtapa,
      asignaturaId: asignatura?.id ?? null, periodoId, paralelo, aulaId: aula?.id ?? null, cupo: cupoFinal,
    });
    await this.cursos.guardar(curso);
    return aDtoCurso(curso, inst);
  }
}

/** Caso de uso: eliminar un curso. Regla: no se elimina si ya tiene asistencia registrada. */
export class EliminarCurso {
  constructor({ cursoRepositorio, sesionRepositorio }) {
    this.cursos = cursoRepositorio;
    this.sesiones = sesionRepositorio;
  }

  async ejecutar({ cursoId }) {
    const curso = await obtenerCursoOFallar(this.cursos, cursoId);
    const registradas = (await this.sesiones.listarPorCurso(cursoId)).filter((s) => s.cerrada).length;
    if (registradas > 0) {
      throw new ErrorReglaNegocio(`No se puede eliminar "${curso.nombre}": tiene ${registradas} clase(s) con asistencia registrada.`);
    }
    await this.cursos.eliminar(cursoId);
    return { id: curso.id, nombre: curso.nombre };
  }
}
