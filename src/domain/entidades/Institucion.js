import { ErrorNoEncontrado, ErrorReglaNegocio, ErrorValidacion } from '../errores.js';
import { PoliticaAsistencia } from '../valores/PoliticaAsistencia.js';
import { esFechaValida } from '../valores/Fecha.js';
import { entero, normalizar, texto } from '../valores/Texto.js';

const PATRON_SIGLA = /^[A-Z]{2,5}-?\d{2,4}[A-Z]?$/;
const MAX_DIAS_PERIODO = 200;
const SEMESTRES_MAXIMOS = 12;

const diasEntre = (a, b) => (Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000;

/**
 * Aggregate root Universidad: su estructura académica (carreras, materias,
 * periodos, aulas), su reglamento de asistencia y quién firma por coordinación.
 */
export class Institucion {
  #carreras = [];
  #materias = [];
  #periodos = [];
  #aulas = [];

  constructor({ id, nombre, sigla = null, coordinacion = null, politica = {}, carreras = [], materias = [], periodos = [], aulas = [] }) {
    if (!id) throw new ErrorValidacion('La universidad necesita un identificador.', 'id');
    this.id = id;
    this.nombre = texto(nombre, 'nombre', 'El nombre de la universidad', { min: 3, max: 90 });
    this.sigla = sigla ? texto(sigla, 'sigla', 'La sigla', { min: 2, max: 10 }).toUpperCase() : null;
    this.coordinacion = texto(coordinacion, 'coordinacion', 'El responsable de coordinación', { min: 3, max: 80, requerido: false });
    this.politica = politica instanceof PoliticaAsistencia ? politica : new PoliticaAsistencia(politica);
    carreras.forEach((c) => this.agregarCarrera(c));
    materias.forEach((m) => this.agregarMateria(m));
    periodos.forEach((p) => this.agregarPeriodo(p));
    aulas.forEach((a) => this.agregarAula(a));
  }

  get carreras() { return [...this.#carreras]; }

  get materias() { return [...this.#materias]; }

  get periodos() { return this.#periodos.toSorted((a, b) => a.inicio.localeCompare(b.inicio)); }

  get aulas() { return [...this.#aulas]; }

  // ---------- carreras ----------
  agregarCarrera({ id, nombre, facultad, semestres }) {
    if (!id) throw new ErrorValidacion('La carrera necesita un identificador.', 'id');
    const carrera = Object.freeze({
      id,
      nombre: texto(nombre, 'nombre', 'El nombre de la carrera', { min: 3 }),
      facultad: texto(facultad, 'facultad', 'La facultad', { min: 3 }),
      semestres: entero(semestres, 'semestres', 'La cantidad de semestres', 1, SEMESTRES_MAXIMOS),
    });
    if (this.#carreras.some((c) => c.id === id || normalizar(c.nombre) === normalizar(carrera.nombre))) {
      throw new ErrorValidacion(`Ya existe la carrera "${carrera.nombre}".`, 'nombre');
    }
    this.#carreras.push(carrera);
    return carrera;
  }

  carrera(id) {
    const c = this.#carreras.find((x) => x.id === id);
    if (!c) throw new ErrorNoEncontrado('No existe la carrera seleccionada.', { carreraId: id });
    return c;
  }

  // ---------- materias ----------
  agregarMateria({ id, carreraId, semestre, sigla, nombre }) {
    if (!id) throw new ErrorValidacion('La materia necesita un identificador.', 'id');
    const carrera = this.carrera(carreraId);
    const siglaLimpia = String(sigla ?? '').trim().toUpperCase();
    if (!PATRON_SIGLA.test(siglaLimpia)) throw new ErrorValidacion('La sigla debe tener el formato LETRAS-NÚMEROS (ej. INF-210).', 'sigla');
    if (this.#materias.some((m) => m.sigla === siglaLimpia)) throw new ErrorValidacion(`La sigla ${siglaLimpia} ya está en uso.`, 'sigla');
    const materia = Object.freeze({
      id,
      carreraId,
      semestre: entero(semestre, 'semestre', 'El semestre', 1, carrera.semestres),
      sigla: siglaLimpia,
      nombre: texto(nombre, 'nombre', 'El nombre de la materia', { min: 3 }),
    });
    this.#materias.push(materia);
    return materia;
  }

  materia(id) {
    const m = this.#materias.find((x) => x.id === id);
    if (!m) throw new ErrorNoEncontrado('No existe la materia seleccionada.', { materiaId: id });
    return m;
  }

  // ---------- periodos ----------
  agregarPeriodo({ id, nombre, inicio, fin }) {
    if (!id) throw new ErrorValidacion('El periodo necesita un identificador.', 'id');
    const nombreLimpio = texto(nombre, 'nombre', 'El nombre del periodo', { min: 3, max: 40 });
    if (!esFechaValida(inicio)) throw new ErrorValidacion('La fecha de inicio no es válida.', 'inicio');
    if (!esFechaValida(fin)) throw new ErrorValidacion('La fecha de fin no es válida.', 'fin');
    if (fin <= inicio) throw new ErrorValidacion('La fecha de fin debe ser posterior a la de inicio.', 'fin');
    if (diasEntre(inicio, fin) > MAX_DIAS_PERIODO) throw new ErrorValidacion(`Un periodo académico no puede durar más de ${MAX_DIAS_PERIODO} días.`, 'fin');
    if (this.#periodos.some((p) => normalizar(p.nombre) === normalizar(nombreLimpio))) {
      throw new ErrorValidacion(`Ya existe el periodo "${nombreLimpio}".`, 'nombre');
    }
    if (this.#periodos.some((p) => inicio <= p.fin && p.inicio <= fin)) {
      throw new ErrorValidacion('El periodo se superpone con otro periodo existente.', 'inicio');
    }
    const periodo = Object.freeze({ id, nombre: nombreLimpio, inicio, fin });
    this.#periodos.push(periodo);
    return periodo;
  }

  periodo(id) {
    const p = this.#periodos.find((x) => x.id === id);
    if (!p) throw new ErrorNoEncontrado('No existe el periodo seleccionado.', { periodoId: id });
    return p;
  }

  /** Periodo que contiene la fecha; si ninguno, el último que ya empezó. */
  periodoVigente(hoy) {
    const ordenados = this.periodos;
    return ordenados.find((p) => p.inicio <= hoy && hoy <= p.fin)
      ?? ordenados.filter((p) => p.inicio <= hoy).at(-1)
      ?? ordenados[0] ?? null;
  }

  validarFechaEnPeriodo(periodoId, fecha) {
    const p = this.periodo(periodoId);
    if (fecha < p.inicio || fecha > p.fin) {
      throw new ErrorValidacion(`La fecha está fuera del periodo ${p.nombre}.`, 'fecha');
    }
  }

  // ---------- aulas ----------
  agregarAula({ id, nombre, capacidad, ubicacion = null }) {
    if (!id) throw new ErrorValidacion('El aula necesita un identificador.', 'id');
    const aula = Object.freeze({
      id,
      nombre: texto(nombre, 'nombre', 'El nombre del aula', { min: 2, max: 40 }),
      capacidad: entero(capacidad, 'capacidad', 'La capacidad', 1, 500),
      ubicacion: texto(ubicacion, 'ubicacion', 'La ubicación', { min: 2, max: 60, requerido: false }),
    });
    if (this.#aulas.some((a) => a.id === id || normalizar(a.nombre) === normalizar(aula.nombre))) {
      throw new ErrorValidacion(`Ya existe el aula "${aula.nombre}".`, 'nombre');
    }
    this.#aulas.push(aula);
    return aula;
  }

  aula(id) {
    const a = this.#aulas.find((x) => x.id === id);
    if (!a) throw new ErrorNoEncontrado('No existe el aula seleccionada.', { aulaId: id });
    return a;
  }

  eliminar(tipo, id) {
    const colecciones = { carrera: this.#carreras, materia: this.#materias, periodo: this.#periodos, aula: this.#aulas };
    const lista = colecciones[tipo];
    if (!lista) throw new ErrorValidacion(`Tipo de elemento desconocido: ${tipo}.`, 'tipo');
    const indice = lista.findIndex((x) => x.id === id);
    if (indice === -1) throw new ErrorNoEncontrado('El elemento ya no existe.', { tipo, id });
    if (tipo === 'carrera' && this.#materias.some((m) => m.carreraId === id)) {
      throw new ErrorReglaNegocio('No se puede eliminar: la carrera tiene materias registradas.');
    }
    return lista.splice(indice, 1)[0];
  }

  actualizarPolitica(datos) {
    this.politica = new PoliticaAsistencia({ ...this.politica.aPlano(), ...datos });
    return this.politica;
  }

  cambiarCoordinacion(nombre) {
    this.coordinacion = texto(nombre, 'coordinacion', 'El responsable de coordinación', { min: 3, max: 80 });
  }
}
