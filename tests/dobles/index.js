/**
 * Dobles de prueba (fakes) que implementan los puertos.
 * Los casos de uso se prueban sin navegador, sin localStorage y sin reloj real.
 */
import { CursoRepositorio } from '../../src/domain/repositorios/CursoRepositorio.js';
import { SesionRepositorio } from '../../src/domain/repositorios/SesionRepositorio.js';
import { Curso } from '../../src/domain/entidades/Curso.js';
import { SesionAsistencia } from '../../src/domain/entidades/SesionAsistencia.js';
import { Reloj, GeneradorId, ServicioDescarga } from '../../src/application/puertos/index.js';

/** Guarda copias planas para simular persistencia real (sin compartir referencias). */
export class CursoRepositorioEnMemoria extends CursoRepositorio {
  constructor(cursos = []) {
    super();
    this.datos = new Map();
    this.guardados = 0;
    cursos.forEach((c) => this.datos.set(c.id, this.#aPlano(c)));
  }

  #aPlano(c) {
    return { id: c.id, nombre: c.nombre, docente: c.docente, imagen: c.imagen, estudiantes: c.estudiantes.map((e) => ({ ...e })) };
  }

  async obtenerTodos() { return [...this.datos.values()].map((d) => new Curso(d)); }

  async obtenerPorId(id) { return this.datos.has(id) ? new Curso(this.datos.get(id)) : null; }

  async guardar(curso) { this.guardados += 1; this.datos.set(curso.id, this.#aPlano(curso)); }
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

export function crearEntorno({ hoy = '2026-11-20', cursos = [new Curso(datosCurso())] } = {}) {
  return {
    cursoRepositorio: new CursoRepositorioEnMemoria(cursos),
    sesionRepositorio: new SesionRepositorioEnMemoria(),
    reloj: new RelojFijo(hoy),
    generadorId: new GeneradorSecuencial(),
    servicioDescarga: new DescargaEspia(),
  };
}
