import { html } from '../util/html.js';
import { anillo, avatar, barraProgreso, formatearFecha, formatearFechaCorta, formatearPorcentaje, nivel } from '../util/formato.js';
import { iconos } from '../util/iconos.js';
import { mensajeDeError } from '../util/errores.js';
import { notificar } from '../componentes/notificaciones.js';

/** Controlador de la vista "Reporte del curso". */
export class PaginaReporte {
  constructor({ generarReporteCurso, exportarReporteCsv }) {
    this.generarReporte = generarReporteCurso;
    this.exportarCsv = exportarReporteCsv;
    this.soloRiesgo = false;
  }

  async montar(raiz, { id }) {
    this.raiz = raiz;
    this.cursoId = id;
    this.reporte = await this.generarReporte.ejecutar({ cursoId: id });
    this.render();
  }

  render() {
    const { curso, resumen: r, estudiantes, sesiones, umbralRiesgo: u } = this.reporte;
    document.title = `Reporte ${curso.nombre} · Gestor de Asistencias`;
    const cronologicas = sesiones.toReversed().slice(-12);
    const filas = this.soloRiesgo ? estudiantes.filter((e) => e.enRiesgo) : estudiantes;

    this.raiz.innerHTML = html`
      <nav class="migas" aria-label="Ruta">
        <a href="#/">Panel</a><span aria-hidden="true">/</span>
        <a href="#/curso/${curso.id}">${curso.nombre}</a><span aria-hidden="true">/</span><span>Reporte</span>
      </nav>

      <section class="encabezado-pagina encabezado-pagina--acciones">
        <div>
          <p class="sobretitulo">Reporte de asistencia</p>
          <h1>${curso.nombre}${curso.asignatura && curso.paralelo ? html` <span class="titulo-paralelo">${curso.etiquetaCurso} ${curso.paralelo}</span>` : ""}</h1>
          <p class="texto-tenue">${curso.docente} · ${r.sesionesRegistradas} clases registradas${r.ultimaSesion ? ` · última el ${formatearFecha(r.ultimaSesion, { day: 'numeric', month: 'long' })}` : ''}</p>
        </div>
        <div class="fila">
          <a class="boton boton--secundario" href="#/curso/${curso.id}">${iconos.check} Tomar asistencia</a>
          <button type="button" class="boton boton--primario" data-accion="exportar" ${estudiantes.length ? '' : 'disabled'}>${iconos.descargar} Exportar CSV</button>
        </div>
      </section>

      <section class="kpis" aria-label="Indicadores del curso">
        <article class="kpi">
          ${anillo(r.porcentajePromedio, u, 56)}
          <div><p class="kpi__valor">${formatearPorcentaje(r.porcentajePromedio)}</p><p class="kpi__etiqueta">Asistencia promedio</p></div>
        </article>
        <article class="kpi">
          <span class="kpi__icono">${iconos.calendario}</span>
          <div><p class="kpi__valor">${r.sesionesRegistradas}</p><p class="kpi__etiqueta">Clases registradas</p></div>
        </article>
        <article class="kpi ${r.estudiantesEnRiesgo ? 'kpi--peligro' : ''}">
          <span class="kpi__icono">${iconos.alerta}</span>
          <div><p class="kpi__valor">${r.estudiantesEnRiesgo} / ${r.totalEstudiantes}</p><p class="kpi__etiqueta">En riesgo (&lt; ${u}%)</p></div>
        </article>
        <article class="kpi">
          <span class="kpi__icono kpi__icono--exito">${iconos.check}</span>
          <div>
            <p class="kpi__valor kpi__valor--texto">${r.mejorAsistencia ? r.mejorAsistencia.nombre : '—'}</p>
            <p class="kpi__etiqueta">Mejor asistencia ${r.mejorAsistencia ? `(${formatearPorcentaje(r.mejorAsistencia.porcentaje)})` : ''}</p>
          </div>
        </article>
      </section>

      <section class="panel" aria-labelledby="titulo-tendencia">
        <h2 id="titulo-tendencia" class="titulo-seccion">Asistencia por clase</h2>
        ${cronologicas.length === 0
          ? html`<p class="vacio">Aún no hay clases registradas.</p>`
          : html`
            <div class="grafico" role="img" aria-label="Porcentaje de asistencia de las últimas ${cronologicas.length} clases">
              <div class="grafico__umbral" style="--umbral:${u}"><span>${u}%</span></div>
              ${cronologicas.map((s) => html`
                <a class="grafico__columna" href="#/curso/${curso.id}?fecha=${s.fecha}" title="${formatearFecha(s.fecha)}: ${formatearPorcentaje(s.porcentaje)}">
                  <span class="grafico__barra grafico__barra--${nivel(s.porcentaje, u)}" style="height:${s.porcentaje ?? 0}%">
                    <span class="grafico__valor">${s.porcentaje === null ? '—' : Math.round(s.porcentaje)}</span>
                  </span>
                  <span class="grafico__etiqueta">${formatearFechaCorta(s.fecha)}</span>
                </a>`)}
            </div>`}
      </section>

      <section class="panel" aria-labelledby="titulo-tabla">
        <div class="fila-entre">
          <h2 id="titulo-tabla" class="titulo-seccion">Detalle por estudiante</h2>
          <label class="interruptor">
            <input type="checkbox" id="solo-riesgo" ${this.soloRiesgo ? 'checked' : ''}>
            <span>Solo en riesgo</span>
          </label>
        </div>
        <div class="tabla-contenedor">
          <table class="tabla">
            <thead>
              <tr>
                <th scope="col">Estudiante</th>
                <th scope="col" class="num">Clases</th>
                <th scope="col" class="num" title="Presente">P</th>
                <th scope="col" class="num" title="Tardanza">T</th>
                <th scope="col" class="num" title="Ausente">A</th>
                <th scope="col" class="num" title="Licencia">L</th>
                <th scope="col">Asistencia</th>
                <th scope="col">Situación</th>
              </tr>
            </thead>
            <tbody>
              ${filas.length === 0
                ? html`<tr><td colspan="8" class="vacio">No hay estudiantes en riesgo.</td></tr>`
                : filas.map((e) => html`
                  <tr>
                    <th scope="row"><span class="celda-estudiante">${avatar(e.nombre, e.avatar, 'avatar avatar--chico')} ${e.nombre}</span></th>
                    <td class="num">${e.sesiones}</td>
                    <td class="num">${e.presente}</td>
                    <td class="num">${e.tardanza}</td>
                    <td class="num texto-${e.ausente > 2 ? 'peligro' : 'normal'}">${e.ausente}</td>
                    <td class="num">${e.licencia}</td>
                    <td class="celda-barra"><strong>${formatearPorcentaje(e.porcentaje)}</strong>${barraProgreso(e.porcentaje, u)}</td>
                    <td>${e.porcentaje === null
                      ? html`<span class="insignia insignia--neutro">Sin datos</span>`
                      : e.enRiesgo
                        ? html`<span class="insignia insignia--peligro">En riesgo</span>`
                        : html`<span class="insignia insignia--exito">Regular</span>`}</td>
                  </tr>`)}
            </tbody>
          </table>
        </div>
      </section>

      <section class="panel" aria-labelledby="titulo-historial">
        <h2 id="titulo-historial" class="titulo-seccion">Historial de clases</h2>
        ${sesiones.length === 0
          ? html`<p class="vacio">Sin clases registradas.</p>`
          : html`<ul class="historial">
              ${sesiones.map((s) => html`
                <li>
                  <a class="historial__fila" href="#/curso/${curso.id}?fecha=${s.fecha}">
                    <span class="historial__fecha">${formatearFecha(s.fecha)}</span>
                    <span class="historial__conteos texto-mini">
                      <span class="conteo-mini conteo-mini--presente">${s.presente} P</span>
                      <span class="conteo-mini conteo-mini--tardanza">${s.tardanza} T</span>
                      <span class="conteo-mini conteo-mini--ausente">${s.ausente} A</span>
                      <span class="conteo-mini conteo-mini--licencia">${s.licencia} L</span>
                    </span>
                    <strong class="texto-${nivel(s.porcentaje, u)}">${formatearPorcentaje(s.porcentaje)}</strong>
                  </a>
                </li>`)}
            </ul>`}
      </section>`;

    this.raiz.querySelector('#solo-riesgo').addEventListener('change', (e) => {
      this.soloRiesgo = e.target.checked;
      this.render();
    });
    this.raiz.querySelector('[data-accion="exportar"]')?.addEventListener('click', () => this.#exportar());
  }

  async #exportar() {
    try {
      const { nombreArchivo, totalFilas } = await this.exportarCsv.ejecutar({ cursoId: this.cursoId });
      notificar(`Se descargó ${nombreArchivo} (${totalFilas} estudiantes).`, 'exito');
    } catch (error) {
      notificar(mensajeDeError(error), 'error');
    }
  }
}
