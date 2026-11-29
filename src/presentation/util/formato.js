import { html, crudo, rutaImagen } from './html.js';
import { iconos } from './iconos.js';

export const ETIQUETAS_ESTADO = {
  presente: 'Presente',
  tardanza: 'Tardanza',
  ausente: 'Ausente',
  licencia: 'Licencia',
};

/** Íconos SVG (un solo trazo y grosor) para cada estado; nunca glifos Unicode. */
export const ICONOS_ESTADO = {
  presente: iconos.check,
  tardanza: iconos.reloj,
  ausente: iconos.cerrar,
  licencia: iconos.documento,
};

const fechaComoDate = (iso) => {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(a, m - 1, d);
};

export function formatearFecha(iso, opciones = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) {
  if (!iso) return '—';
  const texto = new Intl.DateTimeFormat('es-BO', opciones).format(fechaComoDate(iso));
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export const formatearFechaCorta = (iso) => formatearFecha(iso, { day: 'numeric', month: 'short' })
  .replace(/[-.]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();

export function formatearHora(instanteIso) {
  if (!instanteIso) return '';
  return new Intl.DateTimeFormat('es-BO', { hour: '2-digit', minute: '2-digit' }).format(new Date(instanteIso));
}

export const formatearPorcentaje = (valor) => (valor === null || valor === undefined
  ? '—'
  : `${Number.isInteger(valor) ? valor : valor.toFixed(1)}%`);

/** Nivel visual según el umbral de riesgo. */
export function nivel(porcentaje, umbral = 80) {
  if (porcentaje === null || porcentaje === undefined) return 'neutro';
  if (porcentaje < umbral) return 'peligro';
  if (porcentaje < umbral + 10) return 'alerta';
  return 'exito';
}

export const plural = (n, palabra) => `${n} ${palabra}${n === 1 ? '' : 's'}`;

const DIAS_CORTOS = ['', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

/** "Lun–Vie 08:00–12:30" o "Lun y Mié 08:00–09:30" o "Vie 10:00–11:30 · Sáb 08:00–09:30". */
export function resumenHorario(horario) {
  if (!horario?.length) return 'Sin horario';
  const grupos = new Map();
  horario.forEach((b) => {
    const clave = `${b.inicio}–${b.fin}`;
    grupos.set(clave, [...(grupos.get(clave) ?? []), b.dia]);
  });
  return [...grupos].map(([franja, dias]) => {
    const consecutivos = dias.length > 2 && dias.every((d, i) => i === 0 || d === dias[i - 1] + 1);
    const nombres = consecutivos
      ? `${DIAS_CORTOS[dias[0]]}–${DIAS_CORTOS[dias.at(-1)]}`
      : dias.map((d) => DIAS_CORTOS[d]).join(dias.length === 2 ? ' y ' : ', ');
    return `${nombres} ${franja}`;
  }).join(' · ');
}

/** Portada del curso: su imagen o, si no tiene, un degradado con la sigla o las iniciales. */
export function portada(curso) {
  if (curso.imagen) return html`<img src="${rutaImagen(curso.imagen)}" alt="" loading="lazy">`;
  const texto = curso.asignatura?.sigla ?? (curso.etapa ? curso.etapa.replace(/ de /, ' ') : iniciales(curso.nombre));
  const paleta = [235, 160, 28, 330, 195, 275, 95, 5];
  const tono = paleta[[...curso.id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 7) % paleta.length];
  return html`<span class="portada" style="--tono:${tono}"><span>${texto}</span></span>`;
}

export function iniciales(nombre) {
  return nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('');
}

/** Avatar: imagen si existe, si no un círculo con iniciales. */
export function avatar(nombre, ruta, clase = 'avatar') {
  if (ruta) return html`<img class="${clase}" src="${rutaImagen(ruta)}" alt="" loading="lazy">`;
  const tono = [...nombre].reduce((n, c) => n + c.charCodeAt(0), 0) % 360;
  return html`<span class="${clase} avatar--iniciales" style="--tono:${tono}" aria-hidden="true">${iniciales(nombre)}</span>`;
}

/** Anillo de progreso SVG (KPIs). */
export function anillo(porcentaje, umbral = 80, tamano = 64) {
  const radio = 26;
  const circ = 2 * Math.PI * radio;
  const valor = porcentaje ?? 0;
  return crudo(`
    <svg class="anillo anillo--${nivel(porcentaje, umbral)}" width="${tamano}" height="${tamano}" viewBox="0 0 64 64" role="img" aria-label="${formatearPorcentaje(porcentaje)}">
      <circle cx="32" cy="32" r="${radio}" class="anillo__fondo"/>
      <circle cx="32" cy="32" r="${radio}" class="anillo__valor"
        stroke-dasharray="${circ}" stroke-dashoffset="${circ * (1 - valor / 100)}" transform="rotate(-90 32 32)"/>
      <text x="32" y="36" text-anchor="middle">${porcentaje === null ? '—' : Math.round(valor)}${porcentaje === null ? '' : '%'}</text>
    </svg>`);
}

export function barraProgreso(porcentaje, umbral = 80) {
  return html`<span class="barra barra--${nivel(porcentaje, umbral)}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${porcentaje ?? 0}">
    <span class="barra__relleno" style="width:${porcentaje ?? 0}%"></span>
  </span>`;
}
