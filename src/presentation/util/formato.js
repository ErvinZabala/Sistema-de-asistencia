import { html } from './html.js';
import { iconos } from './iconos.js';

export const ESTADOS = ['presente', 'atraso', 'falta', 'licencia'];
export const ETIQUETAS_ESTADO = { presente: 'Presente', atraso: 'Atraso', falta: 'Falta', licencia: 'Licencia' };
export const LETRAS = { presente: 'P', atraso: 'A', falta: 'F', licencia: 'L' };

export const etiqueta = ({ texto, tono }) => html`<span class="etiqueta etiqueta--${tono}">${texto}</span>`;

/** Una alerta de seguimiento: las faltas seguidas son lo más urgente. */
export const etiquetaAlerta = (a) => etiqueta({ texto: a.texto, tono: a.prioridad <= 2 ? 'peligro' : 'alerta' });

export const alertas = (lista, max = 2) => (lista?.length
  ? html`<span class="alertas">${lista.slice(0, max).map(etiquetaAlerta)}${lista.length > max ? html`<small class="texto-tenue">+${lista.length - max}</small>` : ''}</span>`
  : '');

const aDate = (iso) => {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(a, m - 1, d);
};
const capitalizar = (t) => t.charAt(0).toUpperCase() + t.slice(1);

export function formatearFecha(iso, opciones = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) {
  if (!iso) return '—';
  return capitalizar(new Intl.DateTimeFormat('es-BO', opciones).format(aDate(iso)));
}

export const fechaLarga = (iso) => formatearFecha(iso, { day: 'numeric', month: 'long', year: 'numeric' });

/** "lunes 7 de diciembre" */
export const fechaDia = (iso) => formatearFecha(iso, { weekday: 'long', day: 'numeric', month: 'long' }).toLowerCase().replace(',', '');

/** "25 nov" */
export const diaMes = (iso) => new Intl.DateTimeFormat('es-BO', { day: 'numeric', month: 'short' }).format(aDate(iso)).replace(/\./g, '');

/** "26 nov, 08:40" a partir de un instante ISO */
export function fechaHora(instante) {
  if (!instante) return '—';
  return new Intl.DateTimeFormat('es-BO', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .format(new Date(instante)).replace(/\./g, '');
}

/** "08:40" a partir de un instante ISO */
export const hora = (instante) => (instante
  ? new Intl.DateTimeFormat('es-BO', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(instante))
  : '—');

/** "Noviembre 2026" */
export const nombreMes = (mes) => capitalizar(new Intl.DateTimeFormat('es-BO', { month: 'long', year: 'numeric' }).format(aDate(`${mes}-01`)).replace(' de ', ' '));

/** "nov" */
export const mesCorto = (mes) => new Intl.DateTimeFormat('es-BO', { month: 'short' }).format(aDate(`${mes}-01`)).replace(/\./g, '');

/** "92,6 %" */
export const pct = (v) => (v === null || v === undefined ? '—' : `${v.toLocaleString('es-BO', { maximumFractionDigits: 1 })} %`);

export const plural = (n, palabra, plur = `${palabra}s`) => `${n} ${n === 1 ? palabra : plur}`;

/** "71 234 567" para leer y dictar un celular. */
export const telefono = (t) => (t ? `${t.slice(0, 2)} ${t.slice(2, 5)} ${t.slice(5)}` : '—');

/** Placa del aula: el paralelo con el color de su nivel, igual en todas las pantallas. */
export const placa = (p, grande = false) => html`<span class="placa placa--${p.nivel} ${grande ? 'placa--grande' : ''}"><b>${p.grado}${p.nivel === 'inicial' ? '.ª' : '.°'} ${p.letra}</b><small>${p.nivelCorto}</small></span>`;

/** Botón para llamar a la familia: el número va escrito para poder marcarlo desde otro teléfono. */
export const llamar = (tutor) => html`<a class="boton boton--secundario" href="tel:+591${tutor.telefono}" aria-label="Llamar a ${tutor.nombre}, ${telefono(tutor.telefono)}">${iconos.telefono}${telefono(tutor.telefono)}</a>`;

/** "Rosa Flores (madre)" */
export const familiar = (tutor) => html`${tutor.nombre} <span class="texto-tenue">(${tutor.parentesco.toLowerCase()})</span>`;

/** Contacto de la familia con enlace para llamar desde el celular. */
export const contacto = (tutor) => html`<span class="contacto"><span>${tutor.nombre} <small class="texto-tenue">(${tutor.parentesco.toLowerCase()})</small></span>
  <a href="tel:+591${tutor.telefono}" class="contacto__tel">${telefono(tutor.telefono)}</a></span>`;
