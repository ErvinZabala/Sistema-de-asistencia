import { html } from './util/html.js';
import { mensajeDeError } from './util/errores.js';

/**
 * Enrutador por hash (#/ruta?param=valor), sin dependencias.
 * Cada navegación crea una instancia nueva de la página y un contenedor limpio.
 * Antes de salir consulta `pagina.puedeSalir()` (p. ej. cambios sin guardar).
 */
export class Enrutador {
  constructor({ contenedor, rutas }) {
    this.contenedor = contenedor;
    this.rutas = rutas;
    this.paginaActual = null;
    this.hashActual = null;
    this.ignorarSiguiente = false;
  }

  iniciar() {
    window.addEventListener('hashchange', () => this.#alCambiarHash());
    window.addEventListener('beforeunload', (e) => {
      if (this.paginaActual?.cambiosSinGuardar) e.preventDefault();
    });
    return this.#resolver();
  }

  navegar(hash) {
    if (location.hash === hash) this.#resolver();
    else location.hash = hash;
  }

  async #alCambiarHash() {
    if (this.ignorarSiguiente) {
      this.ignorarSiguiente = false;
      return;
    }
    if (this.paginaActual?.puedeSalir && !(await this.paginaActual.puedeSalir())) {
      this.ignorarSiguiente = true;
      location.hash = this.hashActual;
      return;
    }
    await this.#resolver();
  }

  async #resolver() {
    this.hashActual = location.hash || '#/';
    const [ruta, query = ''] = this.hashActual.slice(1).split('?');
    const consulta = Object.fromEntries(new URLSearchParams(query));
    const coincidencia = this.rutas
      .map((r) => ({ r, m: (ruta || '/').match(r.patron) }))
      .find((x) => x.m);

    const vista = document.createElement('div');
    vista.className = 'vista';
    this.contenedor.replaceChildren(vista);
    this.contenedor.setAttribute('aria-busy', 'true');
    window.scrollTo({ top: 0 });
    document.querySelectorAll('[data-nav]').forEach((a) => {
      const activo = coincidencia?.r.nav === a.dataset.nav;
      a.classList.toggle('enlace--activo', activo);
      if (activo) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    this.alNavegar?.(coincidencia?.r ?? null);

    try {
      if (!coincidencia) {
        const error = new Error('La página que buscas no existe.');
        error.name = 'ErrorNoEncontrado';
        throw error;
      }
      const params = Object.fromEntries((coincidencia.r.claves ?? []).map((k, i) => [k, decodeURIComponent(coincidencia.m[i + 1])]));
      this.paginaActual = coincidencia.r.crear();
      await this.paginaActual.montar(vista, { ...params, consulta });
    } catch (error) {
      this.paginaActual = null;
      vista.innerHTML = html`
        <section class="panel pagina-error">
          <p class="pagina-error__codigo">${error.name === 'ErrorNoEncontrado' ? '404' : 'Error'}</p>
          <h1>${error.name === 'ErrorNoEncontrado' ? 'No encontrado' : 'Algo salió mal'}</h1>
          <p class="texto-tenue">${mensajeDeError(error)}</p>
          <a class="boton boton--primario" href="#/">Volver al inicio</a>
        </section>`;
    } finally {
      this.contenedor.removeAttribute('aria-busy');
      this.contenedor.focus({ preventScroll: true });
    }
  }
}
