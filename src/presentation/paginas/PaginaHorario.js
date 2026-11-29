import { html } from '../util/html.js';
import { iconos } from '../util/iconos.js';
import { formatearFecha } from '../util/formato.js';

const TONOS = [235, 160, 28, 330, 195, 275, 95, 5];
const PASO = 15; // minutos por fila de la grilla
const aMin = (h) => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };

/** Reparte en carriles los bloques simultáneos de un mismo día para que no se tapen. */
function asignarCarriles(bloques) {
  const porDia = Map.groupBy(bloques, (b) => b.dia);
  const resultado = new Map();
  for (const delDia of porDia.values()) {
    // Un "grupo" son bloques encadenados por superposición; cada grupo reparte su ancho.
    let grupo = [];
    let finGrupo = -1;
    let finCarril = [];
    const cerrarGrupo = () => {
      grupo.forEach((b) => resultado.set(b, { carril: resultado.get(b), carriles: finCarril.length }));
      grupo = [];
      finCarril = [];
    };
    for (const b of delDia.toSorted((a, c) => a.minutoInicio - c.minutoInicio)) {
      if (b.minutoInicio >= finGrupo) cerrarGrupo();
      let carril = finCarril.findIndex((fin) => fin <= b.minutoInicio);
      if (carril === -1) carril = finCarril.length;
      finCarril[carril] = b.minutoFin;
      finGrupo = Math.max(finGrupo, b.minutoFin);
      resultado.set(b, carril);
      grupo.push(b);
    }
    cerrarGrupo();
  }
  return resultado;
}

/** Controlador de la vista "Horario semanal" de la institución activa. */
export class PaginaHorario {
  constructor({ obtenerHorario, contexto }) {
    this.obtenerHorario = obtenerHorario;
    this.contexto = contexto;
    this.filtro = { aula: '', docente: '' };
  }

  async montar(raiz, { consulta }) {
    this.raiz = raiz;
    await this.cargar(consulta.periodo ?? null);
  }

  async cargar(periodoId) {
    this.datos = await this.obtenerHorario.ejecutar({ institucionId: this.contexto.activaId, periodoId });
    this.render();
  }

  #visible(b) {
    return (!this.filtro.aula || b.aulaId === this.filtro.aula) && (!this.filtro.docente || b.docente === this.filtro.docente);
  }

  render() {
    const d = this.datos;
    const et = d.institucion.etiquetas;
    const desde = aMin(d.desde);
    const hasta = aMin(d.hasta);
    const filas = (hasta - desde) / PASO;
    const horas = Array.from({ length: (hasta - desde) / 60 + 1 }, (_, i) => desde + i * 60);
    const visibles = d.bloques.filter((b) => this.#visible(b));
    const carriles = asignarCarriles(visibles);
    document.title = `Horario · ${d.institucion.nombre}`;

    this.raiz.innerHTML = html`
      <section class="encabezado-pagina encabezado-pagina--acciones">
        <div>
          <p class="sobretitulo">${d.institucion.nombre}</p>
          <h1>Horario semanal</h1>
          <p class="texto-tenue">${d.periodo ? `${d.periodo.nombre}: del ${formatearFecha(d.periodo.inicio, { day: 'numeric', month: 'long' })} al ${formatearFecha(d.periodo.fin, { day: 'numeric', month: 'long', year: 'numeric' })}` : 'Sin periodo registrado'} · ${d.bloques.length} bloques de clase</p>
        </div>
        <a class="boton boton--secundario" href="#/estructura?seccion=curso">${iconos.lapiz} Editar horarios</a>
      </section>

      <section class="panel filtros-horario" aria-label="Filtros del horario">
        <label class="campo campo--en-linea"><span>${et.periodo}</span>
          <select id="f-periodo">${d.periodos.map((p) => html`<option value="${p.id}" ${p.id === d.periodo?.id ? 'selected' : ''}>${p.nombre}</option>`)}</select>
        </label>
        <label class="campo campo--en-linea"><span>Aula</span>
          <select id="f-aula"><option value="">Todas</option>${d.aulas.map((a) => html`<option value="${a.id}" ${a.id === this.filtro.aula ? 'selected' : ''}>${a.nombre}</option>`)}</select>
        </label>
        <label class="campo campo--en-linea"><span>${et.docente}</span>
          <select id="f-docente"><option value="">Todos</option>${d.docentes.map((x) => html`<option value="${x}" ${x === this.filtro.docente ? 'selected' : ''}>${x}</option>`)}</select>
        </label>
        <p class="texto-mini texto-tenue" aria-live="polite">${visibles.length} de ${d.bloques.length} bloques</p>
      </section>

      ${d.cursosSinHorario.length ? html`<p class="aviso">${iconos.alerta} Sin horario asignado: ${d.cursosSinHorario.map((c) => c.nombre).join(', ')}.</p>` : ''}

      <section class="panel horario-panel" aria-label="Grilla del horario semanal">
        <div class="horario-desplazable">
          <div class="horario" style="--dias:${d.dias.length};--filas:${filas}">
            <div class="horario__esquina" aria-hidden="true"></div>
            ${d.dias.map((dia) => html`<div class="horario__dia ${dia.numero === d.hoyDia ? 'horario__dia--hoy' : ''}" style="grid-column:${dia.numero + 1}">
              ${dia.nombre}${dia.numero === d.hoyDia ? html` <span class="insignia insignia--mini insignia--primario">Hoy</span>` : ''}</div>`)}
            ${d.dias.map((dia) => html`<div class="horario__columna ${dia.numero === d.hoyDia ? 'horario__columna--hoy' : ''}" style="grid-column:${dia.numero + 1}" aria-hidden="true"></div>`)}
            ${horas.slice(0, -1).map((m) => html`<div class="horario__hora" style="grid-row:${2 + (m - desde) / PASO} / span 4">${String(m / 60).padStart(2, '0')}:00</div>`)}
            ${visibles.map((b) => html`
              <a class="bloque" href="#/curso/${b.cursoId}"
                style="grid-column:${b.dia + 1};grid-row:${2 + (b.minutoInicio - desde) / PASO} / ${2 + (b.minutoFin - desde) / PASO};--tono:${TONOS[b.color]};--carril:${carriles.get(b).carril};--carriles:${carriles.get(b).carriles}">
                <span class="bloque__hora">${b.inicio}–${b.fin}</span>
                <strong class="bloque__titulo">${b.sigla ?? b.curso}</strong>
                <span class="bloque__detalle">${b.sigla ? `${b.curso} · ` : ''}${b.paralelo ? `${et.curso} ${b.paralelo}` : ''}</span>
                <span class="bloque__detalle">${b.aula ?? 'Sin aula'} · ${b.docente}</span>
              </a>`)}
          </div>
        </div>

        <ol class="agenda" aria-label="Horario por día">
          ${d.dias.map((dia) => {
            const delDia = visibles.filter((b) => b.dia === dia.numero).sort((a, b) => a.minutoInicio - b.minutoInicio);
            return html`<li class="agenda__dia ${dia.numero === d.hoyDia ? 'agenda__dia--hoy' : ''}">
              <h3>${dia.nombre}${dia.numero === d.hoyDia ? ' · hoy' : ''}</h3>
              ${delDia.length === 0 ? html`<p class="texto-tenue texto-mini">Sin clases</p>` : html`<ul>
                ${delDia.map((b) => html`<li><a class="agenda__clase" href="#/curso/${b.cursoId}" style="--tono:${TONOS[b.color]}">
                  <span class="agenda__hora">${b.inicio}<small>${b.fin}</small></span>
                  <span><strong>${b.curso}</strong><small class="texto-tenue">${b.paralelo ? `${et.curso} ${b.paralelo} · ` : ''}${b.aula ?? 'Sin aula'} · ${b.docente}</small></span>
                </a></li>`)}
              </ul>`}
            </li>`;
          })}
        </ol>
      </section>`;

    this.raiz.querySelector('#f-periodo')?.addEventListener('change', (e) => this.cargar(e.target.value));
    this.raiz.querySelector('#f-aula').addEventListener('change', (e) => { this.filtro.aula = e.target.value; this.render(); });
    this.raiz.querySelector('#f-docente').addEventListener('change', (e) => { this.filtro.docente = e.target.value; this.render(); });
  }
}
