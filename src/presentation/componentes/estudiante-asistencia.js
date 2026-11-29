import { html } from '../util/html.js';
import { iconos } from '../util/iconos.js';
import { avatar, barraProgreso, ETIQUETAS_ESTADO, ICONOS_ESTADO, formatearPorcentaje, plural } from '../util/formato.js';

const ESTADOS = ['presente', 'tardanza', 'ausente', 'licencia'];
const MAX_JUSTIFICACION = 200;

/**
 * <estudiante-asistencia>: tarjeta para marcar la asistencia de un estudiante.
 * Emite eventos (no conoce casos de uso): `cambio-asistencia` y `solicitar-baja`.
 */
class EstudianteAsistencia extends HTMLElement {
  configurar({ datos, editable, umbral = 80 }) {
    this._datos = { ...datos };
    this._editable = editable;
    this._umbral = umbral;
    this.render();
  }

  get estudianteId() {
    return this._datos.id;
  }

  marcarError(mensaje) {
    const error = this.querySelector('.estudiante__error');
    this.querySelector('.estudiante')?.classList.toggle('estudiante--invalido', Boolean(mensaje));
    if (error) error.textContent = mensaje ?? '';
  }

  #emitir(nombre, detalle) {
    this.dispatchEvent(new CustomEvent(nombre, { bubbles: true, detail: { estudianteId: this._datos.id, ...detalle } }));
  }

  render() {
    const d = this._datos;
    const h = d.historial;
    const estado = d.estado;
    this.innerHTML = html`
      <article class="estudiante estudiante--${estado ?? 'sin-registro'}">
        <header class="estudiante__cabecera">
          ${avatar(d.nombre, d.avatar, 'avatar')}
          <div class="estudiante__identidad">
            <h3 class="estudiante__nombre">${d.nombre}</h3>
            <p class="texto-tenue">${d.edad} años</p>
          </div>
          ${this._editable ? html`<button type="button" class="boton-icono boton-icono--suave" data-accion="baja"
              aria-label="Dar de baja a ${d.nombre}" title="Dar de baja">${iconos.basura}</button>` : ''}
        </header>

        <div class="estudiante__historial">
          <div class="fila-entre">
            <span class="texto-tenue">Asistencia histórica</span>
            <span>
              ${h.enRiesgo ? html`<span class="insignia insignia--peligro insignia--mini">En riesgo</span>` : ''}
              <strong>${formatearPorcentaje(h.porcentaje)}</strong>
            </span>
          </div>
          ${barraProgreso(h.porcentaje, this._umbral)}
          <p class="texto-mini texto-tenue">${plural(h.sesiones, 'clase')} · ${plural(h.ausente, 'falta')} · ${plural(h.tardanza, 'tardanza')}</p>
        </div>

        ${estado === null
          ? html`<p class="estudiante__sin-registro">Sin registro en esta fecha (inscrito después).</p>`
          : html`
            <div class="segmentado" role="radiogroup" aria-label="Asistencia de ${d.nombre}">
              ${ESTADOS.map((e) => html`
                <button type="button" role="radio" class="segmentado__opcion segmentado__opcion--${e}"
                  data-estado="${e}" aria-checked="${e === estado}" ${this._editable ? '' : 'disabled'}>
                  <span aria-hidden="true">${ICONOS_ESTADO[e]}</span> ${ETIQUETAS_ESTADO[e]}
                </button>`)}
            </div>`}

        ${estado === 'licencia' ? html`
          <label class="estudiante__justificacion">
            <span class="texto-mini">Motivo de la licencia</span>
            ${this._editable
              ? html`<textarea rows="2" maxlength="${MAX_JUSTIFICACION}" placeholder="Ej.: Cita médica con certificado"
                  data-campo="justificacion">${d.justificacion}</textarea>`
              : html`<span class="estudiante__motivo">${d.justificacion || '—'}</span>`}
          </label>` : ''}
        <p class="estudiante__error" role="alert"></p>
      </article>`;

    this.querySelectorAll('[data-estado]').forEach((boton) => {
      boton.addEventListener('click', () => {
        if (!this._editable || boton.dataset.estado === this._datos.estado) return;
        this._datos.estado = boton.dataset.estado;
        if (this._datos.estado !== 'licencia') this._datos.justificacion = '';
        this.render();
        this.#emitir('cambio-asistencia', { estado: this._datos.estado, justificacion: this._datos.justificacion });
        if (this._datos.estado === 'licencia') this.querySelector('textarea')?.focus();
      });
    });

    this.querySelector('[data-campo="justificacion"]')?.addEventListener('input', (e) => {
      this._datos.justificacion = e.target.value;
      this.marcarError(null);
      this.#emitir('cambio-asistencia', { estado: this._datos.estado, justificacion: e.target.value });
    });

    this.querySelector('[data-accion="baja"]')?.addEventListener('click', () => {
      this.#emitir('solicitar-baja', { nombre: this._datos.nombre });
    });
  }
}

customElements.define('estudiante-asistencia', EstudianteAsistencia);
