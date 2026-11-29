import { html } from '../util/html.js';
import { anillo, avatar, formatearFecha, formatearPorcentaje, plural } from '../util/formato.js';
import { iconos } from '../util/iconos.js';

/** Controlador de la vista "Panel": KPIs, clases de hoy, cursos y alertas de la institución activa. */
export class PaginaInicio {
  constructor({ listarCursosConResumen, reloj, contexto }) {
    this.listarCursos = listarCursosConResumen;
    this.reloj = reloj;
    this.contexto = contexto;
  }

  async montar(raiz) {
    const datos = await this.listarCursos.ejecutar({ institucionId: this.contexto.activaId });
    const { institucion: inst, cursos, global: g, alertas, clasesDeHoy } = datos;
    const et = inst.etiquetas;
    document.title = `Panel · ${inst.nombre}`;

    raiz.innerHTML = html`
      <section class="encabezado-pagina">
        <div>
          <p class="sobretitulo">${formatearFecha(this.reloj.hoy())} · ${inst.nombreTipo}</p>
          <h1>${inst.nombre}</h1>
          <p class="texto-tenue">Registra la asistencia, detecta a tiempo a los estudiantes en riesgo y exporta reportes. Política: riesgo bajo el ${g.umbralRiesgo}%${inst.politica.tardanzasPorFalta ? ` · ${inst.politica.tardanzasPorFalta} tardanzas = 1 falta` : ''}.</p>
        </div>
      </section>

      <section class="kpis" aria-label="Indicadores generales">
        <article class="kpi">
          <span class="kpi__icono">${iconos.libro}</span>
          <div><p class="kpi__valor">${g.totalCursos}</p><p class="kpi__etiqueta">${et.cursos} activos</p></div>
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

      <section class="panel clases-hoy" aria-labelledby="titulo-hoy">
        <div class="fila-entre">
          <h2 id="titulo-hoy" class="titulo-seccion">${iconos.reloj} Clases de hoy</h2>
          <a class="boton boton--fantasma boton--chico" href="#/horario">Ver horario semanal</a>
        </div>
        ${clasesDeHoy.length === 0
          ? html`<p class="vacio vacio--compacto">No hay clases programadas para hoy según el horario.</p>`
          : html`<ol class="lista-hoy">
              ${clasesDeHoy.map((c) => html`
                <li>
                  <a class="clase-hoy ${c.registrada ? 'clase-hoy--lista' : ''}" href="#/curso/${c.cursoId}">
                    <span class="clase-hoy__hora">${c.inicio}<small>${c.fin}</small></span>
                    <span class="clase-hoy__texto">
                      <strong>${c.curso}${c.paralelo && !c.curso.includes(`"${c.paralelo}"`) ? ` · ${et.curso} ${c.paralelo}` : ''}</strong>
                      <span class="texto-tenue texto-mini">${c.docente}${c.aula ? ` · ${c.aula}` : ''}</span>
                    </span>
                    ${c.registrada
                      ? html`<span class="insignia insignia--exito">${iconos.check} Registrada</span>`
                      : html`<span class="insignia insignia--alerta">Pendiente</span>`}
                  </a>
                </li>`)}
            </ol>`}
      </section>

      <div class="dos-columnas">
        <section aria-labelledby="titulo-cursos">
          <div class="fila-entre">
            <h2 id="titulo-cursos" class="titulo-seccion">${et.cursos}</h2>
            <a class="boton boton--fantasma boton--chico" href="#/estructura?seccion=curso">${iconos.mas} Nuevo ${et.curso.toLowerCase()}</a>
          </div>
          ${cursos.length === 0
            ? html`<div class="panel vacio"><p>Aún no hay ${et.cursos.toLowerCase()} en esta institución.</p><a class="boton boton--primario" href="#/estructura">Configurar estructura</a></div>`
            : html`<div class="grilla-cursos" id="grilla-cursos"></div>`}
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
                        <span class="texto-tenue texto-mini">${a.curso} · ${plural(a.ausencias, 'falta')}</span>
                      </span>
                      <span class="insignia insignia--peligro">${formatearPorcentaje(a.porcentaje)}</span>
                    </a>
                  </li>`)}
              </ul>`}
          <p class="texto-mini texto-tenue">Un estudiante está en riesgo cuando su asistencia acumulada es menor al ${g.umbralRiesgo}% (política de la institución). Las licencias justificadas no penalizan.</p>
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
