import { html } from '../util/html.js';
import { mensajeDeError } from '../util/errores.js';

/**
 * Abre un <dialog> modal nativo (foco atrapado, Esc para cerrar).
 * Si se pasa `alEnviar`, el botón con valor "enviar" ejecuta esa función;
 * si lanza un error de validación con `campo`, se muestra junto al input
 * y el diálogo sigue abierto.
 * @returns {Promise<string|null|any>} valor del botón pulsado o resultado de alEnviar
 */
export function abrirDialogo({ titulo, cuerpo, acciones = [], alEnviar = null, clase = '' }) {
  return new Promise((resolve) => {
    const dialogo = document.createElement('dialog');
    dialogo.className = `dialogo ${clase}`;
    dialogo.innerHTML = html`
      <form method="dialog" class="dialogo__form" novalidate>
        <header class="dialogo__cabecera">
          <h2>${titulo}</h2>
          <button class="boton-icono" value="" formnovalidate aria-label="Cerrar">✕</button>
        </header>
        <div class="dialogo__cuerpo">${cuerpo}</div>
        <p class="dialogo__error" role="alert" hidden></p>
        <footer class="dialogo__acciones">
          ${acciones.map((a) => html`<button class="boton boton--${a.variante ?? 'secundario'}" value="${a.valor}">${a.texto}</button>`)}
        </footer>
      </form>`;

    const form = dialogo.querySelector('form');
    const errorGeneral = dialogo.querySelector('.dialogo__error');

    const limpiarErrores = () => {
      errorGeneral.hidden = true;
      dialogo.querySelectorAll('[data-error-de]').forEach((el) => { el.textContent = ''; });
      dialogo.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'));
    };

    form.addEventListener('submit', async (evento) => {
      if (!alEnviar || evento.submitter?.value !== 'enviar') return;
      evento.preventDefault();
      limpiarErrores();
      const boton = evento.submitter;
      boton.disabled = true;
      try {
        const resultado = await alEnviar(new FormData(form));
        resolve(resultado ?? 'enviar');
        dialogo.close('enviar');
      } catch (error) {
        const destino = error.campo && dialogo.querySelector(`[data-error-de="${error.campo}"]`);
        if (destino) {
          destino.textContent = error.message;
          const input = form.elements[error.campo];
          input?.setAttribute('aria-invalid', 'true');
          input?.focus();
        } else {
          errorGeneral.textContent = mensajeDeError(error);
          errorGeneral.hidden = false;
        }
      } finally {
        boton.disabled = false;
      }
    });

    dialogo.addEventListener('click', (e) => { if (e.target === dialogo) dialogo.close(''); });
    dialogo.addEventListener('close', () => {
      resolve(dialogo.returnValue || null);
      dialogo.remove();
    });

    document.body.append(dialogo);
    dialogo.showModal();
    dialogo.querySelector('input, textarea, select')?.focus();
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
