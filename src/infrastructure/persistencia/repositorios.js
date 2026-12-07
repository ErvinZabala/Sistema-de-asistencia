import {
  InstitucionRepositorio, EstudianteRepositorio, DocenteRepositorio, CursoRepositorio,
  InscripcionRepositorio, SesionRepositorio, PlanillaRepositorio, ExcepcionRepositorio,
} from '../../domain/repositorios/index.js';
import { Institucion } from '../../domain/entidades/Institucion.js';
import { Estudiante } from '../../domain/entidades/Estudiante.js';
import { Docente } from '../../domain/entidades/Docente.js';
import { Curso } from '../../domain/entidades/Curso.js';
import { Inscripcion } from '../../domain/entidades/Inscripcion.js';
import { SesionAsistencia } from '../../domain/entidades/SesionAsistencia.js';
import { Planilla } from '../../domain/entidades/Planilla.js';
import { SolicitudExcepcion } from '../../domain/entidades/SolicitudExcepcion.js';

/**
 * Colección de registros planos guardada bajo una clave de Web Storage.
 * Mantiene una copia en memoria (se invalida al escribir) para no volver a
 * parsear JSON en cada consulta.
 */
class Coleccion {
  #cache = null;
  #version = -1;

  constructor(almacenamiento, clave) {
    this.almacenamiento = almacenamiento;
    this.clave = clave;
  }

  /** Relee si la clave cambió por otra vía (p. ej. al reiniciar la demo). */
  todos() {
    const version = this.almacenamiento.version?.(this.clave) ?? 0;
    if (this.#cache === null || version !== this.#version) {
      this.#cache = this.almacenamiento.leer(this.clave, {});
      this.#version = version;
    }
    return this.#cache;
  }

  #reemplazar(todos) {
    this.almacenamiento.escribir(this.clave, todos);
    this.#cache = todos;
    this.#version = this.almacenamiento.version?.(this.clave) ?? 0;
  }

  poner(id, registro) {
    this.#reemplazar({ ...this.todos(), [id]: registro });
  }

  quitar(id) {
    const { [id]: _quitado, ...resto } = this.todos();
    this.#reemplazar(resto);
  }
}

const coincide = (registro, criterio) => Object.entries(criterio).every(([k, v]) => v === undefined || registro[k] === v);

/** Fábrica de repositorios: cada uno implementa su puerto del dominio con un mapeo entidad ↔ registro. */
function crearRepositorio(Base, { clave, aEntidad, aRegistro }) {
  return class extends Base {
    constructor(almacenamiento) {
      super();
      this.coleccion = new Coleccion(almacenamiento, clave);
    }

    async obtenerPorId(id) {
      const r = this.coleccion.todos()[id];
      return r ? aEntidad(r) : null;
    }

    async listar(criterio = {}) {
      return Object.values(this.coleccion.todos()).filter((r) => coincide(r, criterio)).map(aEntidad);
    }

    async guardar(entidad) {
      this.coleccion.poner(entidad.id, aRegistro(entidad));
    }

    async eliminar(id) {
      this.coleccion.quitar(id);
    }
  };
}

const copia = (o) => ({ ...o });

export const RepositorioInstituciones = crearRepositorio(InstitucionRepositorio, {
  clave: 'instituciones',
  aEntidad: (r) => new Institucion(r),
  aRegistro: (i) => ({
    id: i.id, nombre: i.nombre, sigla: i.sigla, coordinacion: i.coordinacion, politica: i.politica.aPlano(),
    carreras: i.carreras.map(copia), materias: i.materias.map(copia), periodos: i.periodos.map(copia), aulas: i.aulas.map(copia),
  }),
});

export const RepositorioEstudiantes = crearRepositorio(EstudianteRepositorio, {
  clave: 'estudiantes',
  aEntidad: (r) => new Estudiante(r),
  aRegistro: (e) => ({ id: e.id, codigo: e.codigo, apellidos: e.apellidos, nombres: e.nombres, carreraId: e.carreraId, correo: e.correo, activo: e.activo }),
});

export const RepositorioDocentes = crearRepositorio(DocenteRepositorio, {
  clave: 'docentes',
  aEntidad: (r) => new Docente(r),
  aRegistro: (d) => ({ id: d.id, titulo: d.titulo, nombres: d.nombres, apellidos: d.apellidos, correo: d.correo }),
});

export const RepositorioCursos = crearRepositorio(CursoRepositorio, {
  clave: 'cursos',
  aEntidad: (r) => new Curso(r),
  aRegistro: (c) => ({
    id: c.id, institucionId: c.institucionId, materiaId: c.materiaId, periodoId: c.periodoId, grupo: c.grupo,
    docenteId: c.docenteId, aulaId: c.aulaId, cupo: c.cupo, horario: c.horario.map((b) => b.aPlano()),
  }),
});

export const RepositorioInscripciones = crearRepositorio(InscripcionRepositorio, {
  clave: 'inscripciones',
  aEntidad: (r) => new Inscripcion(r),
  aRegistro: (i) => ({ id: i.id, estudianteId: i.estudianteId, cursoId: i.cursoId, fecha: i.fecha, retiradaEn: i.retiradaEn }),
});

export const RepositorioSesiones = crearRepositorio(SesionRepositorio, {
  clave: 'sesiones',
  aEntidad: (r) => new SesionAsistencia(r),
  aRegistro: (s) => ({ id: s.id, cursoId: s.cursoId, fecha: s.fecha, inicio: s.inicio, tipo: s.tipo, registradaEn: s.registradaEn, registros: s.registros }),
});

export const RepositorioPlanillas = crearRepositorio(PlanillaRepositorio, {
  clave: 'planillas',
  aEntidad: (r) => new Planilla(r),
  aRegistro: (p) => ({ id: p.id, cursoId: p.cursoId, mes: p.mes, estado: p.estado, eventos: p.eventos }),
});

export const RepositorioExcepciones = crearRepositorio(ExcepcionRepositorio, {
  clave: 'excepciones',
  aEntidad: (r) => new SolicitudExcepcion(r),
  aRegistro: (s) => ({
    id: s.id, estudianteId: s.estudianteId, cursoId: s.cursoId, motivo: s.motivo, respaldo: s.respaldo,
    creadaEn: s.creadaEn, estado: s.estado, resolucion: s.resolucion,
  }),
});
