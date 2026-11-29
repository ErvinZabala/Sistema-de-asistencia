import { html } from '../util/html.js';
import { iconos } from '../util/iconos.js';
import { formatearFecha, resumenHorario } from '../util/formato.js';
import { mensajeDeError } from '../util/errores.js';
import { abrirDialogo, campos, confirmar } from '../componentes/dialogo.js';
import { abrirGestorHorario } from '../componentes/gestorHorario.js';
import { notificar } from '../componentes/notificaciones.js';
import { movimientoReducido } from '../util/movimiento.js';

const fechaCorta = (iso) => formatearFecha(iso, { day: 'numeric', month: 'short', year: 'numeric' });

/**
 * Controlador de la vista "Estructura académica": niveles/carreras, áreas/materias,
 * periodos, aulas y paralelos/grupos de la institución activa.
 * El vocabulario cambia según la plantilla (colegio o universidad).
 */
export class PaginaEstructura {
  constructor(deps) {
    this.casos = deps;
    this.contexto = deps.contexto;
  }

  async montar(raiz, { consulta }) {
    this.raiz = raiz;
    await this.cargar();
    if (consulta.seccion) this.raiz.querySelector(`#seccion-${consulta.seccion}`)?.scrollIntoView({ block: 'start' });
  }

  async cargar() {
    this.datos = await this.casos.obtenerEstructura.ejecutar({ institucionId: this.contexto.activaId });
    this.render();
  }

  /** Definición declarativa de cada sección (columnas de la tabla y campos del formulario). */
  #secciones() {
    const d = this.datos;
    const inst = d.institucion;
    const et = inst.etiquetas;
    const esUni = inst.tipo === 'universidad';
    const opcionesProgramas = d.programas.map((p) => ({ value: p.id, label: p.nombre }));
    const opcionesPeriodos = d.periodos.map((p) => ({ value: p.id, label: `${p.nombre}${p.vigente ? ' (vigente)' : ''}` }));
    const opcionesAulas = d.aulas.map((a) => ({ value: a.id, label: `${a.nombre} (capacidad ${a.capacidad})` }));
    const opcionesAsignaturas = d.asignaturas.map((a) => ({
      value: a.id,
      label: `${a.sigla ? `${a.sigla} · ` : ''}${a.nombre} — ${a.programa}, ${a.etapaNombre}`,
    }));

    return [
      {
        tipo: 'programa',
        titulo: et.programas,
        icono: iconos.capas,
        descripcion: esUni ? 'Carreras que ofrece cada facultad y su duración en semestres.' : 'Niveles del subsistema regular y sus años de escolaridad.',
        columnas: [
          ['Nombre', (x) => html`<strong>${x.nombre}</strong>`],
          ...(esUni ? [['Facultad', (x) => x.unidadAcademica ?? '—']] : []),
          [esUni ? 'Semestres' : 'Años', (x) => x.etapas, 'num'],
          [et.asignaturas, (x) => x.asignaturas, 'num'],
          [et.cursos, (x) => x.cursos, 'num'],
        ],
        campos: [
          { name: 'nombre', label: 'Nombre', required: true, minlength: 3, maxlength: 80, placeholder: esUni ? 'Ej.: Ingeniería Civil' : 'Ej.: Secundaria' },
          ...(esUni ? [{ name: 'unidadAcademica', label: 'Facultad', maxlength: 80, placeholder: 'Ej.: Facultad de Ciencias y Tecnología' }] : []),
          { name: 'etapas', label: esUni ? 'Cantidad de semestres' : 'Cantidad de años de escolaridad', type: 'number', required: true, min: 1, max: inst.etapasMaximas, value: esUni ? 10 : 6 },
        ],
      },
      {
        tipo: 'asignatura',
        titulo: et.asignaturas,
        icono: iconos.libro,
        descripcion: esUni ? 'Materias del plan de estudios con su sigla.' : 'Áreas de saberes y conocimientos por año de escolaridad.',
        requisito: d.programas.length ? null : `Primero registra ${esUni ? 'una carrera' : 'un nivel'}.`,
        columnas: [
          ...(esUni ? [['Sigla', (x) => html`<code>${x.sigla ?? '—'}</code>`]] : []),
          ['Nombre', (x) => html`<strong>${x.nombre}</strong>`],
          [et.programa, (x) => x.programa],
          [et.etapa, (x) => x.etapaNombre],
          [et.cursos, (x) => x.cursos, 'num'],
        ],
        campos: [
          { name: 'programaId', label: et.programa, type: 'select', required: true, options: opcionesProgramas, placeholder: 'Selecciona…' },
          { name: 'etapa', label: esUni ? 'Semestre' : 'Año de escolaridad', type: 'number', required: true, min: 1, max: inst.etapasMaximas, value: 1 },
          { name: 'nombre', label: 'Nombre', required: true, minlength: 3, maxlength: 80, placeholder: esUni ? 'Ej.: Cálculo I' : 'Ej.: Matemática' },
          ...(esUni ? [{ name: 'sigla', label: 'Sigla', maxlength: 10, placeholder: 'Ej.: MAT-101', ayuda: 'Formato LETRAS-NÚMEROS.' }] : []),
        ],
      },
      {
        tipo: 'periodo',
        titulo: et.periodos,
        icono: iconos.calendario,
        descripcion: 'Solo se registra asistencia dentro de las fechas del periodo.',
        columnas: [
          ['Nombre', (x) => html`<strong>${x.nombre}</strong> ${x.vigente ? html`<span class="insignia insignia--exito insignia--mini">Vigente</span>` : ''}`],
          ['Inicio', (x) => fechaCorta(x.inicio)],
          ['Fin', (x) => fechaCorta(x.fin)],
          [et.cursos, (x) => x.cursos, 'num'],
        ],
        campos: [
          { name: 'nombre', label: 'Nombre', required: true, minlength: 3, maxlength: 40, placeholder: esUni ? 'Ej.: Semestre 1-2027' : 'Ej.: Gestión 2027' },
          { name: 'inicio', label: 'Inicio', type: 'date', required: true },
          { name: 'fin', label: 'Fin', type: 'date', required: true },
        ],
      },
      {
        tipo: 'aula',
        titulo: 'Aulas y ambientes',
        icono: iconos.puerta,
        descripcion: 'La capacidad limita el cupo de los cursos y evita choques de horario.',
        columnas: [
          ['Nombre', (x) => html`<strong>${x.nombre}</strong>`],
          ['Capacidad', (x) => x.capacidad, 'num'],
          ['Ubicación', (x) => x.ubicacion ?? '—'],
          [et.cursos, (x) => x.cursos, 'num'],
        ],
        campos: [
          { name: 'nombre', label: 'Nombre', required: true, minlength: 2, maxlength: 40, placeholder: 'Ej.: Aula 204' },
          { name: 'capacidad', label: 'Capacidad (personas)', type: 'number', required: true, min: 1, max: 500, value: 30 },
          { name: 'ubicacion', label: 'Ubicación', maxlength: 60, placeholder: 'Ej.: Bloque B, piso 2' },
        ],
      },
      {
        tipo: 'curso',
        titulo: et.cursos,
        icono: iconos.usuarios,
        descripcion: esUni
          ? 'Cada grupo es una materia dictada en un periodo, con su docente, aula, cupo y horario.'
          : 'Cada paralelo agrupa a los estudiantes de un año de escolaridad; la asistencia se toma por jornada.',
        requisito: (esUni ? d.asignaturas.length : d.programas.length) && d.periodos.length
          ? null
          : `Primero registra ${esUni ? 'materias' : 'niveles'} y ${et.periodo === 'Gestión' ? 'una gestión' : 'un periodo académico'}.`,
        columnas: [
          ['Nombre', (x) => html`<a href="#/curso/${x.id}"><strong>${x.nombre}</strong></a>${esUni && x.paralelo ? html` <span class="texto-tenue">· ${et.curso} ${x.paralelo}</span>` : ''}`],
          [et.docente, (x) => x.docente],
          [et.periodo, (x) => x.periodo?.nombre ?? '—'],
          ['Aula', (x) => x.aula?.nombre ?? '—'],
          ['Horario', (x) => html`<span class="texto-mini">${resumenHorario(x.horario)}</span>`],
          ['Inscritos', (x) => `${x.totalEstudiantes}/${x.cupo}`, 'num'],
        ],
        accionExtra: { texto: 'Horario', icono: iconos.reloj },
        campos: [
          ...(esUni
            ? [{ name: 'asignaturaId', label: 'Materia', type: 'select', required: true, options: opcionesAsignaturas, placeholder: 'Selecciona la materia…' }]
            : [
              { name: 'programaId', label: 'Nivel', type: 'select', required: true, options: opcionesProgramas, placeholder: 'Selecciona…' },
              { name: 'etapa', label: 'Año de escolaridad', type: 'number', required: true, min: 1, max: inst.etapasMaximas, value: 1 },
            ]),
          { name: 'paralelo', label: esUni ? 'Grupo' : 'Paralelo', required: true, maxlength: 4, placeholder: esUni ? 'Ej.: SA' : 'Ej.: A', pattern: '[A-Za-z0-9]{1,4}' },
          { name: 'periodoId', label: et.periodo, type: 'select', required: true, options: opcionesPeriodos, value: d.periodoVigenteId },
          { name: 'docente', label: et.docente, required: true, minlength: 3, maxlength: 60, placeholder: esUni ? 'Ej.: Lic. Ana Pérez' : 'Ej.: Prof. Luis Ortiz', autocomplete: 'off' },
          { name: 'aulaId', label: 'Aula principal', type: 'select', options: opcionesAulas, placeholder: 'Sin aula asignada' },
          { name: 'cupo', label: 'Cupo', type: 'number', min: 1, max: 200, ayuda: 'Si lo dejas vacío, se usa la capacidad del aula.' },
        ],
      },
    ];
  }

  render() {
    const d = this.datos;
    const inst = d.institucion;
    const secciones = this.#secciones();
    document.title = `Estructura · ${inst.nombre}`;

    this.raiz.innerHTML = html`
      <section class="encabezado-pagina">
        <div>
          <h1>Estructura académica</h1>
          <p class="texto-tenue">Configura cómo está organizada ${inst.nombre}: ${secciones.map((s) => s.titulo.toLowerCase()).join(', ')}.</p>
        </div>
      </section>

      <nav class="indice-secciones" aria-label="Secciones de la estructura">
        ${secciones.map((s) => html`<button type="button" class="chip" data-ir="${s.tipo}">${s.icono} ${s.titulo} <span class="chip__contador">${this.#lista(s.tipo).length}</span></button>`)}
      </nav>

      ${secciones.map((s) => {
        const filas = this.#lista(s.tipo);
        return html`
          <section class="panel seccion-estructura" id="seccion-${s.tipo}" aria-labelledby="titulo-${s.tipo}">
            <div class="fila-entre seccion-estructura__cabecera">
              <div>
                <h2 id="titulo-${s.tipo}" class="titulo-seccion">${s.icono} ${s.titulo}</h2>
                <p class="texto-tenue texto-mini">${s.descripcion}</p>
              </div>
              <button type="button" class="boton boton--secundario" data-agregar="${s.tipo}" ${s.requisito ? 'disabled' : ''}>${iconos.mas} Agregar</button>
            </div>
            ${s.requisito ? html`<p class="aviso">${iconos.alerta} ${s.requisito}</p>` : ''}
            ${filas.length === 0
              ? html`<p class="vacio vacio--compacto">Sin registros todavía.</p>`
              : html`
                <div class="tabla-contenedor">
                  <table class="tabla tabla--compacta">
                    <thead><tr>${s.columnas.map(([t, , clase]) => html`<th scope="col" class="${clase ?? ''}">${t}</th>`)}<th scope="col"><span class="visualmente-oculto">Acciones</span></th></tr></thead>
                    <tbody>
                      ${filas.map((x) => html`<tr>
                        ${s.columnas.map(([, valor, clase]) => html`<td class="${clase ?? ''}">${valor(x)}</td>`)}
                        <td class="acciones-fila">
                          ${s.accionExtra ? html`<button type="button" class="boton boton--fantasma boton--chico" data-horario="${x.id}">${s.accionExtra.icono} ${s.accionExtra.texto}</button>` : ''}
                          <button type="button" class="boton-icono boton-icono--suave" data-eliminar="${s.tipo}" data-id="${x.id}" data-nombre="${x.nombre}" aria-label="Eliminar ${x.nombre}">${iconos.basura}</button>
                        </td>
                      </tr>`)}
                    </tbody>
                  </table>
                </div>`}
          </section>`;
      })}`;

    this.raiz.querySelectorAll('[data-ir]').forEach((b) => b.addEventListener('click', () => {
      this.raiz.querySelector(`#seccion-${b.dataset.ir}`)?.scrollIntoView({ behavior: movimientoReducido() ? 'auto' : 'smooth', block: 'start' });
    }));
    this.raiz.querySelectorAll('[data-agregar]').forEach((b) => b.addEventListener('click', () => {
      this.#agregar(secciones.find((s) => s.tipo === b.dataset.agregar));
    }));
    this.raiz.querySelectorAll('[data-eliminar]').forEach((b) => b.addEventListener('click', () => this.#eliminar(b.dataset)));
    this.raiz.querySelectorAll('[data-horario]').forEach((b) => b.addEventListener('click', () => this.#horario(b.dataset.horario)));
  }

  #lista(tipo) {
    return { programa: this.datos.programas, asignatura: this.datos.asignaturas, periodo: this.datos.periodos, aula: this.datos.aulas, curso: this.datos.cursos }[tipo];
  }

  async #agregar(seccion) {
    const singular = { programa: this.datos.institucion.etiquetas.programa, asignatura: this.datos.institucion.etiquetas.asignatura, periodo: this.datos.institucion.etiquetas.periodo, aula: 'Aula', curso: this.datos.institucion.etiquetas.curso }[seccion.tipo];
    const institucionId = this.contexto.activaId;
    const resultado = await abrirDialogo({
      titulo: `Nuevo: ${singular.toLowerCase()}`,
      cuerpo: campos(seccion.campos),
      acciones: [{ texto: 'Cancelar', valor: 'cancelar' }, { texto: 'Guardar', valor: 'enviar', variante: 'primario' }],
      alEnviar: (fd) => {
        const datos = Object.fromEntries([...fd.entries()].map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]));
        Object.keys(datos).forEach((k) => { if (datos[k] === '') datos[k] = null; });
        if (seccion.tipo === 'curso') return this.casos.crearCurso.ejecutar({ institucionId, ...datos });
        return this.casos.agregarElementoEstructura.ejecutar({ institucionId, tipo: seccion.tipo, datos });
      },
    });
    if (resultado && typeof resultado === 'object') {
      await this.cargar();
      await this.contexto.recargar();
      notificar(`Se registró "${resultado.nombre}".`, 'exito');
      this.raiz.querySelector(`#seccion-${seccion.tipo}`)?.scrollIntoView({ block: 'start' });
    }
  }

  async #eliminar({ eliminar: tipo, id, nombre }) {
    const ok = await confirmar({
      titulo: 'Eliminar',
      mensaje: `¿Eliminar "${nombre}"? No se puede deshacer.`,
      textoConfirmar: 'Eliminar',
      peligro: true,
    });
    if (!ok) return;
    try {
      if (tipo === 'curso') await this.casos.eliminarCurso.ejecutar({ cursoId: id });
      else await this.casos.eliminarElementoEstructura.ejecutar({ institucionId: this.contexto.activaId, tipo, id });
      await this.cargar();
      await this.contexto.recargar();
      notificar(`Se eliminó "${nombre}".`, 'info');
    } catch (error) {
      notificar(mensajeDeError(error), 'error');
    }
  }

  async #horario(cursoId) {
    const curso = this.datos.cursos.find((c) => c.id === cursoId);
    const cambio = await abrirGestorHorario({ curso, aulas: this.datos.aulas, ...this.casos });
    if (cambio) {
      await this.cargar();
      notificar('Horario actualizado.', 'exito');
    }
  }
}
