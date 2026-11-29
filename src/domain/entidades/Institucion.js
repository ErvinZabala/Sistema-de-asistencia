import { ErrorNoEncontrado, ErrorReglaNegocio, ErrorValidacion } from '../errores.js';
import { PoliticaAsistencia } from '../valores/PoliticaAsistencia.js';
import { plantillaDe } from '../valores/PlantillaInstitucion.js';
import { esFechaValida } from '../valores/Fecha.js';

const normalizar = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
const PATRON_SIGLA = /^[A-Z]{2,5}-?\d{2,4}[A-Z]?$/;
const MAX_DIAS_PERIODO = 400;

function texto(valor, campo, etiqueta, { min = 2, max = 80, requerido = true } = {}) {
  const limpio = String(valor ?? '').trim().replace(/\s+/g, ' ');
  if (!limpio && !requerido) return null;
  if (limpio.length < min) throw new ErrorValidacion(`${etiqueta} debe tener al menos ${min} caracteres.`, campo);
  if (limpio.length > max) throw new ErrorValidacion(`${etiqueta} no puede superar ${max} caracteres.`, campo);
  return limpio;
}

function entero(valor, campo, etiqueta, min, max) {
  const n = typeof valor === 'string' && valor.trim() !== '' ? Number(valor) : valor;
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new ErrorValidacion(`${etiqueta} debe ser un número entero entre ${min} y ${max}.`, campo);
  }
  return n;
}

const diasEntre = (a, b) => (Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000;

/**
 * Aggregate root Institución (tenant): dueña de su estructura académica
 * (programas, asignaturas, periodos, aulas) y de su política de asistencia.
 * Los cursos/grupos son otro aggregate que la referencia por id.
 */
export class Institucion {
  #programas = [];
  #asignaturas = [];
  #periodos = [];
  #aulas = [];

  constructor({ id, nombre, tipo, politica = {}, programas = [], asignaturas = [], periodos = [], aulas = [] }) {
    if (!id) throw new ErrorValidacion('La institución necesita un identificador.', 'id');
    this.id = id;
    this.nombre = texto(nombre, 'nombre', 'El nombre de la institución', { min: 3, max: 90 });
    this.plantilla = plantillaDe(tipo);
    this.tipo = this.plantilla.tipo;
    this.politica = politica instanceof PoliticaAsistencia ? politica : new PoliticaAsistencia(politica);
    programas.forEach((p) => this.agregarPrograma(p));
    asignaturas.forEach((a) => this.agregarAsignatura(a));
    periodos.forEach((p) => this.agregarPeriodo(p));
    aulas.forEach((a) => this.agregarAula(a));
  }

  get programas() { return [...this.#programas]; }

  get asignaturas() { return [...this.#asignaturas]; }

  get periodos() { return this.#periodos.toSorted((a, b) => a.inicio.localeCompare(b.inicio)); }

  get aulas() { return [...this.#aulas]; }

  // ---------- programas (niveles / carreras) ----------
  agregarPrograma({ id, nombre, unidadAcademica = null, etapas }) {
    if (!id) throw new ErrorValidacion('El programa necesita un identificador.', 'id');
    const et = this.plantilla.etiquetas;
    const programa = Object.freeze({
      id,
      nombre: texto(nombre, 'nombre', `El nombre del ${et.programa.toLowerCase()}`, { min: 3 }),
      unidadAcademica: et.unidadAcademica
        ? texto(unidadAcademica, 'unidadAcademica', `La ${et.unidadAcademica.toLowerCase()}`, { min: 3, requerido: false })
        : null,
      etapas: entero(etapas, 'etapas', `La cantidad de ${et.etapa.toLowerCase()}s`, 1, this.plantilla.etapasMaximas),
    });
    if (this.#programas.some((p) => p.id === id || normalizar(p.nombre) === normalizar(programa.nombre))) {
      throw new ErrorValidacion(`Ya existe ${et.programa.toLowerCase() === 'nivel' ? 'un nivel' : 'una carrera'} llamado "${programa.nombre}".`, 'nombre');
    }
    this.#programas.push(programa);
    return programa;
  }

  programa(id) {
    const p = this.#programas.find((x) => x.id === id);
    if (!p) throw new ErrorNoEncontrado(`No existe ${this.plantilla.etiquetas.programa.toLowerCase()} seleccionado.`, { programaId: id });
    return p;
  }

  nombreEtapa(programaId, etapa) {
    return this.plantilla.nombreEtapa(etapa, this.programa(programaId).nombre);
  }

  // ---------- asignaturas (áreas / materias) ----------
  agregarAsignatura({ id, programaId, etapa, nombre, sigla = null }) {
    if (!id) throw new ErrorValidacion('La asignatura necesita un identificador.', 'id');
    const et = this.plantilla.etiquetas;
    const programa = this.programa(programaId);
    const numEtapa = entero(etapa, 'etapa', et.etapa, 1, programa.etapas);
    const nombreLimpio = texto(nombre, 'nombre', `El nombre de la ${et.asignatura.toLowerCase()}`, { min: 3 });
    const siglaLimpia = sigla ? String(sigla).trim().toUpperCase() : null;
    if (siglaLimpia && !PATRON_SIGLA.test(siglaLimpia)) {
      throw new ErrorValidacion('La sigla debe tener el formato LETRAS-NÚMEROS (ej. INF-210).', 'sigla');
    }
    if (siglaLimpia && this.#asignaturas.some((a) => a.sigla === siglaLimpia)) {
      throw new ErrorValidacion(`La sigla ${siglaLimpia} ya está en uso.`, 'sigla');
    }
    if (this.#asignaturas.some((a) => a.programaId === programaId && a.etapa === numEtapa && normalizar(a.nombre) === normalizar(nombreLimpio))) {
      throw new ErrorValidacion(`"${nombreLimpio}" ya existe en ${this.plantilla.nombreEtapa(numEtapa, programa.nombre)}.`, 'nombre');
    }
    const asignatura = Object.freeze({ id, programaId, etapa: numEtapa, nombre: nombreLimpio, sigla: siglaLimpia });
    this.#asignaturas.push(asignatura);
    return asignatura;
  }

  asignatura(id) {
    const a = this.#asignaturas.find((x) => x.id === id);
    if (!a) throw new ErrorNoEncontrado(`No existe la ${this.plantilla.etiquetas.asignatura.toLowerCase()} seleccionada.`, { asignaturaId: id });
    return a;
  }

  // ---------- periodos (gestiones / semestres) ----------
  agregarPeriodo({ id, nombre, inicio, fin }) {
    if (!id) throw new ErrorValidacion('El periodo necesita un identificador.', 'id');
    const nombreLimpio = texto(nombre, 'nombre', 'El nombre del periodo', { min: 3, max: 40 });
    if (!esFechaValida(inicio)) throw new ErrorValidacion('La fecha de inicio no es válida.', 'inicio');
    if (!esFechaValida(fin)) throw new ErrorValidacion('La fecha de fin no es válida.', 'fin');
    if (fin <= inicio) throw new ErrorValidacion('La fecha de fin debe ser posterior a la de inicio.', 'fin');
    if (diasEntre(inicio, fin) > MAX_DIAS_PERIODO) {
      throw new ErrorValidacion(`Un periodo no puede durar más de ${MAX_DIAS_PERIODO} días.`, 'fin');
    }
    if (this.#periodos.some((p) => normalizar(p.nombre) === normalizar(nombreLimpio))) {
      throw new ErrorValidacion(`Ya existe el periodo "${nombreLimpio}".`, 'nombre');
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

  /** Periodo que contiene la fecha; si ninguno, el más reciente que ya empezó. */
  periodoVigente(hoy) {
    const ordenados = this.periodos;
    return ordenados.find((p) => p.inicio <= hoy && hoy <= p.fin)
      ?? ordenados.filter((p) => p.inicio <= hoy).at(-1)
      ?? ordenados[0]
      ?? null;
  }

  /** Regla: no se registra asistencia fuera de las fechas del periodo. */
  validarFechaEnPeriodo(periodoId, fecha) {
    if (!periodoId) return;
    const p = this.periodo(periodoId);
    if (fecha < p.inicio || fecha > p.fin) {
      throw new ErrorValidacion(`La fecha está fuera del periodo ${p.nombre} (${p.inicio} a ${p.fin}).`, 'fecha');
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
      throw new ErrorValidacion(`Ya existe un aula llamada "${aula.nombre}".`, 'nombre');
    }
    this.#aulas.push(aula);
    return aula;
  }

  aula(id) {
    const a = this.#aulas.find((x) => x.id === id);
    if (!a) throw new ErrorNoEncontrado('No existe el aula seleccionada.', { aulaId: id });
    return a;
  }

  // ---------- eliminación ----------
  eliminar(tipo, id) {
    const colecciones = { programa: this.#programas, asignatura: this.#asignaturas, periodo: this.#periodos, aula: this.#aulas };
    const lista = colecciones[tipo];
    if (!lista) throw new ErrorValidacion(`Tipo de elemento desconocido: ${tipo}.`, 'tipo');
    const indice = lista.findIndex((x) => x.id === id);
    if (indice === -1) throw new ErrorNoEncontrado('El elemento ya no existe.', { tipo, id });
    if (tipo === 'programa' && this.#asignaturas.some((a) => a.programaId === id)) {
      throw new ErrorReglaNegocio(`No se puede eliminar: tiene ${this.plantilla.etiquetas.asignaturas.toLowerCase()} registradas.`);
    }
    return lista.splice(indice, 1)[0];
  }

  actualizarPolitica(datos) {
    this.politica = new PoliticaAsistencia({ ...this.politica.aPlano(), ...datos });
    return this.politica;
  }
}
