import { html } from '../util/html.js';

/** <app-toast>: contenedor de notificaciones accesibles (aria-live). */
class AppToast extends HTMLElement {
  connectedCallback() {
    this.setAttribute('aria-live', 'polite');
    this.classList.add('toasts');
  }

  mostrar(mensaje, tipo = 'info', duracion = 4000) {
    const iconos = { exito: '✓', error: '!', info: 'i' };
    const toast = document.createElement('div');
    toast.className = `toast toast--${tipo}`;
    toast.setAttribute('role', tipo === 'error' ? 'alert' : 'status');
    toast.innerHTML = html`<span class="toast__icono" aria-hidden="true">${iconos[tipo] ?? 'i'}</span><span>${mensaje}</span>`;
    this.append(toast);
    setTimeout(() => {
      toast.classList.add('toast--saliendo');
      toast.addEventListener('animationend', () => toast.remove(), { once: true });
    }, duracion);
  }
}

customElements.define('app-toast', AppToast);

export const notificar = (mensaje, tipo = 'info') => document.querySelector('app-toast')?.mostrar(mensaje, tipo);
