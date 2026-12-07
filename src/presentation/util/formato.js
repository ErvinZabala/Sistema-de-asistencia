import { html } from './html.js';

export const ETIQUETAS_ESTADO = { presente: 'Presente', tardanza: 'Tardanza', ausente: 'Ausente', licencia: 'Licencia' };
export const LETRAS = { presente: 'P', tardanza: 'T', ausente: 'A', licencia: 'L' };
export const ESTADOS = ['presente', 'tardanza', 'ausente', 'licencia'];

/** Estados de la planilla: texto y tono de la etiqueta. */
export const ESTADO_PLANILLA = {
  borrador: { texto: 'Borrador', tono: 'neutro' },
  enviada: { texto: 'Por validar', tono: 'info' },
  observada: { texto: 'Observada', tono: 'alerta' },
  validada: { texto: 'Validada', tono: 'exito' },
};

export const SITUACION = {
  habilitado: { texto: 'Habilitado', tono: 'exito' },
  'habilitado-excepcion': { texto: 'Hab. por excepción', tono: 'info' },
  'requiere-excepcion': { texto: 'Requiere excepción', tono: 'alerta' },
  inhabilitado: { texto: 'Inhabilitado', tono: 'peligro' },
  'sin-datos': { texto: 'Sin datos', tono: 'neutro' },
  retirado: { texto: 'Retirado', tono: 'neutro' },
};

export const ESTADO_EXCEPCION = {
  pendiente: { texto: 'Pendiente', tono: 'alerta' },
  aprobada: { texto: 'Aprobada', tono: 'exito' },
  rechazada: { texto: 'Rechazada', tono: 'peligro' },
};

export const etiqueta = ({ texto, tono }) => html`<span class="etiqueta etiqueta--${tono}">${texto}</span>`;
export const etiquetaPlanilla = (estado) => etiqueta(ESTADO_PLANILLA[estado] ?? ESTADO_PLANILLA.borrador);
export const etiquetaSituacion = (situacion) => etiqueta(SITUACION[situacion] ?? SITUACION['sin-datos']);

const aDate = (iso) => {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(a, m - 1, d);
};
const capitalizar = (t) => t.charAt(0).toUpperCase() + t.slice(1);

export function formatearFecha(iso, opciones = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) {
  if (!iso) return '—';
  return capitalizar(new Intl.DateTimeFormat('es-BO', opciones).format(aDate(iso)));
}

/** "mié 25 nov" */
export const fechaCorta = (iso) => new Intl.DateTimeFormat('es-BO', { weekday: 'short', day: 'numeric', month: 'short' })
  .format(aDate(iso)).replace(/\./g, '').replace(',', '');

/** "26 nov, 18:40" a partir de un instante ISO */
export function fechaHora(instante) {
  if (!instante) return '—';
  return new Intl.DateTimeFormat('es-BO', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    .format(new Date(instante)).replace(/\./g, '');
}

/** "Noviembre 2026" */
export const nombreMes = (mes) => capitalizar(new Intl.DateTimeFormat('es-BO', { month: 'long', year: 'numeric' }).format(aDate(`${mes}-01`)).replace(' de ', ' '));

/** "92,6 %" */
export const pct = (v) => (v === null || v === undefined ? '—' : `${v.toLocaleString('es-BO', { maximumFractionDigits: 1 })} %`);

export const nivel = (porcentaje, umbral) => {
  if (porcentaje === null || porcentaje === undefined) return 'neutro';
  return porcentaje < umbral ? 'peligro' : 'normal';
};

export const plural = (n, palabra, plur = `${palabra}s`) => `${n} ${n === 1 ? palabra : plur}`;

const DIAS_CORTOS = ['', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

/** "Lun y Mié 08:00–09:30 · Vie 08:00–09:30 (práctica)" */
export function resumenHorario(horario) {
  if (!horario?.length) return 'Sin horario';
  const grupos = new Map();
  horario.forEach((b) => {
    const clave = `${b.inicio}–${b.fin}${b.tipo === 'practica' ? ' (práctica)' : ''}`;
    grupos.set(clave, [...(grupos.get(clave) ?? []), b.dia]);
  });
  return [...grupos].map(([franja, dias]) => {
    const nombres = dias.map((d) => DIAS_CORTOS[d]).join(dias.length === 2 ? ' y ' : ', ');
    return `${nombres} ${franja}`;
  }).join(' · ');
}

export const iniciales = (texto, clase = '') => html`<span class="iniciales ${clase}" aria-hidden="true">${texto}</span>`;

/** "INF-210 · Programación Orientada a Objetos · Grupo SA" */
export const nombreCurso = (c) => `${c.sigla} ${c.materia} · Grupo ${c.grupo}`;
