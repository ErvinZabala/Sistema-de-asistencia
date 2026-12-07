import { html } from './html.js';
import { iconos } from './iconos.js';

/** Cabecera de página: título, línea de contexto y acciones (sin sobretítulos). */
export const cabecera = ({ titulo, meta = null, acciones = null, extra = null }) => html`
  <header class="cabecera-pagina">
    <div class="cabecera-pagina__texto">
      <h1>${titulo}</h1>
      ${meta ? html`<p class="meta">${meta}</p>` : ''}
    </div>
    ${extra ?? ''}
    ${acciones ? html`<div class="cabecera-pagina__acciones no-imprimir">${acciones}</div>` : ''}
  </header>`;

/** Franja de indicadores: [{ valor, etiqueta, tono? }] */
export const franja = (items, etiquetaAria = 'Resumen') => html`
  <section class="franja" aria-label="${etiquetaAria}">
    ${items.map((i) => html`<div class="franja__item"><strong class="${i.tono ? `texto-${i.tono}` : ''}">${i.valor}</strong><span>${i.etiqueta}</span></div>`)}
  </section>`;

export const vacio = (texto, accion = null) => html`<div class="vacio"><p>${texto}</p>${accion ?? ''}</div>`;

export const boton = ({ texto, icono = null, accion = null, variante = 'secundario', href = null, deshabilitado = false, datos = {} }) => {
  const atributos = Object.entries(datos).map(([k, v]) => html` data-${k}="${v}"`);
  return href
    ? html`<a class="boton boton--${variante}" href="${href}"${atributos}>${icono ? iconos[icono] : ''}${texto}</a>`
    : html`<button type="button" class="boton boton--${variante}" ${accion ? html`data-accion="${accion}"` : ''}${atributos} ${deshabilitado ? 'disabled' : ''}>${icono ? iconos[icono] : ''}${texto}</button>`;
};

/** Encabezado institucional que solo aparece al imprimir un reporte. */
export const membrete = ({ universidad, titulo, detalle }) => html`
  <div class="membrete">
    <strong>${universidad}</strong>
    <span>${titulo}</span>
    <span>${detalle}</span>
  </div>`;

/** Pie oficial: líneas de firma y código de verificación. */
export const firmas = ({ personas, emitidoEl, codigo, valido = true, sello = null }) => html`
  <footer class="firmas">
    ${sello ? html`<p class="sello"><strong>${sello.texto}</strong><span>${sello.detalle}</span></p>` : ''}
    ${personas.map((p) => html`<div class="firma"><span>${p.nombre}</span><small>${p.cargo}</small></div>`)}
    <div class="verificacion">
      <span>Emitido el ${emitidoEl}</span>
      ${valido ? html`<span>Verificación <code>${codigo}</code></span>` : html`<span class="texto-alerta">Documento sin validar: no tiene validez oficial</span>`}
    </div>
  </footer>`;
