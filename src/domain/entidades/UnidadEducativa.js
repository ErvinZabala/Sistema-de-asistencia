import { ErrorNoEncontrado, ErrorReglaNegocio, ErrorValidacion } from '../errores.js';
import { ReglasSeguimiento } from '../valores/ReglasSeguimiento.js';
import { diaDeSemana, esFechaValida, fechasEntre } from '../valores/Fecha.js';
import { entero, texto } from '../valores/Texto.js';

const PATRON_SIE = /^\d{8}$/;

/**
 * Aggregate root Unidad Educativa: datos institucionales, la gestión escolar
 * (año, tres trimestres y días no lectivos) y las reglas de seguimiento.
 * Decide qué días son de clases y si la asistencia de un día todavía se puede modificar.
 */
export class UnidadEducativa {
  #trimestres = [];
  #noLectivos = [];

  constructor({ id, nombre, codigoSie, distrito, director, regente, gestion, trimestres = [], noLectivos = [], reglas = {} }) {
    if (!id) throw new ErrorValidacion('La unidad educativa necesita un identificador.', 'id');
    if (!PATRON_SIE.test(String(codigoSie ?? ''))) throw new ErrorValidacion('El código SIE tiene 8 dígitos.', 'codigoSie');
    this.id = id;
    this.nombre = texto(nombre, 'nombre', 'El nombre de la unidad educativa', { min: 3, max: 90 });
    this.codigoSie = String(codigoSie);
    this.distrito = texto(distrito, 'distrito', 'El distrito educativo', { min: 3, max: 60 });
    this.director = texto(director, 'director', 'El nombre de la dirección', { min: 3, max: 80 });
    this.regente = texto(regente, 'regente', 'El nombre de regencia', { min: 3, max: 80 });
    this.gestion = entero(gestion, 'gestion', 'La gestión', 2020, 2100);
    this.reglas = reglas instanceof ReglasSeguimiento ? reglas : new ReglasSeguimiento(reglas);
    trimestres.forEach((t) => this.#agregarTrimestre(t));
    noLectivos.forEach((n) => this.agregarNoLectivo(n));
  }

  get trimestres() { return this.#trimestres.map((t) => ({ ...t })); }

  get noLectivos() { return this.#noLectivos.toSorted((a, b) => a.desde.localeCompare(b.desde)).map((n) => ({ ...n })); }

  get inicio() { return this.#trimestres[0]?.inicio ?? null; }

  get fin() { return this.#trimestres.at(-1)?.fin ?? null; }

  #agregarTrimestre({ numero, inicio, fin, cerradoEn = null, cerradoPor = null }) {
    const n = entero(numero, 'numero', 'El número de trimestre', 1, 3);
    if (n !== this.#trimestres.length + 1) throw new ErrorValidacion('Los trimestres se registran en orden: 1, 2 y 3.', 'numero');
    if (!esFechaValida(inicio) || !esFechaValida(fin) || fin <= inicio) throw new ErrorValidacion(`Las fechas del ${n}.er trimestre no son válidas.`, 'inicio');
    if (!inicio.startsWith(String(this.gestion))) throw new ErrorValidacion(`El ${n}.er trimestre debe estar dentro de la gestión ${this.gestion}.`, 'inicio');
    const anterior = this.#trimestres.at(-1);
    if (anterior && inicio <= anterior.fin) throw new ErrorValidacion('Un trimestre empieza después de que termina el anterior.', 'inicio');
    this.#trimestres.push({ numero: n, inicio, fin, cerradoEn, cerradoPor });
  }

  trimestre(numero) {
    const t = this.#trimestres.find((x) => x.numero === Number(numero));
    if (!t) throw new ErrorNoEncontrado('No existe ese trimestre en la gestión.', { numero });
    return { ...t };
  }

  /** Trimestre que contiene la fecha (o null si cae en un receso entre trimestres o fuera de la gestión). */
  trimestreDe(fecha) {
    const t = this.#trimestres.find((x) => x.inicio <= fecha && fecha <= x.fin);
    return t ? { ...t } : null;
  }

  /** El trimestre en curso; entre trimestres, el último que empezó. */
  trimestreVigente(hoy) {
    const t = this.trimestreDe(hoy) ?? this.#trimestres.filter((x) => x.inicio <= hoy).at(-1) ?? this.#trimestres[0];
    return t ? { ...t } : null;
  }

  // ---------- días no lectivos ----------
  agregarNoLectivo({ desde, hasta = desde, motivo }) {
    if (!esFechaValida(desde)) throw new ErrorValidacion('La fecha no es válida.', 'desde');
    if (!esFechaValida(hasta) || hasta < desde) throw new ErrorValidacion('La fecha final debe ser igual o posterior a la inicial.', 'hasta');
    const n = Object.freeze({ id: `${desde}:${hasta}`, desde, hasta, motivo: texto(motivo, 'motivo', 'El motivo', { min: 3, max: 60 }) });
    if (this.#noLectivos.some((x) => desde <= x.hasta && x.desde <= hasta)) {
      throw new ErrorValidacion('Esas fechas ya están marcadas como no lectivas.', 'desde');
    }
    this.#noLectivos.push(n);
    return n;
  }

  quitarNoLectivo(id) {
    const i = this.#noLectivos.findIndex((x) => x.id === id);
    if (i === -1) throw new ErrorNoEncontrado('Ese día no lectivo ya no existe.');
    const n = this.#noLectivos[i];
    if (this.#trimestres.some((t) => t.cerradoEn && n.desde <= t.fin && t.inicio <= n.hasta)) {
      throw new ErrorReglaNegocio('No se puede cambiar el calendario de un trimestre cerrado.');
    }
    return this.#noLectivos.splice(i, 1)[0];
  }

  motivoNoLectivo(fecha) {
    return this.#noLectivos.find((x) => x.desde <= fecha && fecha <= x.hasta)?.motivo ?? null;
  }

  /** Día de clases: de lunes a viernes, dentro de un trimestre y fuera de feriados y descansos. */
  esDiaLectivo(fecha) {
    return diaDeSemana(fecha) <= 5 && this.trimestreDe(fecha) !== null && this.motivoNoLectivo(fecha) === null;
  }

  diasLectivos(desde, hasta) {
    if (!desde || !hasta || desde > hasta) return [];
    return fechasEntre(desde, hasta).filter((f) => this.esDiaLectivo(f));
  }

  /**
   * Regla para registrar o corregir la lista de un día: debe ser día lectivo,
   * no futuro, y su trimestre no puede estar cerrado.
   */
  validarDiaDeRegistro(fecha, hoy) {
    if (!esFechaValida(fecha)) throw new ErrorValidacion('La fecha no es válida (formato AAAA-MM-DD).', 'fecha');
    if (fecha > hoy) throw new ErrorValidacion('No se puede pasar lista de un día futuro.', 'fecha');
    const t = this.trimestreDe(fecha);
    if (!t) throw new ErrorValidacion('La fecha está fuera de los trimestres de la gestión.', 'fecha');
    const motivo = this.motivoNoLectivo(fecha);
    if (motivo) throw new ErrorValidacion(`Ese día no hay clases: ${motivo}.`, 'fecha');
    if (diaDeSemana(fecha) > 5) throw new ErrorValidacion('Ese día es fin de semana.', 'fecha');
    if (t.cerradoEn) throw new ErrorReglaNegocio(`El ${t.numero}.er trimestre está cerrado: su asistencia ya no se puede modificar.`);
  }

  /** Dirección cierra el trimestre: la asistencia queda fija y el centralizador es oficial. */
  cerrarTrimestre(numero, { actor, momento, hoy, listasPendientes = 0 }) {
    const t = this.#trimestres.find((x) => x.numero === Number(numero));
    if (!t) throw new ErrorNoEncontrado('No existe ese trimestre en la gestión.', { numero });
    if (t.cerradoEn) throw new ErrorReglaNegocio('El trimestre ya está cerrado.');
    if (hoy < t.fin) throw new ErrorReglaNegocio('El trimestre se cierra cuando terminan sus clases.');
    if (listasPendientes > 0) throw new ErrorReglaNegocio(`Faltan ${listasPendientes} lista(s) por tomar en el trimestre.`);
    if (!actor) throw new ErrorValidacion('Falta quién cierra el trimestre.', 'actor');
    t.cerradoEn = momento;
    t.cerradoPor = actor;
  }

  actualizarReglas(datos) {
    this.reglas = new ReglasSeguimiento({ ...this.reglas.aPlano(), ...datos });
    return this.reglas;
  }
}
