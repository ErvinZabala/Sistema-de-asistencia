import { html } from '../util/html.js';
import { iconos } from '../util/iconos.js';
import {
  ESTADO_EXCEPCION, ESTADO_PLANILLA, etiqueta, etiquetaPlanilla, etiquetaSituacion, fechaHora, formatearFecha, nombreMes, pct, plural,
} from '../util/formato.js';
import { boton, cabecera, firmas, franja, vacio } from '../util/ui.js';
import { mensajeDeError } from '../util/errores.js';
import { abrirDialogo, campos } from '../componentes/dialogo.js';
import { notificar } from '../componentes/notificaciones.js';

const fechaLarga = (iso) => formatearFecha(iso, { day: 'numeric', month: 'long', year: 'numeric' });

/** Bandeja de planillas del mes: lo que coordinación debe revisar primero. */
export class PaginaPlanillas {
  constructor({ cu, contexto, navegar }) { this.cu = cu; this.contexto = contexto; this.navegar = navegar; }

  async montar(raiz, { consulta }) {
    const datos = await this.cu.listarPlanillas.ejecutar({ mes: consulta.mes ?? null, estado: consulta.estado ?? null });
    this.contexto.migas([{ texto: 'Coordinación' }, { texto: 'Planillas' }]);
    document.title = 'Planillas · Registro de Asistencia';
    const filtro = consulta.estado ?? '';
    const enlace = (estado) => `#/planillas?mes=${datos.mes}${estado ? `&estado=${estado}` : ''}`;

    raiz.innerHTML = html`
      ${cabecera({
        titulo: 'Planillas mensuales',
        meta: `${datos.periodo?.nombre ?? ''} · Revisa las planillas enviadas por los docentes y valídalas para que sean oficiales.`,
        acciones: html`<label class="campo campo--en-linea"><span>Mes</span>
          <select id="mes">${datos.meses.map((m) => html`<option value="${m}" ${m === datos.mes ? 'selected' : ''}>${nombreMes(m)}</option>`)}</select></label>`,
      })}
      <nav class="filtros" aria-label="Filtrar por estado">
        <a class="filtro ${!filtro ? 'filtro--activo' : ''}" href="${enlace('')}" ${!filtro ? 'aria-current="true"' : ''}>Todas <span>${Object.values(datos.conteo).reduce((a, b) => a + b, 0)}</span></a>
        ${['enviada', 'observada', 'borrador', 'validada'].map((e) => html`<a class="filtro ${filtro === e ? 'filtro--activo' : ''}" href="${enlace(e)}" ${filtro === e ? 'aria-current="true"' : ''}>${ESTADO_PLANILLA[e].texto} <span>${datos.conteo[e] ?? 0}</span></a>`)}
      </nav>
      <section class="panel panel--tabla">
        ${datos.filas.length === 0 ? vacio('No hay planillas con ese estado en el mes.') : html`
        <div class="tabla-scroll"><table class="tabla">
          <thead><tr><th scope="col" class="izq">Curso</th><th scope="col" class="izq">Docente</th><th scope="col">Clases registradas</th>
            <th scope="col">Estado</th><th scope="col" class="izq">Último movimiento</th><th scope="col"><span class="visualmente-oculto">Acción</span></th></tr></thead>
          <tbody>${datos.filas.map((f) => html`<tr>
            <th scope="row" class="izq"><span class="curso-celda"><strong>${f.curso.sigla} · ${f.curso.materia}</strong><small>Grupo ${f.curso.grupo} · ${f.curso.carrera}</small></span></th>
            <td class="izq">${f.curso.docente.nombre}</td>
            <td class="${f.clasesRegistradas < f.clasesProgramadas ? 'texto-alerta' : ''}">${f.clasesRegistradas}/${f.clasesProgramadas}</td>
            <td>${etiquetaPlanilla(f.estado)}</td>
            <td class="izq texto-chico">${f.ultimoEvento ? html`${f.ultimoEvento.actor}<br><span class="texto-tenue">${fechaHora(f.ultimoEvento.momento)}</span>` : html`<span class="texto-tenue">—</span>`}</td>
            <td class="der">${boton({ texto: f.estado === 'enviada' ? 'Revisar' : 'Abrir', href: `#/planilla/${f.curso.id}?mes=${datos.mes}`, variante: f.estado === 'enviada' ? 'primario' : 'secundario' })}</td>
          </tr>`)}</tbody></table></div>`}
      </section>`;
    raiz.querySelector('#mes').addEventListener('change', (e) => this.navegar(`#/planillas?mes=${e.target.value}${filtro ? `&estado=${filtro}` : ''}`));
  }
}

/** Lista oficial de habilitados para el examen final, con gestión de excepciones. */
export class PaginaHabilitados {
  constructor({ cu, contexto, navegar }) { this.cu = cu; this.contexto = contexto; this.navegar = navegar; }

  async montar(raiz, { consulta }) {
    this.raiz = raiz;
    const docenteId = this.contexto.rol === 'docente' ? this.contexto.docenteId : null;
    const { cursos } = await this.cu.listarCursos.ejecutar({ docenteId });
    this.cursos = cursos;
    this.cursoId = consulta.curso ?? cursos[0]?.id;
    raiz.addEventListener('click', (e) => this.#alHacerClic(e));
    raiz.addEventListener('change', (e) => { if (e.target.id === 'curso') this.navegar(`#/habilitados?curso=${e.target.value}`); });
    await this.cargar();
  }

  async cargar() {
    if (!this.cursoId) {
      this.raiz.innerHTML = vacio('No hay cursos en el periodo vigente.');
      return;
    }
    this.r = await this.cu.reporteHabilitados.ejecutar({ cursoId: this.cursoId });
    this.render();
  }

  render() {
    const { r } = this;
    const c = r.curso;
    const esCoordinacion = this.contexto.rol === 'coordinacion';
    this.contexto.migas([{ texto: esCoordinacion ? 'Coordinación' : 'Docencia' }, { texto: 'Habilitados para examen' }, { texto: `${c.sigla} · ${c.grupo}` }]);
    document.title = `Habilitados ${c.sigla} ${c.grupo} · Registro de Asistencia`;
    const umbral = r.politica.umbralExamen;
    const conPractica = r.filas.some((f) => f.porcentajePractica !== null);

    this.raiz.innerHTML = html`
      ${cabecera({
        titulo: 'Habilitados para el examen final',
        meta: `${c.sigla} ${c.materia} · Grupo ${c.grupo} · ${c.docente.nombre} · ${plural(r.clasesRegistradas, 'clase registrada', 'clases registradas')}`,
        acciones: html`
          <label class="campo campo--en-linea"><span class="visualmente-oculto">Curso</span>
            <select id="curso">${this.cursos.map((x) => html`<option value="${x.id}" ${x.id === c.id ? 'selected' : ''}>${x.sigla} ${x.materia} · ${x.grupo}</option>`)}</select></label>
          ${boton({ texto: 'Excel', icono: 'descargar', accion: 'excel' })}
          ${boton({ texto: 'Imprimir', icono: 'impresora', accion: 'imprimir' })}`,
      })}
      ${franja([
        { valor: r.totales.inscritos, etiqueta: 'Inscritos' },
        { valor: r.totales.habilitados, etiqueta: `Habilitados (≥ ${umbral} %)` },
        { valor: r.totales.porExcepcion, etiqueta: 'Por excepción' },
        { valor: r.totales.requierenExcepcion, etiqueta: 'Requieren excepción', tono: r.totales.requierenExcepcion ? 'alerta' : null },
        { valor: r.totales.inhabilitados, etiqueta: 'Inhabilitados', tono: r.totales.inhabilitados ? 'peligro' : null },
      ])}
      <section class="hoja">
        <header class="hoja__encabezado">
          <div>
            <h2>${r.universidad.nombre} · ${c.facultad}</h2>
            <p class="texto-tenue">${c.carrera} · ${c.periodo.nombre} · Lista de habilitados para el examen final</p>
          </div>
          <dl class="hoja__datos"><dt>Materia</dt><dd>${c.sigla} ${c.materia} · Grupo ${c.grupo}</dd><dt>Docente</dt><dd>${c.docente.nombre}</dd></dl>
        </header>
        <div class="tabla-scroll"><table class="tabla">
          <thead><tr><th scope="col">N.º</th><th scope="col" class="izq">Código</th><th scope="col" class="izq">Apellidos y nombres</th><th scope="col">Clases</th>
            <th scope="col">P</th><th scope="col">T</th><th scope="col">A</th><th scope="col">L</th><th scope="col">% asistencia</th>
            ${conPractica ? html`<th scope="col">% práctica</th>` : ''}<th scope="col" class="izq">Situación</th><th scope="col" class="izq no-imprimir">Excepción</th></tr></thead>
          <tbody>${r.filas.map((f, i) => html`<tr>
            <td>${i + 1}</td><td class="izq codigo">${f.estudiante.codigo}</td>
            <th scope="row" class="izq"><a href="#/estudiante/${f.estudiante.id}">${f.nombre}</a></th>
            <td>${f.clases}</td><td>${f.presente}</td><td>${f.tardanza}</td><td>${f.ausente}</td><td>${f.licencia}</td>
            <td class="pct ${f.porcentaje !== null && f.porcentaje < umbral ? 'texto-peligro' : ''}">${pct(f.porcentaje)}</td>
            ${conPractica ? html`<td>${pct(f.porcentajePractica)}</td>` : ''}
            <td class="izq">${etiquetaSituacion(f.situacion)}</td>
            <td class="izq no-imprimir">${this.#celdaExcepcion(f)}</td>
          </tr>`)}</tbody>
        </table></div>
        <div class="leyenda">
          <span>Habilitado con ${umbral} % o más.</span>
          ${r.politica.umbralExcepcion ? html`<span>Entre ${r.politica.umbralExcepcion} % y ${umbral} %: puede habilitarse por excepción con justificativos aprobados por coordinación.</span>` : ''}
          <span>Las licencias justificadas no se computan.</span>
        </div>
        ${firmas({
          personas: [{ nombre: c.docente.nombre, cargo: 'Docente' }, { nombre: r.universidad.coordinacion, cargo: 'Coordinación académica' }],
          emitidoEl: fechaLarga(r.emitidoEl),
          codigo: r.codigoVerificacion,
        })}
      </section>`;
  }

  #celdaExcepcion(f) {
    const esCoordinacion = this.contexto.rol === 'coordinacion';
    if (f.solicitud) {
      const estado = ESTADO_EXCEPCION[f.solicitud.estado];
      if (f.solicitud.estado === 'pendiente' && esCoordinacion) {
        return html`<span class="acciones-fila">${boton({ texto: 'Aprobar', accion: 'aprobar', variante: 'secundario', datos: { id: f.solicitud.id } })}${boton({ texto: 'Rechazar', accion: 'rechazar', variante: 'fantasma', datos: { id: f.solicitud.id } })}</span>`;
      }
      return html`${etiqueta(estado)} <small class="texto-tenue">${f.solicitud.respaldo}</small>`;
    }
    if (f.puedeSolicitar) return boton({ texto: 'Registrar solicitud', accion: 'solicitar', variante: 'fantasma', datos: { estudiante: f.estudiante.id } });
    return html`<span class="texto-tenue">—</span>`;
  }

  async #alHacerClic(e) {
    const el = e.target.closest('[data-accion]');
    if (!el) return;
    const accion = el.dataset.accion;
    try {
      if (accion === 'imprimir') { window.print(); return; }
      if (accion === 'excel') {
        const res = await this.cu.exportarReporte.ejecutar({ reporte: 'habilitados', cursoId: this.cursoId });
        notificar(`Se descargó ${res.nombreArchivo}.`, 'exito');
        return;
      }
      if (accion === 'solicitar') {
        const f = this.r.filas.find((x) => x.estudiante.id === el.dataset.estudiante);
        const ok = await abrirDialogo({
          titulo: 'Solicitud de excepción',
          cuerpo: html`<p class="texto-tenue">${f.nombre} tiene ${pct(f.porcentaje)} de asistencia. Registra los justificativos presentados; coordinación decidirá.</p>
            ${campos([
              { name: 'motivo', label: 'Motivo', required: true, minlength: 10, maxlength: 300, placeholder: 'Ej.: Tratamiento médico durante tres semanas' },
              { name: 'respaldo', label: 'Documento de respaldo', required: true, minlength: 3, maxlength: 120, placeholder: 'Ej.: Certificado médico n.º 4512' },
            ])}`,
          acciones: [{ texto: 'Cancelar', valor: 'cancelar' }, { texto: 'Registrar', valor: 'enviar', variante: 'primario' }],
          alEnviar: (fd) => this.cu.registrarExcepcion.ejecutar({ cursoId: this.cursoId, estudianteId: f.estudiante.id, motivo: fd.get('motivo'), respaldo: fd.get('respaldo') }),
        });
        if (!ok || typeof ok !== 'object') return;
        notificar('Solicitud registrada. Queda pendiente de coordinación.', 'exito');
      } else if (accion === 'aprobar' || accion === 'rechazar') {
        const resuelto = await resolverExcepcion(this.cu, this.contexto.actor, el.dataset.id, accion);
        if (!resuelto) return;
      } else return;
      await this.contexto.recargar();
      await this.cargar();
    } catch (error) {
      notificar(mensajeDeError(error), 'error');
    }
  }
}

/** Aprueba directamente o pide el motivo del rechazo. */
async function resolverExcepcion(cu, actor, id, accion) {
  if (accion === 'aprobar') {
    await cu.resolverExcepcion.ejecutar({ id, decision: 'aprobar', actor });
    notificar('Excepción aprobada: el estudiante queda habilitado por excepción.', 'exito');
    return true;
  }
  const ok = await abrirDialogo({
    titulo: 'Rechazar solicitud',
    cuerpo: campos([{ name: 'observacion', label: 'Motivo del rechazo', required: true, minlength: 5, maxlength: 200 }]),
    acciones: [{ texto: 'Cancelar', valor: 'cancelar' }, { texto: 'Rechazar', valor: 'enviar', variante: 'peligro' }],
    alEnviar: (fd) => cu.resolverExcepcion.ejecutar({ id, decision: 'rechazar', actor, observacion: fd.get('observacion') }),
  });
  if (ok && typeof ok === 'object') notificar('Solicitud rechazada.', 'info');
  return Boolean(ok && typeof ok === 'object');
}

/** Bandeja de solicitudes de excepción. */
export class PaginaExcepciones {
  constructor({ cu, contexto, navegar }) { this.cu = cu; this.contexto = contexto; this.navegar = navegar; }

  async montar(raiz, { consulta }) {
    this.raiz = raiz;
    this.estado = consulta.estado ?? 'pendiente';
    raiz.addEventListener('click', async (e) => {
      const el = e.target.closest('[data-accion]');
      if (!el) return;
      try {
        if (await resolverExcepcion(this.cu, this.contexto.actor, el.dataset.id, el.dataset.accion)) {
          await this.contexto.recargar();
          await this.cargar();
        }
      } catch (error) { notificar(mensajeDeError(error), 'error'); }
    });
    await this.cargar();
  }

  async cargar() {
    const filas = await this.cu.listarExcepciones.ejecutar({ estado: this.estado || null });
    const todas = await this.cu.listarExcepciones.ejecutar();
    this.contexto.migas([{ texto: 'Coordinación' }, { texto: 'Excepciones' }]);
    document.title = 'Excepciones · Registro de Asistencia';
    const p = this.contexto.universidad.politica;
    const contar = (e) => todas.filter((x) => !e || x.estado === e).length;

    this.raiz.innerHTML = html`
      ${cabecera({ titulo: 'Solicitudes de excepción', meta: `Estudiantes con asistencia entre ${p.umbralExcepcion} % y ${p.umbralExamen} % que presentaron justificativos para rendir el examen final.` })}
      <nav class="filtros" aria-label="Filtrar por estado">
        ${[['pendiente', 'Pendientes'], ['aprobada', 'Aprobadas'], ['rechazada', 'Rechazadas'], ['', 'Todas']].map(([e, t]) => html`
          <a class="filtro ${this.estado === e ? 'filtro--activo' : ''}" href="#/excepciones?estado=${e}" ${this.estado === e ? 'aria-current="true"' : ''}>${t} <span>${contar(e)}</span></a>`)}
      </nav>
      <section class="panel panel--tabla">
        ${filas.length === 0 ? vacio('No hay solicitudes en esta bandeja.') : html`
        <div class="tabla-scroll"><table class="tabla">
          <thead><tr><th scope="col" class="izq">Estudiante</th><th scope="col" class="izq">Curso</th><th scope="col">Asistencia</th>
            <th scope="col" class="izq">Motivo y respaldo</th><th scope="col">Estado</th><th scope="col"><span class="visualmente-oculto">Acciones</span></th></tr></thead>
          <tbody>${filas.map((f) => html`<tr>
            <th scope="row" class="izq"><span class="curso-celda"><a href="#/estudiante/${f.estudiante?.id}"><strong>${f.estudiante?.nombre ?? '—'}</strong></a><small>${f.estudiante?.codigo ?? ''}</small></span></th>
            <td class="izq"><span class="curso-celda"><a href="#/habilitados?curso=${f.curso.id}">${f.curso.sigla} · ${f.curso.grupo}</a><small>${f.curso.materia}</small></span></td>
            <td class="pct">${pct(f.porcentaje)}</td>
            <td class="izq texto-chico">${f.motivo}<br><span class="texto-tenue">${f.respaldo} · ${fechaHora(f.creadaEn)}</span>
              ${f.resolucion ? html`<br><span class="texto-tenue">${ESTADO_EXCEPCION[f.estado].texto} por ${f.resolucion.actor}${f.resolucion.observacion ? `: ${f.resolucion.observacion}` : ''}</span>` : ''}</td>
            <td>${etiqueta(ESTADO_EXCEPCION[f.estado])}</td>
            <td class="der acciones-fila">${f.estado === 'pendiente'
              ? html`${boton({ texto: 'Aprobar', accion: 'aprobar', datos: { id: f.id } })}${boton({ texto: 'Rechazar', accion: 'rechazar', variante: 'fantasma', datos: { id: f.id } })}`
              : ''}</td>
          </tr>`)}</tbody></table></div>`}
      </section>`;
  }
}

/** Consolidado institucional del periodo, por carrera y curso. */
export class PaginaConsolidado {
  constructor({ cu, contexto }) { this.cu = cu; this.contexto = contexto; }

  async montar(raiz) {
    const r = await this.cu.reporteConsolidado.ejecutar();
    this.contexto.migas([{ texto: 'Coordinación' }, { texto: 'Consolidado' }]);
    document.title = 'Consolidado · Registro de Asistencia';
    const umbral = this.contexto.universidad.politica.umbralExamen;
    const t = r.totales;

    raiz.innerHTML = html`
      ${cabecera({
        titulo: 'Consolidado de asistencia',
        meta: `${r.periodo?.nombre ?? ''} · ${r.universidad.nombre} · al ${fechaLarga(r.emitidoEl)}`,
        acciones: html`${boton({ texto: 'Excel', icono: 'descargar', accion: 'excel' })}${boton({ texto: 'Imprimir', icono: 'impresora', accion: 'imprimir' })}`,
      })}
      ${franja([
        { valor: t.cursos, etiqueta: 'Cursos' },
        { valor: t.inscripciones, etiqueta: 'Inscripciones' },
        { valor: pct(t.porcentajePromedio), etiqueta: 'Asistencia promedio' },
        { valor: t.inhabilitados, etiqueta: 'Inhabilitados', tono: t.inhabilitados ? 'peligro' : null },
        { valor: t.requierenExcepcion, etiqueta: 'Requieren excepción', tono: t.requierenExcepcion ? 'alerta' : null },
        { valor: t.planillasPorValidar, etiqueta: 'Planillas por validar', tono: t.planillasPorValidar ? 'alerta' : null },
        { valor: t.clasesSinRegistrar, etiqueta: 'Clases sin registrar' },
      ])}
      ${r.carreras.map((carrera) => html`
        <section class="panel panel--tabla" aria-labelledby="carrera-${carrera.id}">
          <header class="panel__cabecera">
            <h2 id="carrera-${carrera.id}" class="titulo-seccion">${carrera.nombre}</h2>
            <span class="texto-tenue texto-chico">${carrera.facultad} · ${plural(carrera.inscripciones, 'inscripción', 'inscripciones')} · promedio ${pct(carrera.porcentajePromedio)}</span>
          </header>
          <div class="tabla-scroll"><table class="tabla">
            <thead><tr><th scope="col" class="izq">Curso</th><th scope="col" class="izq">Docente</th><th scope="col">Inscritos</th><th scope="col">Asistencia</th>
              <th scope="col">Inhabilitados</th><th scope="col">Req. excepción</th><th scope="col" class="izq">Planillas (${r.meses.map((m) => nombreMes(m).slice(0, 3).toLowerCase()).join(' · ')})</th>
              <th scope="col" class="no-imprimir"><span class="visualmente-oculto">Acciones</span></th></tr></thead>
            <tbody>${carrera.cursos.map((c) => html`<tr>
              <th scope="row" class="izq"><span class="curso-celda"><strong>${c.sigla} · ${c.materia}</strong><small>Grupo ${c.grupo} · Semestre ${c.semestre}</small></span></th>
              <td class="izq">${c.docente.nombre}</td>
              <td>${c.inscritos}</td>
              <td class="pct ${c.porcentajePromedio !== null && c.porcentajePromedio < umbral ? 'texto-peligro' : ''}">${pct(c.porcentajePromedio)}</td>
              <td class="${c.inhabilitados ? 'texto-peligro' : ''}">${c.inhabilitados}</td>
              <td class="${c.requierenExcepcion ? 'texto-alerta' : ''}">${c.requierenExcepcion}</td>
              <td class="izq"><span class="estados-mes">${c.planillas.map((p) => html`<a class="punto-estado punto-estado--${ESTADO_PLANILLA[p.estado].tono}" href="#/planilla/${c.id}?mes=${p.mes}" title="${nombreMes(p.mes)}: ${ESTADO_PLANILLA[p.estado].texto}" aria-label="${nombreMes(p.mes)}: ${ESTADO_PLANILLA[p.estado].texto}"></a>`)}</span>
                <small class="texto-tenue">${c.planillasValidadas}/${c.planillas.length} validadas</small></td>
              <td class="der acciones-fila no-imprimir">${boton({ texto: 'Habilitados', href: `#/habilitados?curso=${c.id}`, variante: 'fantasma' })}</td>
            </tr>`)}</tbody></table></div>
        </section>`)}
      <p class="leyenda leyenda--suelta">
        <span><span class="punto-estado punto-estado--exito"></span>Validada</span>
        <span><span class="punto-estado punto-estado--info"></span>Por validar</span>
        <span><span class="punto-estado punto-estado--alerta"></span>Observada</span>
        <span><span class="punto-estado punto-estado--neutro"></span>Borrador</span>
        ${t.excepcionesPendientes ? html`<span>${iconos.escudo}<a href="#/excepciones">${plural(t.excepcionesPendientes, 'excepción pendiente', 'excepciones pendientes')}</a></span>` : ''}
      </p>`;

    raiz.addEventListener('click', async (e) => {
      const accion = e.target.closest('[data-accion]')?.dataset.accion;
      if (accion === 'imprimir') window.print();
      if (accion === 'excel') {
        try {
          const res = await this.cu.exportarReporte.ejecutar({ reporte: 'consolidado' });
          notificar(`Se descargó ${res.nombreArchivo}.`, 'exito');
        } catch (error) { notificar(mensajeDeError(error), 'error'); }
      }
    });
  }
}
