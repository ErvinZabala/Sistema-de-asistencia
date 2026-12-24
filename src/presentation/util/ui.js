import { html } from './html.js';
import { iconos } from './iconos.js';

/** Cabecera de página: placa del curso (si la hay), título, línea de contexto y acciones. */
export const cabecera = ({ titulo, meta = null, acciones = null, antes = null }) => html`
  <header class="cabecera-pagina">
    ${antes ?? ''}
    <div class="cabecera-pagina__texto">
      <h1>${titulo}</h1>
      ${meta ? html`<p class="meta">${meta}</p>` : ''}
    </div>
    ${acciones ? html`<div class="cabecera-pagina__acciones no-imprimir">${acciones}</div>` : ''}
  </header>`;

/** Franja de indicadores: [{ valor, etiqueta, tono? }] */
export const franja = (items, etiquetaAria = 'Resumen') => html`
  <section class="franja" aria-label="${etiquetaAria}">
    ${items.map((i) => html`<div class="franja__item"><strong class="${i.tono ? `texto-${i.tono}` : ''}">${i.valor}</strong><span>${i.etiqueta.charAt(0).toLowerCase()}${i.etiqueta.slice(1)}</span></div>`)}
  </section>`;

export const vacio = (texto, accion = null) => html`<div class="vacio"><p>${texto}</p>${accion ?? ''}</div>`;

export const boton = ({ texto, icono = null, accion = null, variante = 'secundario', href = null, deshabilitado = false, datos = {} }) => {
  const atributos = Object.entries(datos).map(([k, v]) => html` data-${k}="${v}"`);
  return href
    ? html`<a class="boton boton--${variante}" href="${href}"${atributos}>${icono ? iconos[icono] : ''}${texto}</a>`
    : html`<button type="button" class="boton boton--${variante}" ${accion ? html`data-accion="${accion}"` : ''}${atributos} ${deshabilitado ? 'disabled' : ''}>${icono ? iconos[icono] : ''}${texto}</button>`;
};

/** Selector en línea para cambiar de paralelo, trimestre o mes. */
export const selector = ({ id, etiqueta, opciones, valor, oculta = true }) => html`
  <label class="campo campo--en-linea"><span class="${oculta ? 'visualmente-oculto' : ''}">${etiqueta}</span>
    <select id="${id}">${opciones.map((o) => html`<option value="${o.valor}" ${String(o.valor) === String(valor) ? 'selected' : ''}>${o.texto}</option>`)}</select></label>`;

/** Pie oficial: líneas de firma, sello y código de verificación. */
export const firmas = ({ personas, emitidoEl, codigo, valido = true, sello = null }) => html`
  <footer class="firmas">
    ${sello ? html`<p class="sello"><strong>${sello.texto}</strong><span>${sello.detalle}</span></p>` : ''}
    ${personas.map((p) => html`<div class="firma"><span>${p.nombre}</span><small>${p.cargo}</small></div>`)}
    <div class="verificacion">
      <span>Emitido el ${emitidoEl}</span>
      ${valido ? html`<span>Verificación <code>${codigo}</code></span>` : html`<span class="texto-alerta">Trimestre en curso: documento provisional</span>`}
    </div>
  </footer>`;
