import { html } from '../util/html.js';
import { iconos } from '../util/iconos.js';

/** <app-toast>: contenedor de notificaciones accesibles (aria-live). */
class AppToast extends HTMLElement {
  connectedCallback() {
    this.setAttribute('aria-live', 'polite');
    this.classList.add('toasts');
  }

  mostrar(mensaje, tipo = 'info', duracion = 4000) {
    const icono = { exito: iconos.check, error: iconos.exclamacion, info: iconos.info }[tipo] ?? iconos.info;
    const toast = document.createElement('div');
    toast.className = `toast toast--${tipo}`;
    toast.setAttribute('role', tipo === 'error' ? 'alert' : 'status');
    toast.innerHTML = html`<span class="toast__icono">${icono}</span><span>${mensaje}</span>`;
    this.append(toast);

    // Principio Sonner: el tiempo no corre si la pestaña está oculta o el mouse está encima.
    let restante = duracion;
    let inicio = 0;
    let temporizador = null;
    const salir = () => {
      document.removeEventListener('visibilitychange', alCambiarVisibilidad);
      toast.classList.add('toast--saliendo');
      toast.addEventListener('transitionend', () => toast.remove(), { once: true });
      setTimeout(() => toast.remove(), 600); // respaldo si no hay transición (movimiento reducido)
    };
    const reanudar = () => {
      if (temporizador || document.hidden) return;
      inicio = Date.now();
      temporizador = setTimeout(salir, restante);
    };
    const pausar = () => {
      if (!temporizador) return;
      clearTimeout(temporizador);
      temporizador = null;
      restante -= Date.now() - inicio;
    };
    const alCambiarVisibilidad = () => (document.hidden ? pausar() : reanudar());
    document.addEventListener('visibilitychange', alCambiarVisibilidad);
    toast.addEventListener('pointerenter', pausar);
    toast.addEventListener('pointerleave', reanudar);
    reanudar();
  }
}

customElements.define('app-toast', AppToast);

export const notificar = (mensaje, tipo = 'info') => document.querySelector('app-toast')?.mostrar(mensaje, tipo);
