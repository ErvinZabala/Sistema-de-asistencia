import { html } from '../util/html.js';
import { anillo, avatar, formatearFecha, formatearPorcentaje, plural } from '../util/formato.js';
import { iconos } from '../util/iconos.js';

/** Controlador de la vista "Panel": solo conoce el caso de uso que le inyectan. */
export class PaginaInicio {
  constructor({ listarCursosConResumen, reloj }) {
    this.listarCursos = listarCursosConResumen;
    this.reloj = reloj;
  }

  async montar(raiz) {
    const { cursos, global: g, alertas } = await this.listarCursos.ejecutar();
    document.title = 'Panel · Gestor de Asistencias';

    raiz.innerHTML = html`
      <section class="encabezado-pagina">
        <div>
          <p class="sobretitulo">${formatearFecha(this.reloj.hoy())}</p>
          <h1>Panel de asistencia</h1>
          <p class="texto-tenue">Registra la asistencia de tus clases, detecta a tiempo a los estudiantes en riesgo y exporta reportes.</p>
        </div>
      </section>

      <section class="kpis" aria-label="Indicadores generales">
        <article class="kpi">
          <span class="kpi__icono">${iconos.libro}</span>
          <div><p class="kpi__valor">${g.totalCursos}</p><p class="kpi__etiqueta">Cursos activos</p></div>
        </article>
        <article class="kpi">
          <span class="kpi__icono">${iconos.usuarios}</span>
          <div><p class="kpi__valor">${g.totalEstudiantes}</p><p class="kpi__etiqueta">Estudiantes</p></div>
        </article>
        <article class="kpi">
          ${anillo(g.porcentajePromedio, g.umbralRiesgo, 56)}
          <div><p class="kpi__valor">${formatearPorcentaje(g.porcentajePromedio)}</p><p class="kpi__etiqueta">Asistencia promedio</p></div>
        </article>
        <article class="kpi ${g.estudiantesEnRiesgo ? 'kpi--peligro' : ''}">
          <span class="kpi__icono">${iconos.alerta}</span>
          <div><p class="kpi__valor">${g.estudiantesEnRiesgo}</p><p class="kpi__etiqueta">En riesgo (&lt; ${g.umbralRiesgo}%)</p></div>
        </article>
      </section>

      <div class="dos-columnas">
        <section aria-labelledby="titulo-cursos">
          <h2 id="titulo-cursos" class="titulo-seccion">Mis cursos</h2>
          <div class="grilla-cursos" id="grilla-cursos"></div>
        </section>

        <aside class="panel" aria-labelledby="titulo-alertas">
          <h2 id="titulo-alertas" class="titulo-seccion">${iconos.alerta} Alertas de asistencia</h2>
          ${alertas.length === 0
            ? html`<p class="vacio">Ningún estudiante por debajo del ${g.umbralRiesgo}%. ¡Buen trabajo!</p>`
            : html`<ul class="lista-alertas">
                ${alertas.map((a) => html`
                  <li>
                    <a class="alerta" href="#/curso/${a.cursoId}/reporte">
                      ${avatar(a.nombre, a.avatar, 'avatar avatar--chico')}
                      <span class="alerta__texto">
                        <strong>${a.nombre}</strong>
                        <span class="texto-tenue texto-mini">${a.curso} · ${plural(a.ausencias, "falta")}</span>
                      </span>
                      <span class="insignia insignia--peligro">${formatearPorcentaje(a.porcentaje)}</span>
                    </a>
                  </li>`)}
              </ul>`}
          <p class="texto-mini texto-tenue">Un estudiante está en riesgo cuando su asistencia acumulada es menor al ${g.umbralRiesgo}%. Las licencias justificadas no penalizan.</p>
        </aside>
      </div>`;

    const grilla = raiz.querySelector('#grilla-cursos');
    cursos.forEach((c) => {
      const tarjeta = document.createElement('curso-card');
      tarjeta.setAttribute('umbral', g.umbralRiesgo);
      tarjeta.datos = c;
      grilla.append(tarjeta);
    });
  }
}
