import { html } from '../util/html.js';
import { iconos } from '../util/iconos.js';
import { etiqueta, etiquetaSituacion, fechaCorta, formatearFecha, pct, plural, resumenHorario } from '../util/formato.js';
import { boton, cabecera, firmas, franja, vacio } from '../util/ui.js';
import { mensajeDeError } from '../util/errores.js';
import { abrirDialogo, campos, confirmar } from '../componentes/dialogo.js';
import { abrirGestorHorario } from '../componentes/gestorHorario.js';
import { notificar } from '../componentes/notificaciones.js';

const TITULOS = ['Lic.', 'Ing.', 'Arq.', 'MSc.', 'Mgr.', 'Dr.', 'PhD'];
const fechaLarga = (iso) => formatearFecha(iso, { day: 'numeric', month: 'long', year: 'numeric' });
const datosFormulario = (fd) => Object.fromEntries([...fd.entries()].map(([k, v]) => [k, typeof v === 'string' && v.trim() === '' ? null : v]));

/** Diálogo de alta genérico: devuelve el resultado del caso de uso o null. */
async function dialogoAlta(titulo, listaCampos, guardar, texto = 'Guardar') {
  const r = await abrirDialogo({
    titulo,
    cuerpo: campos(listaCampos),
    acciones: [{ texto: 'Cancelar', valor: 'cancelar' }, { texto, valor: 'enviar', variante: 'primario' }],
    alEnviar: (fd) => guardar(datosFormulario(fd)),
  });
  return r && typeof r === 'object' ? r : null;
}

// ======================================================================== Cursos
export class PaginaCursos {
  constructor({ cu, contexto, navegar }) { this.cu = cu; this.contexto = contexto; this.navegar = navegar; }

  async montar(raiz) {
    this.raiz = raiz;
    raiz.addEventListener('click', (e) => this.#alHacerClic(e));
    await this.cargar();
  }

  async cargar() {
    const { periodo, cursos } = await this.cu.listarCursos.ejecutar();
    this.contexto.migas([{ texto: 'Administración' }, { texto: 'Cursos y horarios' }]);
    document.title = 'Cursos y horarios · Registro de Asistencia';
    this.raiz.innerHTML = html`
      ${cabecera({
        titulo: 'Cursos y horarios',
        meta: `Oferta del ${periodo?.nombre ?? 'periodo'}: cada curso es un grupo de una materia con su docente, aula, cupo y horario.`,
        acciones: boton({ texto: 'Nuevo curso', icono: 'mas', accion: 'nuevo', variante: 'primario' }),
      })}
      ${franja([
        { valor: cursos.length, etiqueta: 'Cursos' },
        { valor: cursos.reduce((n, c) => n + c.inscritos, 0), etiqueta: 'Inscripciones' },
        { valor: new Set(cursos.map((c) => c.docente.id)).size, etiqueta: 'Docentes' },
        { valor: cursos.filter((c) => !c.horario.length).length, etiqueta: 'Sin horario', tono: cursos.some((c) => !c.horario.length) ? 'alerta' : null },
      ])}
      <section class="panel panel--tabla">
        ${cursos.length === 0 ? vacio('No hay cursos en el periodo.') : html`
        <div class="tabla-scroll"><table class="tabla">
          <thead><tr><th scope="col" class="izq">Curso</th><th scope="col" class="izq">Docente</th><th scope="col" class="izq">Horario</th>
            <th scope="col" class="izq">Aula</th><th scope="col">Inscritos</th><th scope="col"><span class="visualmente-oculto">Acción</span></th></tr></thead>
          <tbody>${cursos.map((c) => html`<tr>
            <th scope="row" class="izq"><span class="curso-celda"><a href="#/curso/${c.id}"><strong>${c.sigla} · ${c.materia}</strong></a><small>Grupo ${c.grupo} · ${c.carrera} · Sem. ${c.semestre}</small></span></th>
            <td class="izq">${c.docente.nombre}</td>
            <td class="izq texto-chico">${resumenHorario(c.horario)}</td>
            <td class="izq">${c.aula?.nombre ?? '—'}</td>
            <td>${c.inscritos}/${c.cupo}</td>
            <td class="der">${boton({ texto: 'Administrar', href: `#/curso/${c.id}` })}</td>
          </tr>`)}</tbody></table></div>`}
      </section>`;
  }

  async #alHacerClic(e) {
    if (e.target.closest('[data-accion]')?.dataset.accion !== 'nuevo') return;
    const uni = this.contexto.universidad;
    const estructura = await this.cu.obtenerEstructura.ejecutar();
    const curso = await dialogoAlta('Nuevo curso', [
      { name: 'materiaId', label: 'Materia', type: 'select', required: true, placeholder: 'Selecciona…',
        options: estructura.materias.map((m) => ({ value: m.id, label: `${m.sigla} · ${m.nombre} (${m.carrera}, sem. ${m.semestre})` })) },
      { name: 'grupo', label: 'Grupo', required: true, maxlength: 4, placeholder: 'Ej.: SA', pattern: '[A-Za-z0-9]{1,4}' },
      { name: 'periodoId', label: 'Periodo académico', type: 'select', required: true, value: uni.periodoVigente?.id,
        options: uni.periodos.map((p) => ({ value: p.id, label: p.nombre })) },
      { name: 'docenteId', label: 'Docente', type: 'select', required: true, placeholder: 'Selecciona…',
        options: this.contexto.docentes.map((d) => ({ value: d.id, label: d.nombre })) },
      { name: 'aulaId', label: 'Aula principal', type: 'select', placeholder: 'Sin aula', options: estructura.aulas.map((a) => ({ value: a.id, label: `${a.nombre} (capacidad ${a.capacidad})` })) },
      { name: 'cupo', label: 'Cupo', type: 'number', min: 1, max: 300, ayuda: 'Si lo dejas vacío, se usa la capacidad del aula.' },
    ], (d) => this.cu.crearCurso.ejecutar(d), 'Crear curso');
    if (!curso) return;
    notificar(`Se creó ${curso.sigla} grupo ${curso.grupo}. Ahora define su horario e inscribe estudiantes.`, 'exito');
    this.navegar(`#/curso/${curso.id}`);
  }
}

export class PaginaCurso {
  constructor({ cu, contexto }) { this.cu = cu; this.contexto = contexto; }

  async montar(raiz, { id }) {
    this.raiz = raiz;
    this.cursoId = id;
    raiz.addEventListener('click', (e) => this.#alHacerClic(e));
    await this.cargar();
  }

  async cargar() {
    const c = await this.cu.obtenerCurso.ejecutar({ cursoId: this.cursoId });
    this.curso = c;
    this.contexto.migas([{ texto: 'Cursos y horarios', href: '#/cursos' }, { texto: `${c.sigla} · ${c.grupo}` }]);
    document.title = `${c.sigla} ${c.grupo} · Registro de Asistencia`;
    this.raiz.innerHTML = html`
      ${cabecera({
        titulo: `${c.sigla} · ${c.materia}`,
        meta: `Grupo ${c.grupo} · ${c.carrera} · Semestre ${c.semestre} · ${c.periodo.nombre}`,
        acciones: html`${boton({ texto: 'Planilla', icono: 'documento', href: `#/planilla/${c.id}` })}${boton({ texto: 'Inscribir estudiante', icono: 'mas', accion: 'inscribir', variante: 'primario' })}`,
      })}
      <div class="columnas">
        <section class="panel">
          <h2 class="titulo-seccion">Datos del curso</h2>
          <dl class="ficha">
            <dt>Docente</dt><dd>${c.docente.nombre}</dd>
            <dt>Aula</dt><dd>${c.aula ? `${c.aula.nombre} (capacidad ${c.aula.capacidad})` : 'Sin aula'}</dd>
            <dt>Cupo</dt><dd>${c.activos} de ${c.cupo} inscritos</dd>
            <dt>Periodo</dt><dd>${c.periodo.nombre} (${fechaCorta(c.periodo.inicio)} – ${fechaCorta(c.periodo.fin)})</dd>
          </dl>
        </section>
        <section class="panel">
          <header class="panel__cabecera"><h2 class="titulo-seccion">Horario semanal</h2>${boton({ texto: 'Editar horario', icono: 'lapiz', accion: 'horario', variante: 'fantasma' })}</header>
          ${c.horario.length === 0 ? vacio('Sin horario: sin él no se pueden programar clases ni registrar asistencia.') : html`
          <ul class="lista-simple">${c.horario.map((b) => html`<li><strong>${b.nombreDia}</strong><span>${b.inicio}–${b.fin}</span><span>${b.tipo === 'practica' ? 'Práctica' : 'Teoría'}</span><span class="texto-tenue">${b.aula ?? '—'}</span></li>`)}</ul>`}
        </section>
      </div>
      <section class="panel panel--tabla">
        <header class="panel__cabecera"><h2 class="titulo-seccion">Inscritos</h2><span class="texto-tenue texto-chico">${plural(c.activos, 'activo')}</span></header>
        ${c.inscritos.length === 0 ? vacio('Todavía no hay estudiantes inscritos.') : html`
        <div class="tabla-scroll"><table class="tabla">
          <thead><tr><th scope="col">N.º</th><th scope="col" class="izq">Código</th><th scope="col" class="izq">Apellidos y nombres</th><th scope="col">Inscrito el</th><th scope="col">Estado</th><th scope="col"><span class="visualmente-oculto">Acción</span></th></tr></thead>
          <tbody>${c.inscritos.map((i, n) => html`<tr class="${i.activa ? '' : 'fila--retirada'}">
            <td>${n + 1}</td><td class="izq codigo">${i.codigo}</td>
            <th scope="row" class="izq"><a href="#/estudiante/${i.id}">${i.nombre}</a></th>
            <td>${fechaCorta(i.fecha)}</td>
            <td>${i.activa ? etiqueta({ texto: 'Activa', tono: 'exito' }) : etiqueta({ texto: `Retirado ${fechaCorta(i.retiradaEn)}`, tono: 'neutro' })}</td>
            <td class="der">${i.activa ? boton({ texto: 'Retirar', accion: 'retirar', variante: 'fantasma', datos: { id: i.inscripcionId, nombre: i.nombre } }) : ''}</td>
          </tr>`)}</tbody></table></div>`}
      </section>`;
  }

  async #alHacerClic(e) {
    const el = e.target.closest('[data-accion]');
    if (!el) return;
    try {
      if (el.dataset.accion === 'horario') {
        if (await abrirGestorHorario({ curso: this.curso, aulas: this.curso.aulas, ...this.cu })) await this.cargar();
      } else if (el.dataset.accion === 'retirar') {
        const ok = await confirmar({ titulo: 'Retirar inscripción', mensaje: `¿Retirar a ${el.dataset.nombre} del curso? Su asistencia registrada se conserva.`, textoConfirmar: 'Retirar', peligro: true });
        if (!ok) return;
        await this.cu.retirarInscripcion.ejecutar({ inscripcionId: el.dataset.id });
        notificar(`Se retiró a ${el.dataset.nombre}.`, 'info');
        await this.cargar();
      } else if (el.dataset.accion === 'inscribir') {
        const inscritos = new Set(this.curso.inscritos.filter((i) => i.activa).map((i) => i.id));
        const candidatos = (await this.cu.listarEstudiantes.ejecutar({ carreraId: this.curso.carreraId })).filter((x) => x.activo && !inscritos.has(x.id));
        const r = await dialogoAlta('Inscribir estudiante', [
          { name: 'estudianteId', label: 'Estudiante', type: 'select', required: true, placeholder: candidatos.length ? 'Selecciona…' : 'No hay estudiantes disponibles',
            options: candidatos.map((x) => ({ value: x.id, label: `${x.nombre} · ${x.codigo}` })),
            ayuda: 'Se valida el cupo, que no curse ya la materia y que no tenga cruces de horario.' },
        ], (d) => this.cu.inscribirEstudiante.ejecutar({ cursoId: this.cursoId, estudianteId: d.estudianteId }), 'Inscribir');
        if (!r) return;
        notificar(`Se inscribió a ${r.estudiante.nombre}.`, 'exito');
        await this.cargar();
      }
    } catch (error) {
      notificar(mensajeDeError(error), 'error');
    }
  }
}

// =================================================================== Estudiantes
export class PaginaEstudiantes {
  constructor({ cu, contexto, navegar }) { this.cu = cu; this.contexto = contexto; this.navegar = navegar; }

  async montar(raiz, { consulta }) {
    this.raiz = raiz;
    this.busqueda = consulta.q ?? '';
    this.carreraId = consulta.carrera ?? '';
    const carreras = this.contexto.universidad.carreras;
    this.contexto.migas([{ texto: 'Administración' }, { texto: 'Estudiantes' }]);
    document.title = 'Estudiantes · Registro de Asistencia';
    raiz.innerHTML = html`
      ${cabecera({ titulo: 'Padrón de estudiantes', meta: 'Cada estudiante existe una sola vez y se inscribe en los cursos que corresponda.', acciones: boton({ texto: 'Nuevo estudiante', icono: 'mas', accion: 'nuevo', variante: 'primario' }) })}
      <section class="panel panel--tabla">
        <div class="tabla-herramientas">
          <label class="buscador">${iconos.buscar}<input type="search" id="buscar" value="${this.busqueda}" placeholder="Buscar por código, apellido o nombre" aria-label="Buscar estudiante"></label>
          <label class="campo campo--en-linea"><span>Carrera</span><select id="carrera"><option value="">Todas</option>
            ${carreras.map((c) => html`<option value="${c.id}" ${c.id === this.carreraId ? 'selected' : ''}>${c.nombre}</option>`)}</select></label>
          <span class="texto-tenue texto-chico" id="total" aria-live="polite"></span>
        </div>
        <div id="resultado"></div>
      </section>`;
    let espera;
    raiz.querySelector('#buscar').addEventListener('input', (e) => {
      clearTimeout(espera);
      espera = setTimeout(() => { this.busqueda = e.target.value; this.cargar(); }, 150);
    });
    raiz.querySelector('#carrera').addEventListener('change', (e) => { this.carreraId = e.target.value; this.cargar(); });
    raiz.addEventListener('click', (e) => this.#alHacerClic(e));
    await this.cargar();
  }

  async cargar() {
    const filas = await this.cu.listarEstudiantes.ejecutar({ busqueda: this.busqueda, carreraId: this.carreraId || null });
    this.raiz.querySelector('#total').textContent = plural(filas.length, 'estudiante');
    this.raiz.querySelector('#resultado').innerHTML = filas.length === 0 ? vacio('Ningún estudiante coincide con la búsqueda.').toString() : html`
      <div class="tabla-scroll"><table class="tabla">
        <thead><tr><th scope="col" class="izq">Código</th><th scope="col" class="izq">Apellidos y nombres</th><th scope="col" class="izq">Carrera</th>
          <th scope="col" class="izq">Correo</th><th scope="col">Materias</th></tr></thead>
        <tbody>${filas.map((f) => html`<tr>
          <td class="izq codigo">${f.codigo}</td>
          <th scope="row" class="izq"><a href="#/estudiante/${f.id}">${f.nombre}</a></th>
          <td class="izq">${f.carrera ?? '—'}</td><td class="izq texto-chico">${f.correo ?? '—'}</td><td>${f.inscripcionesActivas}</td>
        </tr>`)}</tbody></table></div>`.toString();
  }

  async #alHacerClic(e) {
    if (e.target.closest('[data-accion]')?.dataset.accion !== 'nuevo') return;
    const r = await dialogoAlta('Nuevo estudiante', [
      { name: 'codigo', label: 'Código universitario', required: true, placeholder: 'Ej.: UH-26145', maxlength: 14 },
      { name: 'apellidos', label: 'Apellidos', required: true, maxlength: 60, autocomplete: 'off' },
      { name: 'nombres', label: 'Nombres', required: true, maxlength: 60, autocomplete: 'off' },
      { name: 'carreraId', label: 'Carrera', type: 'select', required: true, placeholder: 'Selecciona…', options: this.contexto.universidad.carreras.map((c) => ({ value: c.id, label: c.nombre })) },
      { name: 'correo', label: 'Correo', type: 'email', maxlength: 120, autocomplete: 'off' },
    ], (d) => this.cu.registrarEstudiante.ejecutar(d));
    if (!r) return;
    notificar(`Se registró a ${r.nombre}.`, 'exito');
    this.navegar(`#/estudiante/${r.id}`);
  }
}

/** Ficha del estudiante con su constancia de asistencia (imprimible). */
export class PaginaEstudiante {
  constructor({ cu, contexto }) { this.cu = cu; this.contexto = contexto; }

  async montar(raiz, { id }) {
    const r = await this.cu.constanciaEstudiante.ejecutar({ estudianteId: id });
    const e = r.estudiante;
    this.contexto.migas(this.contexto.rol === 'administracion'
      ? [{ texto: 'Estudiantes', href: '#/estudiantes' }, { texto: e.nombre }]
      : [{ texto: 'Estudiante' }, { texto: e.nombre }]);
    document.title = `${e.nombre} · Registro de Asistencia`;
    const umbral = r.politica.umbralExamen;
    raiz.innerHTML = html`
      ${cabecera({
        titulo: e.nombre,
        meta: `${e.codigo} · ${r.carrera?.nombre ?? 'Sin carrera'}${e.correo ? ` · ${e.correo}` : ''}`,
        acciones: html`${boton({ texto: 'Excel', icono: 'descargar', accion: 'excel' })}${boton({ texto: 'Imprimir constancia', icono: 'impresora', accion: 'imprimir' })}`,
      })}
      <section class="hoja hoja--vertical">
        <header class="hoja__encabezado">
          <div><h2>Constancia de asistencia</h2><p class="texto-tenue">${r.universidad.nombre} · ${r.periodo?.nombre ?? ''}</p></div>
          <dl class="hoja__datos"><dt>Estudiante</dt><dd>${e.nombre}</dd><dt>Código</dt><dd>${e.codigo}</dd><dt>Carrera</dt><dd>${r.carrera?.nombre ?? '—'}</dd></dl>
        </header>
        ${r.cursos.length === 0 ? vacio('No tiene materias inscritas en el periodo.') : html`
        <div class="tabla-scroll"><table class="tabla">
          <thead><tr><th scope="col" class="izq">Materia</th><th scope="col" class="izq">Docente</th><th scope="col">Clases</th><th scope="col">P</th><th scope="col">T</th><th scope="col">A</th><th scope="col">L</th><th scope="col">% asistencia</th><th scope="col" class="izq">Situación</th></tr></thead>
          <tbody>${r.cursos.map((c) => html`<tr class="${c.activa ? '' : 'fila--retirada'}">
            <th scope="row" class="izq"><span class="curso-celda"><strong>${c.curso.sigla} · ${c.curso.materia}</strong><small>Grupo ${c.curso.grupo}</small></span></th>
            <td class="izq">${c.curso.docente.nombre}</td><td>${c.clases}</td><td>${c.presente}</td><td>${c.tardanza}</td><td>${c.ausente}</td><td>${c.licencia}</td>
            <td class="pct ${c.porcentaje !== null && c.porcentaje < umbral ? 'texto-peligro' : ''}">${pct(c.porcentaje)}</td>
            <td class="izq">${etiquetaSituacion(c.activa ? c.situacion : 'retirado')}</td>
          </tr>`)}</tbody></table></div>`}
        <p class="leyenda">Se extiende la presente constancia a solicitud del interesado. Habilitado para el examen final con ${umbral} % de asistencia o más.</p>
        ${firmas({ personas: [{ nombre: r.universidad.coordinacion, cargo: 'Coordinación académica' }], emitidoEl: fechaLarga(r.emitidoEl), codigo: r.codigoVerificacion })}
      </section>`;
    raiz.addEventListener('click', async (ev) => {
      const accion = ev.target.closest('[data-accion]')?.dataset.accion;
      if (accion === 'imprimir') window.print();
      if (accion === 'excel') {
        try {
          const res = await this.cu.exportarReporte.ejecutar({ reporte: 'constancia', estudianteId: id });
          notificar(`Se descargó ${res.nombreArchivo}.`, 'exito');
        } catch (error) { notificar(mensajeDeError(error), 'error'); }
      }
    });
  }
}

// ====================================================================== Docentes
export class PaginaDocentes {
  constructor({ cu, contexto }) { this.cu = cu; this.contexto = contexto; }

  async montar(raiz) {
    this.raiz = raiz;
    raiz.addEventListener('click', async (e) => {
      if (e.target.closest('[data-accion]')?.dataset.accion !== 'nuevo') return;
      const r = await dialogoAlta('Nuevo docente', [
        { name: 'titulo', label: 'Título', type: 'select', required: true, value: 'Lic.', options: TITULOS.map((t) => ({ value: t, label: t })) },
        { name: 'nombres', label: 'Nombres', required: true, maxlength: 60 },
        { name: 'apellidos', label: 'Apellidos', required: true, maxlength: 60 },
        { name: 'correo', label: 'Correo', type: 'email', maxlength: 120 },
      ], (d) => this.cu.registrarDocente.ejecutar(d));
      if (!r) return;
      notificar(`Se registró a ${r.nombre}.`, 'exito');
      await this.contexto.recargar();
      await this.cargar();
    });
    await this.cargar();
  }

  async cargar() {
    const filas = await this.cu.listarDocentes.ejecutar();
    this.contexto.migas([{ texto: 'Administración' }, { texto: 'Docentes' }]);
    document.title = 'Docentes · Registro de Asistencia';
    this.raiz.innerHTML = html`
      ${cabecera({ titulo: 'Plantel docente', meta: 'Los docentes registran la asistencia y firman las planillas de sus cursos.', acciones: boton({ texto: 'Nuevo docente', icono: 'mas', accion: 'nuevo', variante: 'primario' }) })}
      <section class="panel panel--tabla"><div class="tabla-scroll"><table class="tabla">
        <thead><tr><th scope="col" class="izq">Docente</th><th scope="col" class="izq">Correo</th><th scope="col" class="izq">Cursos del periodo</th></tr></thead>
        <tbody>${filas.map((d) => html`<tr>
          <th scope="row" class="izq"><span class="persona"><span class="iniciales">${d.iniciales}</span>${d.nombre}</span></th>
          <td class="izq texto-chico">${d.correo ?? '—'}</td>
          <td class="izq">${d.cursos.length ? d.cursos.join(' · ') : html`<span class="texto-tenue">Sin cursos</span>`}</td>
        </tr>`)}</tbody></table></div></section>`;
  }
}

// ==================================================================== Estructura
const SECCIONES = {
  carrera: { titulo: 'Carreras', icono: 'capas', columnas: [['Nombre', (x) => html`<strong>${x.nombre}</strong>`], ['Facultad', (x) => x.facultad], ['Semestres', (x) => x.semestres, 'num'], ['Materias', (x) => x.materias, 'num'], ['Estudiantes', (x) => x.estudiantes, 'num']] },
  materia: { titulo: 'Materias', icono: 'libro', columnas: [['Sigla', (x) => html`<code>${x.sigla}</code>`], ['Nombre', (x) => html`<strong>${x.nombre}</strong>`], ['Carrera', (x) => x.carrera], ['Semestre', (x) => x.semestre, 'num'], ['Cursos', (x) => x.cursos, 'num']] },
  periodo: { titulo: 'Periodos académicos', icono: 'calendario', columnas: [['Nombre', (x) => html`<strong>${x.nombre}</strong> ${x.vigente ? etiqueta({ texto: 'Vigente', tono: 'exito' }) : ''}`], ['Inicio', (x) => fechaLarga(x.inicio)], ['Fin', (x) => fechaLarga(x.fin)], ['Cursos', (x) => x.cursos, 'num']] },
  aula: { titulo: 'Aulas y laboratorios', icono: 'puerta', columnas: [['Nombre', (x) => html`<strong>${x.nombre}</strong>`], ['Capacidad', (x) => x.capacidad, 'num'], ['Ubicación', (x) => x.ubicacion ?? '—'], ['Cursos', (x) => x.cursos, 'num']] },
};

export class PaginaEstructura {
  constructor({ cu, contexto }) { this.cu = cu; this.contexto = contexto; }

  async montar(raiz) {
    this.raiz = raiz;
    raiz.addEventListener('click', (e) => this.#alHacerClic(e));
    await this.cargar();
  }

  async cargar() {
    this.datos = await this.cu.obtenerEstructura.ejecutar();
    this.contexto.migas([{ texto: 'Administración' }, { texto: 'Estructura académica' }]);
    document.title = 'Estructura académica · Registro de Asistencia';
    const listas = { carrera: this.datos.carreras, materia: this.datos.materias, periodo: this.datos.periodos, aula: this.datos.aulas };
    this.raiz.innerHTML = html`
      ${cabecera({ titulo: 'Estructura académica', meta: 'Carreras, materias, periodos y aulas. No se puede eliminar lo que está en uso.' })}
      ${Object.entries(SECCIONES).map(([tipo, s]) => html`
        <section class="panel panel--tabla" aria-labelledby="sec-${tipo}">
          <header class="panel__cabecera"><h2 id="sec-${tipo}" class="titulo-seccion">${iconos[s.icono]}${s.titulo}</h2>${boton({ texto: 'Agregar', icono: 'mas', accion: 'agregar', variante: 'fantasma', datos: { tipo } })}</header>
          ${listas[tipo].length === 0 ? vacio('Sin registros.') : html`
          <div class="tabla-scroll"><table class="tabla">
            <thead><tr>${s.columnas.map(([t, , cl]) => html`<th scope="col" class="${cl === 'num' ? '' : 'izq'}">${t}</th>`)}<th scope="col"><span class="visualmente-oculto">Eliminar</span></th></tr></thead>
            <tbody>${listas[tipo].map((x) => html`<tr>${s.columnas.map(([, v, cl]) => html`<td class="${cl === 'num' ? '' : 'izq'}">${v(x)}</td>`)}
              <td class="der"><button type="button" class="boton-icono" data-accion="eliminar" data-tipo="${tipo}" data-id="${x.id}" data-nombre="${x.nombre}" aria-label="Eliminar ${x.nombre}">${iconos.basura}</button></td></tr>`)}</tbody>
          </table></div>`}
        </section>`)}`;
  }

  async #alHacerClic(e) {
    const el = e.target.closest('[data-accion]');
    if (!el) return;
    const tipo = el.dataset.tipo;
    try {
      if (el.dataset.accion === 'eliminar') {
        if (!(await confirmar({ titulo: 'Eliminar', mensaje: `¿Eliminar "${el.dataset.nombre}"?`, textoConfirmar: 'Eliminar', peligro: true }))) return;
        await this.cu.eliminarElementoEstructura.ejecutar({ tipo, id: el.dataset.id });
        notificar(`Se eliminó "${el.dataset.nombre}".`, 'info');
      } else {
        const formularios = {
          carrera: [{ name: 'nombre', label: 'Nombre', required: true }, { name: 'facultad', label: 'Facultad', required: true }, { name: 'semestres', label: 'Semestres', type: 'number', required: true, min: 1, max: 12, value: 10 }],
          materia: [
            { name: 'carreraId', label: 'Carrera', type: 'select', required: true, placeholder: 'Selecciona…', options: this.datos.carreras.map((c) => ({ value: c.id, label: c.nombre })) },
            { name: 'semestre', label: 'Semestre', type: 'number', required: true, min: 1, max: 12, value: 1 },
            { name: 'sigla', label: 'Sigla', required: true, placeholder: 'Ej.: INF-330', maxlength: 10 },
            { name: 'nombre', label: 'Nombre', required: true, maxlength: 80 }],
          periodo: [{ name: 'nombre', label: 'Nombre', required: true, placeholder: 'Ej.: Semestre 1-2027' }, { name: 'inicio', label: 'Inicio', type: 'date', required: true }, { name: 'fin', label: 'Fin', type: 'date', required: true }],
          aula: [{ name: 'nombre', label: 'Nombre', required: true }, { name: 'capacidad', label: 'Capacidad', type: 'number', required: true, min: 1, max: 500, value: 40 }, { name: 'ubicacion', label: 'Ubicación' }],
        };
        const r = await dialogoAlta(`Agregar: ${SECCIONES[tipo].titulo.toLowerCase()}`, formularios[tipo], (datos) => this.cu.agregarElementoEstructura.ejecutar({ tipo, datos }));
        if (!r) return;
        notificar(`Se registró "${r.nombre}".`, 'exito');
      }
      await this.contexto.recargar();
      await this.cargar();
    } catch (error) { notificar(mensajeDeError(error), 'error'); }
  }
}

// ==================================================================== Reglamento
export class PaginaReglamento {
  constructor({ cu, contexto }) { this.cu = cu; this.contexto = contexto; }

  async montar(raiz) {
    this.raiz = raiz;
    this.render();
  }

  render() {
    const u = this.contexto.universidad;
    const p = u.politica;
    this.contexto.migas([{ texto: 'Administración' }, { texto: 'Reglamento' }]);
    document.title = 'Reglamento · Registro de Asistencia';
    this.raiz.innerHTML = html`
      ${cabecera({ titulo: 'Reglamento de asistencia', meta: 'Reglas con las que se calculan los porcentajes y la habilitación al examen final. Los cambios recalculan todos los reportes.' })}
      <div class="columnas">
        <section class="panel">
          <form id="form-reglamento" class="formulario" novalidate>
            <label class="campo"><span>Mínimo para rendir el examen final: <output id="o-examen">${p.umbralExamen}</output> %</span>
              <input type="range" name="umbralExamen" min="50" max="100" value="${p.umbralExamen}"></label>
            <label class="campo"><span>Mínimo con excepción (justificativos): <output id="o-excepcion">${p.umbralExcepcion || 'sin excepción'}</output>${p.umbralExcepcion ? ' %' : ''}</span>
              <input type="range" name="umbralExcepcion" min="0" max="100" value="${p.umbralExcepcion}"><small class="campo__ayuda">0 desactiva las excepciones.</small></label>
            <label class="campo"><span>Mínimo en clases prácticas</span>
              <select name="umbralPractica"><option value="">Igual que la teoría</option>${[80, 85, 90, 95, 100].map((v) => html`<option value="${v}" ${p.umbralPractica === v ? 'selected' : ''}>${v} %</option>`)}</select></label>
            <label class="campo campo--check"><input type="checkbox" name="tardanzaCuentaComoAsistencia" ${p.tardanzaCuentaComoAsistencia ? 'checked' : ''}><span>La tardanza cuenta como asistencia</span></label>
            <label class="campo"><span>Tardanzas que equivalen a una falta</span>
              <select name="tardanzasPorFalta">${[0, 2, 3, 4, 5].map((n) => html`<option value="${n}" ${n === p.tardanzasPorFalta ? 'selected' : ''}>${n ? `${n} tardanzas = 1 falta` : 'No se convierten'}</option>`)}</select></label>
            <label class="campo"><span>Firma por coordinación académica</span><input name="coordinacion" value="${u.coordinacion ?? ''}" maxlength="80" required></label>
            <p class="dialogo__error" role="alert" hidden></p>
            <div>${boton({ texto: 'Guardar reglamento', icono: 'check', variante: 'primario', accion: 'guardar' })}</div>
          </form>
        </section>
        <section class="panel">
          <h2 class="titulo-seccion">Cómo se aplica</h2>
          <ul class="reglas" id="reglas"></ul>
          <p class="texto-tenue texto-chico">Referencia: en universidades privadas de Bolivia es habitual exigir el 80 % para el examen final (por ejemplo UPSA, UPDS, USIP) y admitir excepciones con justificativos desde el 70 %.</p>
        </section>
      </div>`;
    const form = this.raiz.querySelector('#form-reglamento');
    const actualizar = () => {
      const ex = Number(form.umbralExamen.value);
      const exc = Number(form.umbralExcepcion.value);
      this.raiz.querySelector('#o-examen').value = ex;
      this.raiz.querySelector('#o-excepcion').value = exc || 'sin excepción';
      this.raiz.querySelector('#reglas').innerHTML = html`
        <li>${etiquetaSituacion('habilitado')} con ${ex} % o más de asistencia.</li>
        ${exc ? html`<li>${etiquetaSituacion('requiere-excepcion')} entre ${exc} % y ${ex} %: puede rendir si coordinación aprueba su justificativo (${etiquetaSituacion('habilitado-excepcion')}).</li>` : ''}
        <li>${etiquetaSituacion('inhabilitado')} por debajo de ${exc || ex} %${form.umbralPractica.value ? ` o con menos de ${form.umbralPractica.value} % en prácticas` : ''}.</li>
        <li>Las licencias justificadas no se computan.${form.tardanzasPorFalta.value !== '0' ? ` Cada ${form.tardanzasPorFalta.value} tardanzas cuentan como 1 falta.` : ''}</li>`.toString();
    };
    form.addEventListener('input', actualizar);
    actualizar();
    form.addEventListener('click', async (e) => {
      if (e.target.closest('[data-accion]')?.dataset.accion !== 'guardar') return;
      const error = form.querySelector('.dialogo__error');
      error.hidden = true;
      try {
        await this.cu.actualizarReglamento.ejecutar({
          umbralExamen: Number(form.umbralExamen.value),
          umbralExcepcion: Number(form.umbralExcepcion.value),
          umbralPractica: form.umbralPractica.value ? Number(form.umbralPractica.value) : null,
          tardanzaCuentaComoAsistencia: form.tardanzaCuentaComoAsistencia.checked,
          tardanzasPorFalta: Number(form.tardanzasPorFalta.value),
          coordinacion: form.coordinacion.value,
        });
        await this.contexto.recargar();
        notificar('Reglamento guardado. Los reportes se recalculan con las nuevas reglas.', 'exito');
        this.render();
      } catch (err) {
        error.textContent = mensajeDeError(err);
        error.hidden = false;
      }
    });
  }
}
