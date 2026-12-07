import { html } from '../util/html.js';
import { iconos } from '../util/iconos.js';
import {
  ESTADOS, ETIQUETAS_ESTADO, LETRAS, etiqueta, etiquetaPlanilla, fechaCorta, fechaHora, formatearFecha, nombreMes,
  nivel, pct, plural, resumenHorario,
} from '../util/formato.js';
import { boton, cabecera, franja, vacio } from '../util/ui.js';
import { mensajeDeError } from '../util/errores.js';
import { confirmar } from '../componentes/dialogo.js';
import { notificar } from '../componentes/notificaciones.js';
import { resumirRegistros } from '../../application/consultas/resumenPreliminar.js';

const tipoClase = (t) => (t === 'practica' ? 'Práctica' : 'Teoría');

/** "Clases de hoy" del docente, según su horario. */
export class PaginaHoy {
  constructor({ cu, contexto }) { this.cu = cu; this.contexto = contexto; }

  async montar(raiz) {
    const docente = this.contexto.docente;
    const datos = await this.cu.listarClasesDeHoy.ejecutar({ docenteId: docente?.id });
    this.contexto.migas([{ texto: 'Docencia' }, { texto: 'Clases de hoy' }]);
    document.title = 'Clases de hoy · Registro de Asistencia';

    raiz.innerHTML = html`
      ${cabecera({ titulo: 'Clases de hoy', meta: `${formatearFecha(datos.hoy)} · ${docente?.nombre ?? 'Sin docente'}` })}
      ${datos.planillasObservadas.length ? html`
        <section class="aviso aviso--alerta" aria-label="Planillas observadas">
          ${iconos.alerta}
          <div><strong>Coordinación observó ${plural(datos.planillasObservadas.length, 'planilla')}.</strong>
            ${datos.planillasObservadas.map((p) => html`<p>${p.curso.sigla} ${p.curso.grupo} · ${nombreMes(p.mes)}: “${p.ultimoEvento?.nota ?? ''}”
              <a href="#/planilla/${p.cursoId}?mes=${p.mes}">Revisar planilla</a></p>`)}</div>
        </section>` : ''}
      <section class="panel panel--tabla">
        ${datos.clases.length === 0
          ? vacio('No tienes clases programadas para hoy según tu horario.', boton({ texto: 'Ver mis cursos', href: '#/mis-cursos', variante: 'secundario' }))
          : html`<div class="tabla-scroll"><table class="tabla">
              <thead><tr><th scope="col">Horario</th><th scope="col" class="izq">Curso</th><th scope="col" class="izq">Aula</th><th scope="col">Inscritos</th><th scope="col">Estado</th><th scope="col"><span class="visualmente-oculto">Acción</span></th></tr></thead>
              <tbody>${datos.clases.map((c) => html`<tr>
                <td class="nowrap"><strong>${c.inicio}</strong>–${c.fin}<br><small class="texto-tenue">${tipoClase(c.tipo)}</small></td>
                <th scope="row" class="izq"><span class="curso-celda"><strong>${c.curso.sigla} · ${c.curso.materia}</strong><small>Grupo ${c.curso.grupo} · ${c.curso.carrera}</small></span></th>
                <td class="izq">${c.curso.aula?.nombre ?? '—'}</td>
                <td>${c.inscritos}</td>
                <td>${c.registrada ? etiqueta({ texto: 'Registrada', tono: 'exito' }) : etiqueta({ texto: 'Pendiente', tono: 'alerta' })}</td>
                <td class="der">${boton({ texto: c.registrada ? 'Ver asistencia' : 'Registrar asistencia', href: `#/clase/${c.curso.id}?fecha=${datos.hoy}&inicio=${c.inicio}`, variante: c.registrada ? 'secundario' : 'primario' })}</td>
              </tr>`)}</tbody></table></div>`}
      </section>`;
  }
}

/** "Mis cursos" del docente con su situación y la planilla del mes. */
export class PaginaMisCursos {
  constructor({ cu, contexto }) { this.cu = cu; this.contexto = contexto; }

  async montar(raiz) {
    const docente = this.contexto.docente;
    const { periodo, cursos, mesActual } = await this.cu.listarCursos.ejecutar({ docenteId: docente?.id });
    this.contexto.migas([{ texto: 'Docencia' }, { texto: 'Mis cursos' }]);
    document.title = 'Mis cursos · Registro de Asistencia';
    const umbral = this.contexto.universidad.politica.umbralExamen;

    raiz.innerHTML = html`
      ${cabecera({ titulo: 'Mis cursos', meta: `${docente?.nombre ?? ''} · ${periodo?.nombre ?? 'Sin periodo'}` })}
      ${franja([
        { valor: cursos.length, etiqueta: 'Cursos' },
        { valor: cursos.reduce((n, c) => n + c.inscritos, 0), etiqueta: 'Estudiantes' },
        { valor: cursos.reduce((n, c) => n + c.clasesSinRegistrar, 0), etiqueta: 'Clases sin registrar', tono: cursos.some((c) => c.clasesSinRegistrar) ? 'alerta' : null },
        { valor: cursos.reduce((n, c) => n + c.inhabilitados, 0), etiqueta: `Inhabilitados (< ${umbral} %)`, tono: 'peligro' },
      ])}
      <section class="panel">
        ${cursos.length === 0 ? vacio('No tienes cursos asignados en este periodo.') : html`
        <div class="tabla-scroll"><table class="tabla">
          <thead><tr><th scope="col" class="izq">Curso</th><th scope="col" class="izq">Horario</th><th scope="col">Inscritos</th><th scope="col">Asistencia</th>
            <th scope="col">Inhabilitados</th><th scope="col">Sin registrar</th><th scope="col">Planilla de ${nombreMes(mesActual).split(' ')[0].toLowerCase()}</th><th scope="col"><span class="visualmente-oculto">Acciones</span></th></tr></thead>
          <tbody>${cursos.map((c) => html`<tr>
            <th scope="row" class="izq"><span class="curso-celda"><strong>${c.sigla} · ${c.materia}</strong><small>Grupo ${c.grupo} · ${c.aula?.nombre ?? 'Sin aula'}</small></span></th>
            <td class="izq texto-chico">${resumenHorario(c.horario)}</td>
            <td>${c.inscritos}</td>
            <td class="${nivel(c.porcentajePromedio, umbral) === 'peligro' ? 'texto-peligro' : ''}">${pct(c.porcentajePromedio)}</td>
            <td class="${c.inhabilitados ? 'texto-peligro' : ''}">${c.inhabilitados}</td>
            <td class="${c.clasesSinRegistrar ? 'texto-alerta' : ''}">${c.clasesSinRegistrar}</td>
            <td>${etiquetaPlanilla(c.planillaMes.estado)}</td>
            <td class="der acciones-fila">
              ${boton({ texto: 'Registrar', href: `#/clase/${c.id}`, variante: 'primario' })}
              ${boton({ texto: 'Planilla', href: `#/planilla/${c.id}`, variante: 'secundario' })}
              ${boton({ texto: 'Habilitados', href: `#/habilitados?curso=${c.id}`, variante: 'fantasma' })}
            </td>
          </tr>`)}</tbody></table></div>`}
      </section>`;
  }
}

/** Registro de asistencia de una clase: la tarea diaria del docente. */
export class PaginaRegistro {
  constructor({ cu, contexto, navegar }) {
    this.cu = cu; this.contexto = contexto; this.navegar = navegar;
    this.cambiosSinGuardar = false;
    this.busqueda = '';
  }

  async montar(raiz, { id, consulta }) {
    this.raiz = raiz;
    this.cursoId = id;
    this.#escuchar();
    try {
      await this.cargar(consulta.fecha, consulta.inicio);
    } catch (error) {
      if (error.campo !== 'fecha' || !consulta.fecha) throw error;
      notificar(error.message, 'error');
      await this.cargar();
    }
  }

  async puedeSalir() {
    if (!this.cambiosSinGuardar) return true;
    return confirmar({ titulo: 'Cambios sin guardar', mensaje: 'Marcaste asistencia que todavía no guardaste. ¿Salir y descartar los cambios?', textoConfirmar: 'Descartar y salir', peligro: true });
  }

  async cargar(fecha = null, inicio = null) {
    this.hoja = await this.cu.obtenerHojaAsistencia.ejecutar({ cursoId: this.cursoId, fecha, inicio });
    this.cambiosSinGuardar = false;
    this.render();
  }

  render() {
    const h = this.hoja;
    const c = h.curso;
    const esDocente = this.contexto.rol === 'docente';
    this.contexto.migas(esDocente
      ? [{ texto: 'Mis cursos', href: '#/mis-cursos' }, { texto: `${c.sigla} · ${c.grupo}` }, { texto: 'Registro' }]
      : [{ texto: 'Planillas', href: '#/planillas' }, { texto: `${c.sigla} · ${c.grupo}` }, { texto: 'Registro' }]);
    document.title = `Asistencia ${c.sigla} ${c.grupo} · Registro de Asistencia`;
    const umbral = h.politica.umbralExamen;

    this.raiz.innerHTML = html`
      ${cabecera({
        titulo: `${c.sigla} · ${c.materia}`,
        meta: `Grupo ${c.grupo} · ${c.docente.nombre} · ${c.aula?.nombre ?? 'Sin aula'} · ${resumenHorario(c.horario)}`,
        acciones: html`${boton({ texto: 'Planilla del mes', icono: 'documento', href: `#/planilla/${c.id}?mes=${h.planilla.mes}` })}
          ${boton({ texto: 'Habilitados', icono: 'habilitado', href: `#/habilitados?curso=${c.id}` })}`,
      })}

      <section class="barra-clase panel">
        <label class="campo campo--en-linea"><span>Clase</span>
          <select id="selector-clase">${h.clasesRecientes.map((x) => html`<option value="${x.fecha}|${x.inicio}" ${x.fecha === h.fecha && x.inicio === h.inicio ? 'selected' : ''}>
            ${fechaCorta(x.fecha)} · ${x.inicio}–${x.fin} · ${tipoClase(x.tipo)}${x.registrada ? ' · registrada' : ' · pendiente'}</option>`)}</select>
        </label>
        <div class="barra-clase__estado">
          ${h.estado === 'registrada' ? etiqueta({ texto: `Registrada ${fechaHora(h.registradaEn)}`, tono: 'exito' }) : etiqueta({ texto: 'Sin registrar', tono: 'alerta' })}
          <span class="texto-tenue texto-chico">Planilla de ${nombreMes(h.planilla.mes).toLowerCase()}: </span>${etiquetaPlanilla(h.planilla.estado)}
        </div>
        <dl class="conteos" id="conteos" aria-live="polite"></dl>
      </section>

      ${h.editable ? '' : html`<p class="aviso">${iconos.candado}<span>La planilla de ${nombreMes(h.planilla.mes).toLowerCase()} está <strong>${h.planilla.estado === 'validada' ? 'validada' : 'enviada a coordinación'}</strong>: la asistencia de este mes ya no se puede modificar.</span></p>`}

      <section class="panel panel--tabla">
        <div class="tabla-herramientas">
          <label class="buscador">${iconos.buscar}<input type="search" id="buscar" placeholder="Buscar por nombre o código" value="${this.busqueda}" aria-label="Buscar estudiante"></label>
          ${h.editable ? boton({ texto: 'Todos presentes', icono: 'check', accion: 'todos-presentes', variante: 'fantasma' }) : ''}
          <span class="texto-tenue texto-chico">${plural(h.estudiantes.length, 'inscrito')} · ${formatearFecha(h.fecha)}, ${h.inicio}–${h.fin}</span>
        </div>
        <div class="tabla-scroll"><table class="tabla tabla--registro">
          <thead><tr><th scope="col">N.º</th><th scope="col" class="izq">Código</th><th scope="col" class="izq">Apellidos y nombres</th>
            <th scope="col">Acumulado</th><th scope="col">Asistencia</th><th scope="col" class="izq">Motivo de la licencia</th></tr></thead>
          <tbody id="filas">${h.estudiantes.map((e, i) => this.#fila(e, i, umbral))}</tbody>
        </table></div>
      </section>

      ${h.editable ? html`
        <div class="barra-guardar no-imprimir">
          <p id="indicador" class="texto-tenue"></p>
          ${boton({ texto: h.estado === 'registrada' ? 'Guardar cambios' : 'Registrar asistencia', icono: 'check', accion: 'guardar', variante: 'primario' })}
        </div>` : ''}`;

    this.#actualizarConteos();
    this.#filtrar();
  }

  #fila(e, i, umbral) {
    const editable = this.hoja.editable;
    return html`<tr data-id="${e.id}">
      <td>${i + 1}</td>
      <td class="izq codigo">${e.codigo}</td>
      <th scope="row" class="izq">${e.nombre}</th>
      <td class="${e.historial.porcentaje !== null && e.historial.porcentaje < umbral ? 'texto-peligro' : ''}">${pct(e.historial.porcentaje)}</td>
      <td><div class="segmento" role="radiogroup" aria-label="Asistencia de ${e.nombre}">
        ${ESTADOS.map((est) => html`<button type="button" role="radio" class="segmento__opcion segmento__opcion--${est}" data-estado="${est}"
          aria-checked="${e.estado === est}" title="${ETIQUETAS_ESTADO[est]}" aria-label="${ETIQUETAS_ESTADO[est]}" ${editable ? '' : 'disabled'}>${LETRAS[est]}</button>`)}
      </div></td>
      <td class="izq">${e.estado === 'licencia'
        ? (editable
          ? html`<input class="motivo" type="text" maxlength="200" value="${e.justificacion}" placeholder="Ej.: certificado médico" aria-label="Motivo de la licencia de ${e.nombre}"><small class="error-fila" role="alert"></small>`
          : html`<span class="texto-tenue">${e.justificacion}</span>`)
        : ''}</td>
    </tr>`;
  }

  #actualizarConteos() {
    const r = resumirRegistros(this.hoja.estudiantes, this.hoja.politica);
    this.raiz.querySelector('#conteos').innerHTML = html`
      ${ESTADOS.map((e) => html`<div class="conteo conteo--${e}"><dt>${ETIQUETAS_ESTADO[e]}</dt><dd>${r[e]}</dd></div>`)}
      <div class="conteo"><dt>Asistencia</dt><dd>${pct(r.porcentaje)}</dd></div>`;
    const indicador = this.raiz.querySelector('#indicador');
    if (indicador) indicador.textContent = this.cambiosSinGuardar ? 'Hay cambios sin guardar.' : 'Todos inician como presentes: marca solo las excepciones.';
  }

  #filtrar() {
    const q = this.busqueda.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    this.raiz.querySelectorAll('#filas tr').forEach((tr) => {
      const e = this.hoja.estudiantes.find((x) => x.id === tr.dataset.id);
      tr.hidden = Boolean(q) && !`${e.codigo} ${e.nombre}`.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(q);
    });
  }

  #escuchar() {
    this.raiz.addEventListener('click', async (ev) => {
      const opcion = ev.target.closest('[data-estado]');
      if (opcion && !opcion.disabled) {
        const tr = opcion.closest('tr');
        const e = this.hoja.estudiantes.find((x) => x.id === tr.dataset.id);
        if (e.estado === opcion.dataset.estado) return;
        e.estado = opcion.dataset.estado;
        if (e.estado !== 'licencia') e.justificacion = '';
        const indice = this.hoja.estudiantes.indexOf(e);
        tr.outerHTML = this.#fila(e, indice, this.hoja.politica.umbralExamen).toString();
        this.cambiosSinGuardar = true;
        this.#actualizarConteos();
        if (e.estado === 'licencia') this.raiz.querySelector(`tr[data-id="${e.id}"] .motivo`)?.focus();
        else this.raiz.querySelector(`tr[data-id="${e.id}"] [data-estado="${e.estado}"]`)?.focus();
        return;
      }
      const accion = ev.target.closest('[data-accion]')?.dataset.accion;
      if (accion === 'todos-presentes') {
        this.hoja.estudiantes.forEach((e) => { e.estado = 'presente'; e.justificacion = ''; });
        this.cambiosSinGuardar = true;
        this.render();
      } else if (accion === 'guardar') {
        await this.#guardar(ev.target.closest('button'));
      }
    });
    this.raiz.addEventListener('input', (ev) => {
      if (ev.target.id === 'buscar') { this.busqueda = ev.target.value; this.#filtrar(); return; }
      if (ev.target.classList.contains('motivo')) {
        const e = this.hoja.estudiantes.find((x) => x.id === ev.target.closest('tr').dataset.id);
        e.justificacion = ev.target.value;
        ev.target.closest('tr').classList.remove('fila--error');
        this.cambiosSinGuardar = true;
        this.#actualizarConteos();
      }
    });
    this.raiz.addEventListener('change', async (ev) => {
      if (ev.target.id !== 'selector-clase') return;
      const [fecha, inicio] = ev.target.value.split('|');
      if (!(await this.puedeSalir())) { ev.target.value = `${this.hoja.fecha}|${this.hoja.inicio}`; return; }
      this.cambiosSinGuardar = false;
      this.navegar(`#/clase/${this.cursoId}?fecha=${fecha}&inicio=${inicio}`);
    });
  }

  async #guardar(btn) {
    btn.disabled = true;
    this.raiz.querySelectorAll('.fila--error').forEach((tr) => tr.classList.remove('fila--error'));
    try {
      const r = await this.cu.guardarAsistencia.ejecutar({
        cursoId: this.cursoId, fecha: this.hoja.fecha, inicio: this.hoja.inicio,
        registros: this.hoja.estudiantes.map((e) => ({ estudianteId: e.id, estado: e.estado, justificacion: e.justificacion })),
      });
      notificar(`Asistencia registrada: ${r.conteo.presente} presentes, ${r.conteo.ausente} ausentes.`, 'exito');
      await this.cargar(this.hoja.fecha, this.hoja.inicio);
    } catch (error) {
      btn.disabled = false;
      const ids = error.detalles?.estudiantes ?? [];
      ids.forEach((id) => {
        const tr = this.raiz.querySelector(`tr[data-id="${id}"]`);
        tr?.classList.add('fila--error');
        const msg = tr?.querySelector('.error-fila');
        if (msg) msg.textContent = 'Escribe el motivo (mínimo 5 caracteres).';
      });
      this.raiz.querySelector(`tr[data-id="${ids[0]}"] .motivo`)?.focus();
      notificar(mensajeDeError(error), 'error');
    }
  }
}
