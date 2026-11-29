import { html } from '../util/html.js';
import { mensajeDeError } from '../util/errores.js';
import { iconos } from '../util/iconos.js';

let contador = 0;

/** Respaldo de light-dismiss para navegadores sin `closedby` (guía modern-web-guidance). */
function activarCierreExterno(dialogo) {
  if ('closedBy' in HTMLDialogElement.prototype) return;
  dialogo.addEventListener('click', (evento) => {
    if (evento.target !== dialogo) return;
    const r = dialogo.getBoundingClientRect();
    const dentro = r.top <= evento.clientY && evento.clientY <= r.bottom && r.left <= evento.clientX && evento.clientX <= r.right;
    if (!dentro) dialogo.close('');
  });
}

/**
 * Abre un <dialog> modal nativo: foco atrapado, Esc y clic fuera para cerrar
 * (`closedby="any"`). Si se pasa `alEnviar`, el botón con valor "enviar":
 *  1. valida con las restricciones nativas del formulario (required, min, max…);
 *  2. ejecuta `alEnviar`; si lanza un error con `campo`, lo muestra junto al
 *     input (aria-invalid + aria-describedby) y el diálogo sigue abierto.
 * @returns {Promise<string|null|any>} valor del botón pulsado o resultado de alEnviar
 */
export function abrirDialogo({ titulo, cuerpo, acciones = [], alEnviar = null, clase = '', alAbrir = null }) {
  return new Promise((resolve) => {
    contador += 1;
    const idTitulo = `dialogo-titulo-${contador}`;
    const dialogo = document.createElement('dialog');
    dialogo.className = `dialogo ${clase}`;
    dialogo.setAttribute('closedby', 'any');
    dialogo.setAttribute('aria-labelledby', idTitulo);
    dialogo.innerHTML = html`
      <form method="dialog" class="dialogo__form" novalidate>
        <header class="dialogo__cabecera">
          <h2 id="${idTitulo}">${titulo}</h2>
          <button class="boton-icono" value="" formnovalidate aria-label="Cerrar">${iconos.cerrar}</button>
        </header>
        <div class="dialogo__cuerpo">${cuerpo}</div>
        <p class="dialogo__error" role="alert" hidden></p>
        <footer class="dialogo__acciones">
          ${acciones.map((a) => html`<button class="boton boton--${a.variante ?? 'secundario'}" value="${a.valor}" ${a.valor === 'enviar' ? '' : 'formnovalidate'}>${a.texto}</button>`)}
        </footer>
      </form>`;

    const form = dialogo.querySelector('form');
    const errorGeneral = dialogo.querySelector('.dialogo__error');
    form.querySelectorAll('input, select, textarea').forEach((el) => el.setAttribute('aria-invalid', 'false'));

    const marcarCampo = (input, mensaje) => {
      const destino = dialogo.querySelector(`[data-error-de="${input.name}"]`);
      if (destino) {
        destino.textContent = mensaje ?? '';
        if (!destino.id) destino.id = `${idTitulo}-error-${input.name}`;
      }
      input.setAttribute('aria-invalid', mensaje ? 'true' : 'false');
      if (mensaje && destino) input.setAttribute('aria-describedby', destino.id);
      else input.removeAttribute('aria-describedby');
    };

    const limpiarErrores = () => {
      errorGeneral.hidden = true;
      [...form.elements].filter((el) => el.name).forEach((el) => marcarCampo(el, null));
    };

    form.addEventListener('input', (e) => { if (e.target.name) marcarCampo(e.target, null); });

    form.addEventListener('submit', async (evento) => {
      if (!alEnviar || evento.submitter?.value !== 'enviar') return;
      evento.preventDefault();
      limpiarErrores();
      const invalidos = [...form.elements].filter((el) => el.willValidate && !el.checkValidity());
      if (invalidos.length) {
        invalidos.forEach((el) => marcarCampo(el, el.validationMessage));
        invalidos[0].focus();
        return;
      }
      const boton = evento.submitter;
      boton.disabled = true;
      try {
        const resultado = await alEnviar(new FormData(form), form);
        resolve(resultado ?? 'enviar');
        dialogo.close('enviar');
      } catch (error) {
        const input = error.campo && form.elements[error.campo];
        if (input && dialogo.querySelector(`[data-error-de="${error.campo}"]`)) {
          marcarCampo(input, error.message);
          input.focus();
        } else {
          errorGeneral.textContent = mensajeDeError(error);
          errorGeneral.hidden = false;
        }
      } finally {
        boton.disabled = false;
      }
    });

    activarCierreExterno(dialogo);
    dialogo.addEventListener('close', () => {
      resolve(dialogo.returnValue || null);
      // Deja terminar la transición de salida (140 ms) antes de quitarlo del DOM.
      setTimeout(() => dialogo.remove(), 200);
    });

    document.body.append(dialogo);
    dialogo.showModal();
    alAbrir?.(dialogo);
    dialogo.querySelector('input:not([type=radio]):not([type=checkbox]), textarea, select')?.focus();
  });
}

export async function confirmar({ titulo, mensaje, textoConfirmar = 'Confirmar', peligro = false }) {
  const valor = await abrirDialogo({
    titulo,
    cuerpo: html`<p>${mensaje}</p>`,
    clase: 'dialogo--pequeno',
    acciones: [
      { texto: 'Cancelar', valor: 'cancelar', variante: 'secundario' },
      { texto: textoConfirmar, valor: 'confirmar', variante: peligro ? 'peligro' : 'primario' },
    ],
  });
  return valor === 'confirmar';
}

/**
 * Genera campos de formulario accesibles a partir de una descripción.
 * Tipos: text, number, date, time, select, checkbox.
 */
export function campos(lista) {
  return html`<div class="formulario">${lista.map((c) => {
    const ayuda = c.ayuda ? html`<small class="campo__ayuda">${c.ayuda}</small>` : '';
    const error = html`<small class="campo__error" data-error-de="${c.name}"></small>`;
    if (c.type === 'checkbox') {
      return html`<label class="campo campo--check"><input type="checkbox" name="${c.name}" value="true" ${c.value ? 'checked' : ''}><span>${c.label}</span>${ayuda}${error}</label>`;
    }
    if (c.type === 'select') {
      return html`<label class="campo"><span>${c.label}${c.required ? html`<abbr title="obligatorio" aria-hidden="true"> *</abbr>` : ''}</span>
        <select name="${c.name}" ${c.required ? 'required' : ''}>
          ${c.placeholder ? html`<option value="">${c.placeholder}</option>` : ''}
          ${c.options.map((o) => html`<option value="${o.value}" ${String(o.value) === String(c.value ?? '') ? 'selected' : ''}>${o.label}</option>`)}
        </select>${ayuda}${error}</label>`;
    }
    const attrs = ['min', 'max', 'step', 'maxlength', 'minlength', 'placeholder', 'pattern', 'inputmode', 'autocomplete']
      .filter((k) => c[k] !== undefined && c[k] !== null)
      .map((k) => html` ${k}="${c[k]}"`);
    return html`<label class="campo"><span>${c.label}${c.required ? html`<abbr title="obligatorio" aria-hidden="true"> *</abbr>` : ''}</span>
      <input type="${c.type ?? 'text'}" name="${c.name}" value="${c.value ?? ''}"${attrs} ${c.required ? 'required' : ''}>${ayuda}${error}</label>`;
  })}</div>`;
}
