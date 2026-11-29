/**
 * Dobles de prueba (fakes) que implementan los puertos.
 * Los casos de uso se prueban sin navegador, sin localStorage y sin reloj real.
 */
import { CursoRepositorio } from '../../src/domain/repositorios/CursoRepositorio.js';
import { SesionRepositorio } from '../../src/domain/repositorios/SesionRepositorio.js';
import { InstitucionRepositorio } from '../../src/domain/repositorios/InstitucionRepositorio.js';
import { Curso } from '../../src/domain/entidades/Curso.js';
import { Institucion } from '../../src/domain/entidades/Institucion.js';
import { SesionAsistencia } from '../../src/domain/entidades/SesionAsistencia.js';
import { Reloj, GeneradorId, ServicioDescarga } from '../../src/application/puertos/index.js';

const cursoAPlano = (c) => ({
  id: c.id, nombre: c.nombre, docente: c.docente, imagen: c.imagen, institucionId: c.institucionId,
  programaId: c.programaId, etapa: c.etapa, asignaturaId: c.asignaturaId, periodoId: c.periodoId,
  paralelo: c.paralelo, aulaId: c.aulaId, cupo: c.cupo,
  horario: c.horario.map((b) => b.aPlano()),
  estudiantes: c.estudiantes.map((e) => ({ ...e })),
});

/** Guarda copias planas para simular persistencia real (sin compartir referencias). */
export class CursoRepositorioEnMemoria extends CursoRepositorio {
  constructor(cursos = []) {
    super();
    this.datos = new Map();
    this.guardados = 0;
    cursos.forEach((c) => this.datos.set(c.id, cursoAPlano(c)));
  }

  async obtenerTodos() { return [...this.datos.values()].map((d) => new Curso(d)); }

  async listarPorInstitucion(id) { return (await this.obtenerTodos()).filter((c) => c.institucionId === id); }

  async obtenerPorId(id) { return this.datos.has(id) ? new Curso(this.datos.get(id)) : null; }

  async guardar(curso) { this.guardados += 1; this.datos.set(curso.id, cursoAPlano(curso)); }

  async eliminar(id) { this.datos.delete(id); }
}

export class InstitucionRepositorioEnMemoria extends InstitucionRepositorio {
  constructor(instituciones = []) {
    super();
    this.datos = new Map();
    instituciones.forEach((i) => this.#poner(i));
  }

  #poner(i) {
    this.datos.set(i.id, {
      id: i.id, nombre: i.nombre, tipo: i.tipo, politica: i.politica.aPlano(),
      programas: i.programas, asignaturas: i.asignaturas, periodos: i.periodos, aulas: i.aulas,
    });
  }

  async obtenerTodas() { return [...this.datos.values()].map((d) => new Institucion(d)); }

  async obtenerPorId(id) { return this.datos.has(id) ? new Institucion(this.datos.get(id)) : null; }

  async guardar(i) { this.#poner(i); }
}

export class SesionRepositorioEnMemoria extends SesionRepositorio {
  constructor() {
    super();
    this.datos = new Map();
  }

  async obtener(cursoId, fecha) {
    const d = this.datos.get(`${cursoId}:${fecha}`);
    return d ? new SesionAsistencia(d) : null;
  }

  async listarPorCurso(cursoId) {
    return [...this.datos.values()]
      .filter((d) => d.cursoId === cursoId)
      .sort((a, b) => a.fecha.localeCompare(b.fecha))
      .map((d) => new SesionAsistencia(d));
  }

  async guardar(s) {
    this.datos.set(s.id, { cursoId: s.cursoId, fecha: s.fecha, cerrada: s.cerrada, cerradaEn: s.cerradaEn, registros: s.registros });
  }
}

export class RelojFijo extends Reloj {
  constructor(fecha = '2026-11-20') { super(); this.fecha = fecha; }

  hoy() { return this.fecha; }

  ahora() { return `${this.fecha}T15:30:00.000Z`; }
}

export class GeneradorSecuencial extends GeneradorId {
  constructor() { super(); this.n = 0; }

  generar() { this.n += 1; return `nuevo-${this.n}`; }
}

export class DescargaEspia extends ServicioDescarga {
  constructor() { super(); this.archivos = []; }

  descargar(nombreArchivo, contenido, tipoMime) { this.archivos.push({ nombreArchivo, contenido, tipoMime }); }
}

/** Storage en memoria con la API de Web Storage. */
export class StorageEnMemoria {
  constructor() { this.mapa = new Map(); }

  getItem(k) { return this.mapa.has(k) ? this.mapa.get(k) : null; }

  setItem(k, v) { this.mapa.set(k, String(v)); }

  removeItem(k) { this.mapa.delete(k); }
}

export const datosCurso = () => ({
  id: 'poo',
  nombre: 'POO',
  docente: 'Lic. Juan',
  estudiantes: [
    { id: 'e1', nombre: 'Ana Rivera', edad: 20 },
    { id: 'e2', nombre: 'Luis Canaviri', edad: 21 },
    { id: 'e3', nombre: 'José Chávez', edad: 19 },
  ],
});

/** Universidad mínima: 1 carrera, 2 materias, 1 periodo (agosto–diciembre 2026), 2 aulas. */
export const datosUniversidad = (cambios = {}) => ({
  id: 'uni',
  nombre: 'Universidad de Prueba',
  tipo: 'universidad',
  politica: { umbralRiesgo: 80 },
  programas: [{ id: 'sis', nombre: 'Ingeniería de Sistemas', unidadAcademica: 'Facultad de Tecnología', etapas: 10 }],
  asignaturas: [
    { id: 'inf-210', programaId: 'sis', etapa: 3, nombre: 'Programación Orientada a Objetos', sigla: 'INF-210' },
    { id: 'inf-310', programaId: 'sis', etapa: 5, nombre: 'Base de Datos', sigla: 'INF-310' },
  ],
  periodos: [{ id: 'sem2', nombre: 'Semestre 2-2026', inicio: '2026-08-03', fin: '2026-12-12' }],
  aulas: [
    { id: 'lab', nombre: 'Laboratorio 1', capacidad: 3 },
    { id: 'a200', nombre: 'Aula 200', capacidad: 40 },
  ],
  ...cambios,
});

/** Curso 'poo' dentro de la universidad de prueba (lunes y miércoles 08:00–09:30). */
export const datosCursoUniversitario = (cambios = {}) => ({
  ...datosCurso(),
  nombre: 'Programación Orientada a Objetos',
  institucionId: 'uni', programaId: 'sis', etapa: 3, asignaturaId: 'inf-210', periodoId: 'sem2', paralelo: 'SA',
  aulaId: 'lab', cupo: 3,
  horario: [{ dia: 1, inicio: '08:00', fin: '09:30', aulaId: 'lab' }, { dia: 3, inicio: '08:00', fin: '09:30', aulaId: 'lab' }],
  ...cambios,
});

/** Crea una sesión cerrada con los estados dados (en orden e1, e2, e3). */
export function sesionCerrada(fecha, estados, cursoId = 'poo') {
  const s = new SesionAsistencia({
    cursoId,
    fecha,
    registros: estados.map((estado, i) => ({
      estudianteId: `e${i + 1}`,
      estado,
      justificacion: estado === 'licencia' ? 'Cita médica' : '',
    })),
  });
  s.cerrar(`${fecha}T12:00:00Z`);
  return s;
}

export function crearEntorno({ hoy = '2026-11-20', cursos = [new Curso(datosCurso())], instituciones = [] } = {}) {
  return {
    institucionRepositorio: new InstitucionRepositorioEnMemoria(instituciones),
    cursoRepositorio: new CursoRepositorioEnMemoria(cursos),
    sesionRepositorio: new SesionRepositorioEnMemoria(),
    reloj: new RelojFijo(hoy),
    generadorId: new GeneradorSecuencial(),
    servicioDescarga: new DescargaEspia(),
  };
}

/** Entorno con la universidad de prueba y su curso 'poo'. Hoy: viernes 20/11/2026. */
export const crearEntornoUniversitario = (opciones = {}) => crearEntorno({
  instituciones: [new Institucion(datosUniversidad())],
  cursos: [new Curso(datosCursoUniversitario())],
  ...opciones,
});
