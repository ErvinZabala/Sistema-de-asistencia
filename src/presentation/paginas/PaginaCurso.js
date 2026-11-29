import { html, rutaImagen } from '../util/html.js';
import { anillo, ETIQUETAS_ESTADO, formatearFecha, formatearHora, formatearPorcentaje, portada, resumenHorario } from '../util/formato.js';
import { abrirGestorHorario } from '../componentes/gestorHorario.js';
import { movimientoReducido } from '../util/movimiento.js';
import { iconos } from '../util/iconos.js';
import { mensajeDeError } from '../util/errores.js';
import { abrirDialogo, confirmar } from '../componentes/dialogo.js';
import { notificar } from '../componentes/notificaciones.js';
import { resumirRegistros } from '../../application/consultas/resumenPreliminar.js';

const ESTADO_SESION = {
  nueva: { texto: 'Sin registrar', clase: 'neutro' },
  borrador: { texto: 'En edición', clase: 'alerta' },
  guardada: { texto: 'Guardada', clase: 'exito' },
};

/** Controlador de la vista "Tomar asistencia" de un curso. */
export class PaginaCurso {
  constructor({
    obtenerSesionAsistencia, guardarAsistencia, reabrirSesion, agregarEstudiante, eliminarEstudiante,
    obtenerEstructura, agregarBloqueHorario, quitarBloqueHorario, avatares, navegar,
  }) {
    this.casos = {
      obtenerSesionAsistencia, guardarAsistencia, reabrirSesion, agregarEstudiante, eliminarEstudiante,
      obtenerEstructura, agregarBloqueHorario, quitarBloqueHorario,
    };
    this.avatares = avatares;
    this.navegar = navegar;
    this.filtro = { texto: '', estado: 'todos' };
  }

  async montar(raiz, { id, consulta }) {
    this.raiz = raiz;
    this.cursoId = id;
    this.#escucharTarjetas();
    try {
      await this.cargar(consulta.fecha);
    } catch (error) {
      if (error.name !== 'ErrorValidacion' || error.campo !== 'fecha') throw error;
      notificar(error.message, 'error');
      await this.cargar();
    }
  }

  /** ¿Se puede abandonar la página? (el router lo consulta antes de navegar). */
  async puedeSalir() {
    if (!this.cambiosSinGuardar) return true;
    return confirmar({
      titulo: 'Cambios sin guardar',
      mensaje: 'Marcaste asistencia que todavía no guardaste. ¿Quieres salir y descartar esos cambios?',
      textoConfirmar: 'Descartar y salir',
      peligro: true,
    });
  }

  async cargar(fecha, { conservarCambios = false } = {}) {
    const anteriores = conservarCambios ? new Map(this.vista.estudiantes.map((e) => [e.id, e])) : null;
    this.vista = await this.casos.obtenerSesionAsistencia.ejecutar({ cursoId: this.cursoId, fecha });
    if (anteriores && this.vista.editable) {
      this.vista.estudiantes.forEach((e) => {
        const previo = anteriores.get(e.id);
        if (previo) Object.assign(e, { estado: previo.estado, justificacion: previo.justificacion });
      });
    } else {
      this.cambiosSinGuardar = false;
    }
    this.render();
  }

  render() {
    const v = this.vista;
    const estadoSesion = ESTADO_SESION[v.estado];
    const contexto = [v.curso.asignatura?.sigla, v.curso.programa, v.curso.asignatura ? v.curso.etapa : null].filter(Boolean).join(' · ');
    document.title = `${v.curso.nombre} · Gestor de Asistencias`;

    this.raiz.innerHTML = html`
      <nav class="migas" aria-label="Ruta"><a href="#/">Panel</a><span aria-hidden="true">/</span><span>${v.curso.nombre}</span></nav>

      <section class="cabecera-curso">
        <span class="cabecera-curso__imagen">${portada(v.curso)}</span>
        <div class="cabecera-curso__texto">
          <h1>${v.curso.nombre}${v.curso.asignatura && v.curso.paralelo ? html` <span class="titulo-paralelo">${v.curso.etiquetaCurso} ${v.curso.paralelo}</span>` : ''}</h1>
          <p class="texto-tenue">${contexto ? `${contexto} · ` : ''}${v.curso.docente} · ${v.curso.totalEstudiantes}/${v.curso.cupo} estudiantes${v.curso.aula ? ` · ${v.curso.aula.nombre}` : ''}</p>
          <p class="texto-mini texto-tenue cabecera-curso__horario">${iconos.reloj} ${resumenHorario(v.curso.horario)}</p>
        </div>
        <div class="cabecera-curso__acciones">
          <a class="boton boton--secundario" href="#/curso/${v.curso.id}/reporte">${iconos.grafico} Reporte</a>
          ${v.curso.institucionId ? html`<button type="button" class="boton boton--secundario" data-accion="horario">${iconos.calendario} Horario</button>` : ''}
          <button type="button" class="boton boton--secundario" data-accion="agregar">${iconos.mas} Estudiante</button>
        </div>
      </section>

      <section class="barra-herramientas panel">
        <div class="campo-fecha">
          <label for="fecha-sesion">${iconos.calendario} Fecha de clase</label>
          <div class="fila">
            <input type="date" id="fecha-sesion" value="${v.fecha}" max="${v.fechaMaxima}" ${v.fechaMinima ? html`min="${v.fechaMinima}"` : ''}>
            ${v.fecha !== v.hoy && v.hoy <= v.fechaMaxima ? html`<button type="button" class="boton boton--fantasma" data-accion="hoy">Hoy</button>` : ''}
          </div>
          <p class="texto-mini texto-tenue">${formatearFecha(v.fecha)}${v.curso.periodo ? ` · ${v.curso.periodo.nombre}` : ''}</p>
          ${!v.hayClase ? html`<p class="texto-mini texto-alerta">${iconos.alerta} Según el horario no hay clase este día.</p>` : ''}
        </div>
        <div class="estado-sesion">
          <span class="insignia insignia--${estadoSesion.clase}">${v.estado === 'guardada' ? iconos.candado : ''} ${estadoSesion.texto}</span>
          ${v.cerradaEn ? html`<span class="texto-mini texto-tenue">a las ${formatearHora(v.cerradaEn)}</span>` : ''}
        </div>
        <div class="resumen-vivo" id="resumen-vivo" aria-live="polite"></div>
      </section>

      <section class="filtros" aria-label="Filtros">
        <label class="buscador">
          ${iconos.buscar}
          <input type="search" id="buscar" placeholder="Buscar estudiante…" value="${this.filtro.texto}" aria-label="Buscar estudiante">
        </label>
        <div class="chips" role="group" aria-label="Filtrar por estado">
          ${['todos', 'presente', 'tardanza', 'ausente', 'licencia'].map((e) => html`
            <button type="button" class="chip ${this.filtro.estado === e ? 'chip--activo' : ''}" data-filtro="${e}" aria-pressed="${this.filtro.estado === e}">
              ${e === 'todos' ? 'Todos' : ETIQUETAS_ESTADO[e]} <span class="chip__contador" data-contador="${e}"></span>
            </button>`)}
        </div>
        ${v.editable ? html`<button type="button" class="boton boton--fantasma" data-accion="todos-presentes">${iconos.check} Todos presentes</button>` : ''}
      </section>

      ${v.estudiantes.length === 0
        ? html`<div class="vacio panel"><p>Este curso aún no tiene estudiantes.</p><button type="button" class="boton boton--primario" data-accion="agregar">${iconos.mas} Agregar el primero</button></div>`
        : html`<div class="grilla-estudiantes" id="grilla-estudiantes"></div>
               <p class="vacio" id="sin-resultados" hidden>Ningún estudiante coincide con el filtro.</p>`}

      <div class="barra-acciones">
        <div class="barra-acciones__contenido">
          <p class="barra-acciones__estado" id="indicador-cambios"></p>
          ${v.editable
            ? html`<button type="button" class="boton boton--primario boton--grande" data-accion="guardar" ${v.estudiantes.length ? '' : 'disabled'}>${iconos.check} Guardar asistencia</button>`
            : html`<button type="button" class="boton boton--secundario boton--grande" data-accion="editar">${iconos.lapiz} Editar asistencia</button>`}
        </div>
      </div>`;

    const grilla = this.raiz.querySelector('#grilla-estudiantes');
    v.estudiantes.forEach((e) => {
      const tarjeta = document.createElement('estudiante-asistencia');
      tarjeta.configurar({ datos: e, editable: v.editable, umbral: v.umbralRiesgo });
      grilla.append(tarjeta);
    });

    this.#conectarEventos();
    this.#actualizarResumen();
    this.#aplicarFiltro();
  }

  #conectarEventos() {
    const r = this.raiz;
    r.querySelector('#fecha-sesion').addEventListener('change', (e) => {
      if (e.target.value) this.navegar(`#/curso/${this.cursoId}?fecha=${e.target.value}`);
    });
    r.querySelector('[data-accion="hoy"]')?.addEventListener('click', () => this.navegar(`#/curso/${this.cursoId}?fecha=${this.vista.hoy}`));
    r.querySelector('[data-accion="horario"]')?.addEventListener('click', () => this.#gestionarHorario());
    r.querySelectorAll('[data-accion="agregar"]').forEach((b) => b.addEventListener('click', () => this.#dialogoAgregar()));
    r.querySelector('[data-accion="guardar"]')?.addEventListener('click', (e) => this.#guardar(e.currentTarget));
    r.querySelector('[data-accion="editar"]')?.addEventListener('click', () => this.#reabrir());
    r.querySelector('[data-accion="todos-presentes"]')?.addEventListener('click', () => this.#marcarTodos('presente'));

    r.querySelector('#buscar').addEventListener('input', (e) => {
      this.filtro.texto = e.target.value;
      this.#aplicarFiltro();
    });
    r.querySelectorAll('[data-filtro]').forEach((b) => b.addEventListener('click', () => {
      this.filtro.estado = b.dataset.filtro;
      r.querySelectorAll('[data-filtro]').forEach((x) => {
        const activo = x === b;
        x.classList.toggle('chip--activo', activo);
        x.setAttribute('aria-pressed', activo);
      });
      this.#aplicarFiltro();
    }));
  }

  async #gestionarHorario() {
    try {
      const { aulas } = await this.casos.obtenerEstructura.ejecutar({ institucionId: this.vista.curso.institucionId });
      const cambio = await abrirGestorHorario({ curso: this.vista.curso, aulas, ...this.casos });
      if (cambio) {
        await this.cargar(this.vista.fecha, { conservarCambios: true });
        notificar('Horario actualizado.', 'exito');
      }
    } catch (error) {
      notificar(mensajeDeError(error), 'error');
    }
  }

  /** Eventos delegados de las tarjetas: se registran una sola vez por montaje. */
  #escucharTarjetas() {
    this.raiz.addEventListener('cambio-asistencia', (e) => {
      const est = this.vista.estudiantes.find((x) => x.id === e.detail.estudianteId);
      Object.assign(est, { estado: e.detail.estado, justificacion: e.detail.justificacion });
      this.cambiosSinGuardar = true;
      this.#actualizarResumen();
      this.#aplicarFiltro();
    });
    this.raiz.addEventListener('solicitar-baja', (e) => this.#darDeBaja(e.detail));
  }

  #actualizarResumen() {
    const res = resumirRegistros(this.vista.estudiantes, this.vista.politica);
    const caja = this.raiz.querySelector('#resumen-vivo');
    caja.innerHTML = html`
      ${anillo(res.porcentaje, this.vista.umbralRiesgo, 52)}
      <dl class="resumen-vivo__conteos">
        ${['presente', 'tardanza', 'ausente', 'licencia'].map((e) => html`
          <div class="conteo conteo--${e}"><dt>${ETIQUETAS_ESTADO[e]}</dt><dd>${res[e]}</dd></div>`)}
      </dl>`;
    this.raiz.querySelector('[data-contador="todos"]').textContent = this.vista.estudiantes.length;
    ['presente', 'tardanza', 'ausente', 'licencia'].forEach((e) => {
      this.raiz.querySelector(`[data-contador="${e}"]`).textContent = res[e];
    });
    const indicador = this.raiz.querySelector('#indicador-cambios');
    if (!this.vista.editable) {
      indicador.innerHTML = html`${iconos.candado} Asistencia guardada · ${formatearPorcentaje(res.porcentaje)} de asistencia`;
    } else if (this.cambiosSinGuardar) {
      indicador.innerHTML = html`<span class="punto punto--alerta"></span> Cambios sin guardar`;
    } else {
      indicador.textContent = this.vista.estado === 'nueva'
        ? 'Todos inician como "Presente". Marca solo las excepciones.'
        : 'Sesión reabierta para edición.';
    }
  }

  #aplicarFiltro() {
    const texto = this.filtro.texto.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    let visibles = 0;
    this.raiz.querySelectorAll('estudiante-asistencia').forEach((t) => {
      const e = this.vista.estudiantes.find((x) => x.id === t.estudianteId);
      const nombre = e.nombre.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
      const visible = nombre.includes(texto) && (this.filtro.estado === 'todos' || e.estado === this.filtro.estado);
      t.hidden = !visible;
      if (visible) visibles += 1;
    });
    const sin = this.raiz.querySelector('#sin-resultados');
    if (sin) sin.hidden = visibles > 0;
  }

  #marcarTodos(estado) {
    this.vista.estudiantes.forEach((e) => {
      if (e.estado !== null) Object.assign(e, { estado, justificacion: '' });
    });
    this.cambiosSinGuardar = true;
    this.render();
    notificar('Todos los estudiantes quedaron como presentes.', 'info');
  }

  async #guardar(boton) {
    this.raiz.querySelectorAll('estudiante-asistencia').forEach((t) => t.marcarError(null));
    boton.disabled = true;
    try {
      const resultado = await this.casos.guardarAsistencia.ejecutar({
        cursoId: this.cursoId,
        fecha: this.vista.fecha,
        registros: this.vista.estudiantes
          .filter((e) => e.estado !== null)
          .map((e) => ({ estudianteId: e.id, estado: e.estado, justificacion: e.justificacion })),
      });
      this.cambiosSinGuardar = false;
      notificar('Asistencia guardada correctamente.', 'exito');
      await this.cargar(this.vista.fecha);
      this.#mostrarResumen(resultado.resumen);
    } catch (error) {
      boton.disabled = false;
      const ids = error.detalles?.estudiantes ?? [];
      ids.forEach((id) => {
        const tarjeta = [...this.raiz.querySelectorAll('estudiante-asistencia')].find((t) => t.estudianteId === id);
        tarjeta?.marcarError('Escribe el motivo de la licencia (mínimo 5 caracteres).');
      });
      if (ids.length) {
        this.filtro = { texto: '', estado: 'todos' };
        this.#aplicarFiltro();
        const primera = [...this.raiz.querySelectorAll('estudiante-asistencia')].find((t) => t.estudianteId === ids[0]);
        primera?.scrollIntoView({ behavior: movimientoReducido() ? 'auto' : 'smooth', block: 'center' });
        primera?.querySelector('textarea')?.focus({ preventScroll: true });
      }
      notificar(mensajeDeError(error), 'error');
    }
  }

  #mostrarResumen(res) {
    abrirDialogo({
      titulo: 'Resumen de asistencia',
      clase: 'dialogo--pequeno',
      cuerpo: html`
        <div class="resumen-final">
          ${anillo(res.porcentaje, this.vista.umbralRiesgo, 96)}
          <p class="texto-tenue">${formatearFecha(this.vista.fecha)} · ${res.total} estudiantes</p>
          <dl class="resumen-vivo__conteos">
            ${['presente', 'tardanza', 'ausente', 'licencia'].map((e) => html`
              <div class="conteo conteo--${e}"><dt>${ETIQUETAS_ESTADO[e]}</dt><dd>${res[e]}</dd></div>`)}
          </dl>
        </div>`,
      acciones: [
        { texto: 'Ver reporte del curso', valor: 'reporte', variante: 'secundario' },
        { texto: 'Listo', valor: 'cerrar', variante: 'primario' },
      ],
    }).then((valor) => {
      if (valor === 'reporte') this.navegar(`#/curso/${this.cursoId}/reporte`);
    });
  }

  async #reabrir() {
    try {
      await this.casos.reabrirSesion.ejecutar({ cursoId: this.cursoId, fecha: this.vista.fecha });
      await this.cargar(this.vista.fecha);
      notificar('Asistencia reabierta: ya puedes corregirla.', 'info');
    } catch (error) {
      notificar(mensajeDeError(error), 'error');
    }
  }

  async #dialogoAgregar() {
    const resultado = await abrirDialogo({
      titulo: 'Agregar estudiante',
      cuerpo: html`
        <div class="formulario">
          <label class="campo">
            <span>Nombre completo</span>
            <input name="nombre" autocomplete="off" maxlength="60" placeholder="Ej.: Ana Rivera" required>
            <small class="campo__error" data-error-de="nombre"></small>
          </label>
          <label class="campo">
            <span>Edad</span>
            <input name="edad" type="number" inputmode="numeric" min="3" max="99" placeholder="Ej.: 20" required>
            <small class="campo__error" data-error-de="edad"></small>
          </label>
          <fieldset class="campo">
            <legend>Avatar</legend>
            <div class="selector-avatar">
              <label><input type="radio" name="avatar" value="" checked><span class="avatar avatar--iniciales" style="--tono:230">AB</span></label>
              ${this.avatares.map((a) => html`<label><input type="radio" name="avatar" value="${a}"><img class="avatar" src="${rutaImagen(a)}" alt=""></label>`)}
            </div>
          </fieldset>
        </div>`,
      acciones: [
        { texto: 'Cancelar', valor: 'cancelar' },
        { texto: 'Agregar', valor: 'enviar', variante: 'primario' },
      ],
      alEnviar: (datos) => this.casos.agregarEstudiante.ejecutar({
        cursoId: this.cursoId,
        nombre: datos.get('nombre'),
        edad: datos.get('edad'),
        avatar: datos.get('avatar') || null,
      }),
    });
    if (resultado && typeof resultado === 'object') {
      await this.cargar(this.vista.fecha, { conservarCambios: true });
      notificar(`Se inscribió a ${resultado.nombre} en el curso.`, 'exito');
    }
  }

  async #darDeBaja({ estudianteId, nombre }) {
    const ok = await confirmar({
      titulo: 'Dar de baja',
      mensaje: `¿Seguro que quieres dar de baja a ${nombre}? Sus registros anteriores se conservan, pero dejará de aparecer en las listas.`,
      textoConfirmar: 'Dar de baja',
      peligro: true,
    });
    if (!ok) return;
    try {
      await this.casos.eliminarEstudiante.ejecutar({ cursoId: this.cursoId, estudianteId });
      await this.cargar(this.vista.fecha, { conservarCambios: true });
      notificar(`Se dio de baja a ${nombre}.`, 'info');
    } catch (error) {
      notificar(mensajeDeError(error), 'error');
    }
  }
}
