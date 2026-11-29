import { html } from '../util/html.js';
import { barraProgreso, formatearFechaCorta, formatearPorcentaje, nivel, portada, resumenHorario } from '../util/formato.js';

/** <curso-card>: tarjeta de curso/paralelo/grupo del panel. Recibe un DTO por la propiedad `datos`. */
class CursoCard extends HTMLElement {
  set datos(valor) {
    this._datos = valor;
    this.render();
  }

  render() {
    const c = this._datos;
    const umbral = Number(this.getAttribute('umbral') ?? 80);
    const subtitulo = [c.asignatura?.sigla, c.programa && c.etapa ? (c.asignatura ? c.etapa : c.programa) : null]
      .filter(Boolean).join(' · ');
    this.innerHTML = html`
      <article class="curso-card">
        <a class="curso-card__imagen" href="#/curso/${c.id}" tabindex="-1" aria-hidden="true">
          ${portada(c)}
          ${c.paralelo ? html`<span class="curso-card__paralelo">${c.etiquetaCurso} ${c.paralelo}</span>` : ''}
        </a>
        <div class="curso-card__cuerpo">
          ${subtitulo ? html`<p class="sobretitulo sobretitulo--chico">${subtitulo}</p>` : ''}
          <h3 class="curso-card__titulo"><a href="#/curso/${c.id}">${c.nombre}</a></h3>
          <p class="texto-tenue">${c.docente}</p>
          <ul class="curso-card__datos">
            <li><strong>${c.totalEstudiantes}</strong>/${c.cupo} estudiantes</li>
            <li><strong>${c.sesionesRegistradas}</strong> clases</li>
            <li>Última: <strong>${c.ultimaSesion ? formatearFechaCorta(c.ultimaSesion) : '—'}</strong></li>
          </ul>
          ${c.horario?.length ? html`<p class="curso-card__horario texto-mini">${resumenHorario(c.horario)}${c.aula ? ` · ${c.aula.nombre}` : ''}</p>` : ''}
          <div class="curso-card__asistencia">
            <div class="fila-entre">
              <span class="texto-tenue">Asistencia promedio</span>
              <strong class="texto-${nivel(c.porcentajePromedio, umbral)}">${formatearPorcentaje(c.porcentajePromedio)}</strong>
            </div>
            ${barraProgreso(c.porcentajePromedio, umbral)}
          </div>
          ${c.estudiantesEnRiesgo > 0
            ? html`<p class="insignia insignia--peligro">${c.estudiantesEnRiesgo} en riesgo</p>`
            : html`<p class="insignia insignia--exito">Sin alertas</p>`}
          <div class="curso-card__acciones">
            <a class="boton boton--primario" href="#/curso/${c.id}">Tomar asistencia</a>
            <a class="boton boton--secundario" href="#/curso/${c.id}/reporte">Reporte</a>
          </div>
        </div>
      </article>`;
  }
}

customElements.define('curso-card', CursoCard);
