import { ErrorReglaNegocio, ErrorValidacion } from '../../domain/errores.js';
import { aDtoCurso, aDtoInstitucion, obtenerInstitucionOFallar } from '../comun.js';

const TIPOS = ['programa', 'asignatura', 'periodo', 'aula'];

/** Caso de uso: ver la estructura académica completa de una institución. */
export class ObtenerEstructura {
  constructor({ institucionRepositorio, cursoRepositorio, reloj }) {
    this.instituciones = institucionRepositorio;
    this.cursos = cursoRepositorio;
    this.reloj = reloj;
  }

  async ejecutar({ institucionId }) {
    const inst = await obtenerInstitucionOFallar(this.instituciones, institucionId);
    const cursos = await this.cursos.listarPorInstitucion(institucionId);
    const vigente = inst.periodoVigente(this.reloj.hoy());
    const contar = (fn) => cursos.filter(fn).length;

    return {
      institucion: aDtoInstitucion(inst),
      periodoVigenteId: vigente?.id ?? null,
      programas: inst.programas.map((p) => ({
        ...p,
        asignaturas: inst.asignaturas.filter((a) => a.programaId === p.id).length,
        cursos: contar((c) => c.programaId === p.id),
      })),
      asignaturas: inst.asignaturas.map((a) => ({
        ...a,
        programa: inst.programa(a.programaId).nombre,
        etapaNombre: inst.nombreEtapa(a.programaId, a.etapa),
        cursos: contar((c) => c.asignaturaId === a.id),
      })),
      periodos: inst.periodos.map((p) => ({ ...p, vigente: p.id === vigente?.id, cursos: contar((c) => c.periodoId === p.id) })),
      aulas: inst.aulas.map((a) => ({ ...a, cursos: contar((c) => c.usaAula(a.id)) })),
      cursos: cursos.map((c) => aDtoCurso(c, inst)).sort((a, b) => a.nombre.localeCompare(b.nombre)),
    };
  }
}

/** Caso de uso: agregar un elemento (programa, asignatura, periodo o aula) a la estructura. */
export class AgregarElementoEstructura {
  constructor({ institucionRepositorio, generadorId }) {
    this.instituciones = institucionRepositorio;
    this.generadorId = generadorId;
  }

  async ejecutar({ institucionId, tipo, datos }) {
    if (!TIPOS.includes(tipo)) throw new ErrorValidacion(`Tipo de elemento desconocido: ${tipo}.`, 'tipo');
    const inst = await obtenerInstitucionOFallar(this.instituciones, institucionId);
    const id = this.generadorId.generar();
    const metodo = { programa: 'agregarPrograma', asignatura: 'agregarAsignatura', periodo: 'agregarPeriodo', aula: 'agregarAula' }[tipo];
    if (tipo === 'asignatura' && !datos.programaId) {
      throw new ErrorValidacion(`Selecciona ${inst.plantilla.etiquetas.programa.toLowerCase() === 'nivel' ? 'un nivel' : 'una carrera'}.`, 'programaId');
    }
    const elemento = inst[metodo]({ ...datos, id });
    await this.instituciones.guardar(inst);
    return { ...elemento };
  }
}

/**
 * Caso de uso: eliminar un elemento de la estructura.
 * Regla: no se elimina nada que esté en uso por algún curso/paralelo.
 */
export class EliminarElementoEstructura {
  constructor({ institucionRepositorio, cursoRepositorio }) {
    this.instituciones = institucionRepositorio;
    this.cursos = cursoRepositorio;
  }

  async ejecutar({ institucionId, tipo, id }) {
    const inst = await obtenerInstitucionOFallar(this.instituciones, institucionId);
    const cursos = await this.cursos.listarPorInstitucion(institucionId);
    const enUso = {
      programa: (c) => c.programaId === id,
      asignatura: (c) => c.asignaturaId === id,
      periodo: (c) => c.periodoId === id,
      aula: (c) => c.usaAula(id),
    }[tipo];
    const usados = enUso ? cursos.filter(enUso) : [];
    if (usados.length > 0) {
      const etiqueta = inst.plantilla.etiquetas.cursos.toLowerCase();
      throw new ErrorReglaNegocio(`No se puede eliminar: lo usan ${usados.length} ${etiqueta} (${usados.slice(0, 2).map((c) => c.nombre).join(', ')}${usados.length > 2 ? '…' : ''}).`);
    }
    const eliminado = inst.eliminar(tipo, id);
    await this.instituciones.guardar(inst);
    return { ...eliminado };
  }
}
