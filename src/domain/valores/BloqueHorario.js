import { ErrorValidacion } from '../errores.js';

export const DIAS = Object.freeze(['', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']);
export const DIAS_CORTOS = Object.freeze(['', 'lu', 'ma', 'mi', 'ju', 'vi', 'sá']);
export const TipoClase = Object.freeze({ TEORIA: 'teoria', PRACTICA: 'practica' });

const PATRON_HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const HORA_MINIMA = 6 * 60;
const HORA_MAXIMA = 23 * 60;
const DURACION_MINIMA = 30;

export const aMinutos = (hora) => {
  const [h, m] = hora.split(':').map(Number);
  return h * 60 + m;
};

/** Día de la semana de una fecha 'AAAA-MM-DD' (1 = lunes … 7 = domingo). */
export function diaDeSemana(fechaIso) {
  const [a, m, d] = fechaIso.split('-').map(Number);
  const dia = new Date(Date.UTC(a, m - 1, d)).getUTCDay();
  return dia === 0 ? 7 : dia;
}

/** Value object: franja semanal de clase (día, horas, aula y tipo teoría/práctica). */
export class BloqueHorario {
  constructor({ dia, inicio, fin, aulaId = null, tipo = TipoClase.TEORIA }) {
    const numeroDia = Number(dia);
    if (!Number.isInteger(numeroDia) || numeroDia < 1 || numeroDia > 6) {
      throw new ErrorValidacion('El día debe estar entre lunes y sábado.', 'dia');
    }
    if (!PATRON_HORA.test(inicio ?? '')) throw new ErrorValidacion('La hora de inicio no es válida (HH:MM).', 'inicio');
    if (!PATRON_HORA.test(fin ?? '')) throw new ErrorValidacion('La hora de fin no es válida (HH:MM).', 'fin');
    const desde = aMinutos(inicio);
    const hasta = aMinutos(fin);
    if (hasta <= desde) throw new ErrorValidacion('La hora de fin debe ser posterior a la de inicio.', 'fin');
    if (hasta - desde < DURACION_MINIMA) throw new ErrorValidacion(`Una clase dura al menos ${DURACION_MINIMA} minutos.`, 'fin');
    if (desde < HORA_MINIMA || hasta > HORA_MAXIMA) throw new ErrorValidacion('El horario debe estar entre las 06:00 y las 23:00.', 'inicio');
    if (!Object.values(TipoClase).includes(tipo)) throw new ErrorValidacion('El tipo de clase debe ser teoría o práctica.', 'tipo');
    this.dia = numeroDia;
    this.inicio = inicio;
    this.fin = fin;
    this.aulaId = aulaId || null;
    this.tipo = tipo;
    Object.freeze(this);
  }

  get nombreDia() { return DIAS[this.dia]; }

  get minutoInicio() { return aMinutos(this.inicio); }

  get minutoFin() { return aMinutos(this.fin); }

  /** Dos bloques chocan si son el mismo día y sus intervalos se superponen. */
  seCruzaCon(otro) {
    return this.dia === otro.dia && this.minutoInicio < otro.minutoFin && otro.minutoInicio < this.minutoFin;
  }

  aPlano() {
    return { dia: this.dia, inicio: this.inicio, fin: this.fin, aulaId: this.aulaId, tipo: this.tipo };
  }
}
