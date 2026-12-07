import './componentes/notificaciones.js';
import { html } from './util/html.js';
import { iconos } from './util/iconos.js';
import { formatearFecha } from './util/formato.js';
import { Enrutador } from './enrutador.js';
import { confirmar } from './componentes/dialogo.js';
import { notificar } from './componentes/notificaciones.js';
import { mensajeDeError } from './util/errores.js';
import { PaginaHoy, PaginaMisCursos, PaginaRegistro } from './paginas/docencia.js';
import { PaginaPlanilla } from './paginas/planilla.js';
import { PaginaPlanillas, PaginaConsolidado, PaginaHabilitados, PaginaExcepciones } from './paginas/coordinacion.js';
import {
  PaginaCursos, PaginaCurso, PaginaEstudiantes, PaginaEstudiante, PaginaDocentes, PaginaEstructura, PaginaReglamento,
} from './paginas/administracion.js';

const ROLES = {
  docente: { nombre: 'Docente', inicio: '#/hoy' },
  coordinacion: { nombre: 'Coordinación', inicio: '#/planillas' },
  administracion: { nombre: 'Administración', inicio: '#/cursos' },
};

/** Menú por rol: cada rol ve solo sus tareas. */
const MENU = {
  docente: [{ titulo: 'Docencia', items: [
    { nav: 'hoy', href: '#/hoy', icono: 'reloj', texto: 'Clases de hoy' },
    { nav: 'mis-cursos', href: '#/mis-cursos', icono: 'libro', texto: 'Mis cursos' },
  ] }],
  coordinacion: [{ titulo: 'Coordinación', items: [
    { nav: 'planillas', href: '#/planillas', icono: 'bandeja', texto: 'Planillas', contador: 'planillasPorValidar' },
    { nav: 'habilitados', href: '#/habilitados', icono: 'habilitado', texto: 'Habilitados para examen' },
    { nav: 'excepciones', href: '#/excepciones', icono: 'escudo', texto: 'Excepciones', contador: 'excepcionesPendientes' },
    { nav: 'consolidado', href: '#/consolidado', icono: 'grafico', texto: 'Consolidado' },
  ] }],
  administracion: [{ titulo: 'Administración', items: [
    { nav: 'cursos', href: '#/cursos', icono: 'calendario', texto: 'Cursos y horarios' },
    { nav: 'estudiantes', href: '#/estudiantes', icono: 'usuarios', texto: 'Estudiantes' },
    { nav: 'docentes', href: '#/docentes', icono: 'persona', texto: 'Docentes' },
    { nav: 'estructura', href: '#/estructura', icono: 'capas', texto: 'Estructura académica' },
    { nav: 'reglamento', href: '#/reglamento', icono: 'ajustes', texto: 'Reglamento' },
  ] }],
};

/**
 * Punto de entrada de la presentación. Recibe los casos de uso ya construidos
 * (inyección de dependencias): la UI nunca crea repositorios ni toca el almacenamiento.
 */
export async function iniciarApp(raiz, { casosDeUso: cu, preferencias, reiniciarDemo }) {
  raiz.innerHTML = html`
    <a class="saltar" href="#contenido">Saltar al contenido</a>
    <div class="app">
      <aside class="lateral no-imprimir" aria-label="Navegación principal"></aside>
      <div class="principal">
        <header class="superior no-imprimir">
          <nav class="migas" aria-label="Ruta"></nav>
          <span class="superior__fecha"></span>
        </header>
        <main id="contenido" class="contenido" tabindex="-1"></main>
      </div>
    </div>
    <app-toast></app-toast>`;

  const lateral = raiz.querySelector('.lateral');
  const migas = raiz.querySelector('.migas');

  /** Contexto compartido por las páginas: rol activo, docente simulado y universidad. */
  const contexto = {
    rol: ROLES[preferencias.obtener('rol')] ? preferencias.obtener('rol') : 'coordinacion',
    docenteId: preferencias.obtener('docenteId'),
    universidad: null,
    docentes: [],
    get docente() { return this.docentes.find((d) => d.id === this.docenteId) ?? null; },
    /** Quién firma las acciones según el rol activo. */
    get actor() { return this.rol === 'docente' ? this.docente?.nombre : this.universidad?.coordinacion; },
    migas(items) {
      migas.innerHTML = html`${items.map((m, i) => html`${i ? html`<span aria-hidden="true">/</span>` : ''}${m.href
        ? html`<a href="${m.href}">${m.texto}</a>` : html`<strong>${m.texto}</strong>`}`)}`;
    },
    async recargar() {
      this.universidad = await cu.obtenerUniversidad.ejecutar();
      this.docentes = await cu.listarDocentes.ejecutar();
      if (!this.docente) this.docenteId = this.docentes.find((d) => d.cursos.length)?.id ?? this.docentes[0]?.id ?? null;
      pintarLateral();
    },
  };

  function pintarLateral() {
    const u = contexto.universidad;
    lateral.innerHTML = html`
      <a class="logotipo" href="${ROLES[contexto.rol].inicio}"><span class="logotipo__marca">${iconos.check}</span>Registro de Asistencia</a>
      <div class="institucion">
        <strong>${u.nombre}</strong>
        <span>${u.periodoVigente ? `${u.periodoVigente.nombre} · vigente` : 'Sin periodo vigente'}</span>
      </div>
      ${MENU[contexto.rol].map((g) => html`
        <nav class="grupo-nav" aria-label="${g.titulo}">
          <p class="grupo-nav__titulo">${g.titulo}</p>
          ${g.items.map((i) => html`<a class="enlace" data-nav="${i.nav}" href="${i.href}">${iconos[i.icono]}<span>${i.texto}</span>${
            i.contador && u[i.contador] ? html`<span class="enlace__contador" aria-label="${u[i.contador]} pendientes">${u[i.contador]}</span>` : ''}</a>`)}
        </nav>`)}
      <div class="lateral__pie">
        ${contexto.rol === 'docente' ? html`
          <label class="campo campo--compacto"><span>Docente</span>
            <select data-accion="docente">${contexto.docentes.map((d) => html`<option value="${d.id}" ${d.id === contexto.docenteId ? 'selected' : ''}>${d.nombre}</option>`)}</select>
          </label>` : ''}
        <div class="ver-como" role="radiogroup" aria-label="Ver como">
          ${Object.entries(ROLES).map(([clave, r]) => html`<button type="button" role="radio" aria-checked="${clave === contexto.rol}" data-rol="${clave}">${r.nombre === 'Administración' ? 'Admin.' : r.nombre}</button>`)}
        </div>
        <div class="usuario">
          <span class="iniciales">${contexto.rol === 'docente' ? contexto.docente?.iniciales ?? '—' : contexto.rol === 'coordinacion' ? 'CO' : 'RA'}</span>
          <div><strong>${contexto.rol === 'docente' ? contexto.docente?.nombre ?? 'Docente' : contexto.rol === 'coordinacion' ? u.coordinacion : 'Registro académico'}</strong>
            <small>${ROLES[contexto.rol].nombre}</small></div>
        </div>
        <button type="button" class="boton boton--fantasma boton--chico" data-accion="reiniciar">${iconos.reiniciar}Restablecer demo</button>
      </div>`;
    lateral.querySelectorAll('[data-nav]').forEach((a) => {
      const activo = a.dataset.nav === enrutador?.rutaActual?.nav?.(contexto.rol);
      a.classList.toggle('enlace--activo', activo);
      if (activo) a.setAttribute('aria-current', 'page');
    });
  }

  const deps = { cu, contexto, navegar: (h) => enrutador.navegar(h) };
  const ruta = (patron, Pagina, nav, claves = []) => ({ patron, claves, nav: typeof nav === 'function' ? nav : () => nav, crear: () => new Pagina(deps) });
  const porRol = (docente, otro) => (rol) => (rol === 'docente' ? docente : otro);
  const enrutador = new Enrutador({
    contenedor: raiz.querySelector('#contenido'),
    rutas: [
      { patron: /^\/?$/, nav: () => null, crear: () => ({ montar: () => enrutador.navegar(ROLES[contexto.rol].inicio) }) },
      ruta(/^\/hoy$/, PaginaHoy, 'hoy'),
      ruta(/^\/mis-cursos$/, PaginaMisCursos, 'mis-cursos'),
      ruta(/^\/clase\/([^/]+)$/, PaginaRegistro, porRol('mis-cursos', 'planillas'), ['id']),
      ruta(/^\/planilla\/([^/]+)$/, PaginaPlanilla, porRol('mis-cursos', 'planillas'), ['id']),
      ruta(/^\/planillas$/, PaginaPlanillas, 'planillas'),
      ruta(/^\/habilitados$/, PaginaHabilitados, porRol('mis-cursos', 'habilitados')),
      ruta(/^\/excepciones$/, PaginaExcepciones, 'excepciones'),
      ruta(/^\/consolidado$/, PaginaConsolidado, 'consolidado'),
      ruta(/^\/cursos$/, PaginaCursos, 'cursos'),
      ruta(/^\/curso\/([^/]+)$/, PaginaCurso, 'cursos', ['id']),
      ruta(/^\/estudiantes$/, PaginaEstudiantes, 'estudiantes'),
      ruta(/^\/estudiante\/([^/]+)$/, PaginaEstudiante, (rol) => (rol === 'administracion' ? 'estudiantes' : 'habilitados'), ['id']),
      ruta(/^\/docentes$/, PaginaDocentes, 'docentes'),
      ruta(/^\/estructura$/, PaginaEstructura, 'estructura'),
      ruta(/^\/reglamento$/, PaginaReglamento, 'reglamento'),
    ],
  });
  enrutador.alNavegar = (r) => {
    enrutador.rutaActual = r;
    lateral.querySelectorAll('[data-nav]').forEach((a) => {
      const activo = Boolean(r) && a.dataset.nav === r.nav(contexto.rol);
      a.classList.toggle('enlace--activo', activo);
      if (activo) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    contexto.migas([]);
  };

  await contexto.recargar();
  raiz.querySelector('.superior__fecha').textContent = formatearFecha(contexto.universidad.hoy);

  lateral.addEventListener('click', async (e) => {
    const rol = e.target.closest('[data-rol]')?.dataset.rol;
    if (rol && rol !== contexto.rol) {
      if (enrutador.paginaActual?.puedeSalir && !(await enrutador.paginaActual.puedeSalir())) return;
      contexto.rol = rol;
      preferencias.guardar('rol', rol);
      enrutador.paginaActual = null;
      pintarLateral();
      enrutador.navegar(ROLES[rol].inicio);
      return;
    }
    if (e.target.closest('[data-accion="reiniciar"]')) {
      const ok = await confirmar({
        titulo: 'Restablecer la demo',
        mensaje: 'Se borrarán los cambios hechos en este navegador y se cargará de nuevo la universidad de demostración.',
        textoConfirmar: 'Restablecer',
        peligro: true,
      });
      if (!ok) return;
      try {
        await reiniciarDemo();
        await contexto.recargar();
        enrutador.paginaActual = null;
        enrutador.navegar(ROLES[contexto.rol].inicio);
        notificar('Datos de demostración restablecidos.', 'exito');
      } catch (error) {
        notificar(mensajeDeError(error), 'error');
      }
    }
  });
  lateral.addEventListener('change', (e) => {
    if (e.target.matches('[data-accion="docente"]')) {
      contexto.docenteId = e.target.value;
      preferencias.guardar('docenteId', e.target.value);
      pintarLateral();
      enrutador.paginaActual = null;
      enrutador.navegar('#/hoy');
    }
  });

  return enrutador.iniciar();
}
