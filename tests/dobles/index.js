/**
 * Dobles de prueba: los casos de uso se ejecutan sin navegador, con un
 * almacenamiento en memoria, reloj fijo, ids secuenciales y descarga espía.
 */
import { AlmacenamientoJson } from '../../src/infrastructure/persistencia/AlmacenamientoJson.js';
import {
  RepositorioInstituciones, RepositorioEstudiantes, RepositorioDocentes, RepositorioCursos,
  RepositorioInscripciones, RepositorioSesiones, RepositorioPlanillas, RepositorioExcepciones,
} from '../../src/infrastructure/persistencia/repositorios.js';
import { Reloj, GeneradorId, ServicioDescarga } from '../../src/application/puertos/index.js';
import { Institucion } from '../../src/domain/entidades/Institucion.js';
import { Docente } from '../../src/domain/entidades/Docente.js';
import { Estudiante } from '../../src/domain/entidades/Estudiante.js';
import { Curso } from '../../src/domain/entidades/Curso.js';
import { Inscripcion } from '../../src/domain/entidades/Inscripcion.js';
import { SesionAsistencia } from '../../src/domain/entidades/SesionAsistencia.js';

/** Hoy en las pruebas: viernes 20 de noviembre de 2026. */
export const HOY = '2026-11-20';

export class StorageEnMemoria {
  constructor() { this.mapa = new Map(); }

  getItem(k) { return this.mapa.has(k) ? this.mapa.get(k) : null; }

  setItem(k, v) { this.mapa.set(k, String(v)); }

  removeItem(k) { this.mapa.delete(k); }
}

export class RelojFijo extends Reloj {
  constructor(fecha = HOY) { super(); this.fecha = fecha; }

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

export const datosUniversidad = (cambios = {}) => ({
  id: 'uni',
  nombre: 'Universidad de Prueba',
  sigla: 'UP',
  coordinacion: 'Lic. Ana Pérez',
  carreras: [{ id: 'sis', nombre: 'Ingeniería de Sistemas', facultad: 'Facultad de Tecnología', semestres: 10 }],
  materias: [
    { id: 'inf210', carreraId: 'sis', semestre: 3, sigla: 'INF-210', nombre: 'Programación Orientada a Objetos' },
    { id: 'inf310', carreraId: 'sis', semestre: 5, sigla: 'INF-310', nombre: 'Base de Datos I' },
    { id: 'inf320', carreraId: 'sis', semestre: 5, sigla: 'INF-320', nombre: 'Ingeniería de Software' },
  ],
  periodos: [{ id: 'sem', nombre: 'Semestre 2-2026', inicio: '2026-08-03', fin: '2026-12-12' }],
  aulas: [
    { id: 'lab', nombre: 'Laboratorio 1', capacidad: 3 },
    { id: 'a200', nombre: 'Aula 200', capacidad: 40 },
  ],
  ...cambios,
});

export const ESTUDIANTES = [
  { id: 'e1', codigo: 'UP-25001', apellidos: 'Rivera Paz', nombres: 'Ana', carreraId: 'sis' },
  { id: 'e2', codigo: 'UP-25002', apellidos: 'Canaviri Roca', nombres: 'Luis', carreraId: 'sis' },
  { id: 'e3', codigo: 'UP-25003', apellidos: 'Chávez Lino', nombres: 'José', carreraId: 'sis' },
  { id: 'e4', codigo: 'UP-25004', apellidos: 'Montero Vaca', nombres: 'Sofía', carreraId: 'sis' },
];

/** Curso POO: lunes y miércoles teoría, viernes práctica (08:00–09:30, Laboratorio 1). */
export const datosPoo = (cambios = {}) => ({
  id: 'poo', institucionId: 'uni', materiaId: 'inf210', periodoId: 'sem', grupo: 'SA', docenteId: 'doc1', aulaId: 'lab', cupo: 3,
  horario: [
    { dia: 1, inicio: '08:00', fin: '09:30', aulaId: 'lab' },
    { dia: 3, inicio: '08:00', fin: '09:30', aulaId: 'lab' },
    { dia: 5, inicio: '08:00', fin: '09:30', aulaId: 'lab', tipo: 'practica' },
  ],
  ...cambios,
});

/** Curso BD: martes 10:00–11:30, Aula 200, otra docente. */
export const datosBd = (cambios = {}) => ({
  id: 'bd', institucionId: 'uni', materiaId: 'inf310', periodoId: 'sem', grupo: 'SA', docenteId: 'doc2', aulaId: 'a200', cupo: 40,
  horario: [{ dia: 2, inicio: '10:00', fin: '11:30', aulaId: 'a200' }],
  ...cambios,
});

export function repositorios(storage = new StorageEnMemoria()) {
  const alm = new AlmacenamientoJson(storage, 'prueba:');
  return {
    almacenamiento: alm,
    instituciones: new RepositorioInstituciones(alm),
    estudiantes: new RepositorioEstudiantes(alm),
    docentes: new RepositorioDocentes(alm),
    cursos: new RepositorioCursos(alm),
    inscripciones: new RepositorioInscripciones(alm),
    sesiones: new RepositorioSesiones(alm),
    planillas: new RepositorioPlanillas(alm),
    excepciones: new RepositorioExcepciones(alm),
  };
}

/**
 * Entorno de prueba: universidad, 2 docentes, 4 estudiantes, curso POO
 * (e1, e2, e3 inscritos) y curso BD (e1 inscrita).
 */
export async function crearEntorno({ hoy = HOY } = {}) {
  const d = { ...repositorios(), reloj: new RelojFijo(hoy), generadorId: new GeneradorSecuencial(), servicioDescarga: new DescargaEspia() };
  await d.instituciones.guardar(new Institucion(datosUniversidad()));
  await d.docentes.guardar(new Docente({ id: 'doc1', titulo: 'Lic.', nombres: 'Juan', apellidos: 'Vargas' }));
  await d.docentes.guardar(new Docente({ id: 'doc2', titulo: 'Ing.', nombres: 'María', apellidos: 'Suárez' }));
  for (const e of ESTUDIANTES) await d.estudiantes.guardar(new Estudiante(e));
  await d.cursos.guardar(new Curso(datosPoo()));
  await d.cursos.guardar(new Curso(datosBd()));
  for (const e of ['e1', 'e2', 'e3']) await d.inscripciones.guardar(new Inscripcion({ id: `poo:${e}`, estudianteId: e, cursoId: 'poo', fecha: '2026-08-03' }));
  await d.inscripciones.guardar(new Inscripcion({ id: 'bd:e1', estudianteId: 'e1', cursoId: 'bd', fecha: '2026-08-03' }));
  return d;
}

/** Registra una clase directamente: estados = { e1: 'presente', ... }. */
export async function registrarClase(d, cursoId, fecha, inicio, estados, tipo = 'teoria') {
  const s = SesionAsistencia.iniciar({ cursoId, fecha, inicio, tipo }, Object.keys(estados));
  Object.entries(estados).forEach(([id, estado]) => s.marcar(id, estado, estado === 'licencia' ? 'Cita médica' : ''));
  s.registrar(`${fecha}T12:00:00.000Z`);
  await d.sesiones.guardar(s);
  return s;
}

/** Clases de POO de noviembre hasta el día 20 (L, MI y V). */
export const CLASES_POO_NOV = ['2026-11-02', '2026-11-04', '2026-11-06', '2026-11-09', '2026-11-11', '2026-11-13', '2026-11-16', '2026-11-18', '2026-11-20'];
export const esViernes = (f) => ['2026-11-06', '2026-11-13', '2026-11-20'].includes(f);
