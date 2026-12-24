import './componentes/notificaciones.js';
import { html } from './util/html.js';
import { iconos } from './util/iconos.js';
import { fechaDia } from './util/formato.js';
import { Enrutador } from './enrutador.js';
import { confirmar } from './componentes/dialogo.js';
import { notificar } from './componentes/notificaciones.js';
import { mensajeDeError } from './util/errores.js';
import { PaginaInicio } from './paginas/inicio.js';
import { PaginaLista, PaginaRegistro } from './paginas/maestro.js';
import { PaginaHoy, PaginaSeguimiento, PaginaCaso, PaginaLicencias } from './paginas/regencia.js';
import {
  PaginaResumen, PaginaCentralizador, PaginaEstudiantes, PaginaEstudiante, PaginaParalelos, PaginaGestion,
} from './paginas/direccion.js';

const ROLES = {
  maestro: { nombre: 'Maestra/o', inicio: '#/lista' },
  regencia: { nombre: 'Regencia', inicio: '#/hoy' },
  direccion: { nombre: 'Dirección', inicio: '#/resumen' },
};

/** Menú por rol: cada rol ve solo sus tareas, con nombres de una palabra que caben en el celular. */
const MENU = {
  maestro: [
    { nav: 'lista', href: '#/lista', icono: 'lista', texto: 'Pasar lista' },
    { nav: 'registro', href: '#/registro', icono: 'libro', texto: 'Mi registro' },
  ],
  regencia: [
    { nav: 'hoy', href: '#/hoy', icono: 'reloj', texto: 'Hoy' },
    { nav: 'seguimiento', href: '#/seguimiento', icono: 'telefono', texto: 'Seguimiento', contador: 'alertasSinAtender', aria: 'alertas sin atender' },
    { nav: 'licencias', href: '#/licencias', icono: 'calendario', texto: 'Licencias' },
    { nav: 'registro', href: '#/registro', icono: 'libro', texto: 'Registro' },
    { nav: 'estudiantes', href: '#/estudiantes', icono: 'usuarios', texto: 'Estudiantes' },
  ],
  direccion: [
    { nav: 'resumen', href: '#/resumen', icono: 'grafico', texto: 'Resumen' },
    { nav: 'centralizador', href: '#/centralizador', icono: 'documento', texto: 'Trimestre' },
    { nav: 'estudiantes', href: '#/estudiantes', icono: 'usuarios', texto: 'Estudiantes' },
    { nav: 'paralelos', href: '#/paralelos', icono: 'edificio', texto: 'Cursos' },
    { nav: 'gestion', href: '#/gestion', icono: 'ajustes', texto: 'Ajustes' },
  ],
};

/**
 * Punto de entrada de la presentación. Recibe los casos de uso ya construidos
 * (inyección de dependencias): la UI nunca crea repositorios ni toca el almacenamiento.
 */
export async function iniciarApp(raiz, { casosDeUso: cu, preferencias, reiniciarDemo, reloj }) {
  raiz.innerHTML = html`
    <a class="saltar" href="#contenido">Saltar al contenido</a>
    <header class="superior no-imprimir"></header>
    <main id="contenido" class="contenido" tabindex="-1"></main>
    <footer class="pie no-imprimir"></footer>
    <app-toast></app-toast>`;

  const superior = raiz.querySelector('.superior');
  const pie = raiz.querySelector('.pie');

  /** Contexto compartido por las páginas: rol activo, maestra simulada y unidad educativa. */
  const contexto = {
    rol: ROLES[preferencias.obtener('rol')] ? preferencias.obtener('rol') : 'regencia',
    maestroId: preferencias.obtener('maestroId'),
    unidad: null,
    get maestro() { return this.unidad?.maestros.find((m) => m.id === this.maestroId) ?? null; },
    /** Paralelos a cargo de la maestra o maestro activo. */
    get misParalelos() { return this.unidad?.paralelos.filter((p) => p.maestro.id === this.maestroId) ?? []; },
    /** Quién firma las acciones según el rol activo. */
    get actor() {
      if (this.rol === 'maestro') return this.maestro?.nombre;
      return this.rol === 'regencia' ? this.unidad?.regente : this.unidad?.director;
    },
    /** Enlace para volver a la pantalla anterior del recorrido (solo en las pantallas de detalle). */
    migas(items) {
      raiz.querySelector('.volver')?.remove();
      const anterior = items.findLast((m) => m.href);
      if (!anterior) return;
      raiz.querySelector('#contenido').insertAdjacentHTML('afterbegin', html`<a class="volver no-imprimir" href="${anterior.href}">${iconos.atras}${anterior.texto}</a>`.toString());
    },
    async recargar() {
      this.unidad = await cu.obtenerUnidad.ejecutar();
      if (!this.maestro || !this.misParalelos.length) this.maestroId = this.unidad.paralelos.find((p) => p.maestro.id)?.maestro.id ?? null;
      pintarSuperior();
    },
    /** Entra con un rol (y, si es maestra o maestro, con su curso). */
    entrar(rol, maestroId = null, paraleloId = null) {
      this.rol = rol;
      preferencias.guardar('rol', rol);
      if (maestroId) {
        this.maestroId = maestroId;
        preferencias.guardar('maestroId', maestroId);
      }
      pintarSuperior();
      enrutador.navegar(paraleloId ? `#/lista/${paraleloId}` : ROLES[rol].inicio);
    },
  };

  function pintarSuperior() {
    const u = contexto.unidad;
    const enInicio = enrutador.rutaActual?.nav() === 'inicio';
    const quien = contexto.rol === 'maestro' ? contexto.maestro?.nombre : ROLES[contexto.rol].nombre;
    superior.innerHTML = html`<div class="superior__fila">
      <a class="logotipo" href="${enInicio ? '#/inicio' : ROLES[contexto.rol].inicio}"><span class="logotipo__marca">${iconos.check}</span><span>Asistencia</span></a>
      ${enInicio ? '' : html`
      <nav class="menu" aria-label="Principal">
        ${MENU[contexto.rol].map((i) => html`<a class="enlace" data-nav="${i.nav}" href="${i.href}">${iconos[i.icono]}<span>${i.texto}</span>${
          i.contador && u.pendientes[i.contador] ? html`<span class="enlace__contador" aria-label="${u.pendientes[i.contador]} ${i.aria}">${u.pendientes[i.contador]}</span>` : ''}</a>`)}
      </nav>
      <a class="quien" href="#/inicio" title="Cambiar de usuario">${iconos.persona}<span class="quien__nombre">${quien}</span><span class="quien__cambiar">Cambiar</span></a>`}
    </div>`;
    marcarActivo(enrutador.rutaActual);
  }

  function marcarActivo(r) {
    superior.querySelectorAll('[data-nav]').forEach((a) => {
      const activo = Boolean(r) && a.dataset.nav === r.nav(contexto.rol);
      a.classList.toggle('enlace--activo', activo);
      if (activo) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }

  const ponerTema = (tema) => { document.documentElement.dataset.tema = tema; };
  ponerTema(preferencias.obtener('tema', 'claro'));

  function pintarPie() {
    const oscuro = document.documentElement.dataset.tema === 'oscuro';
    pie.innerHTML = html`<p>Demostración con datos ficticios.${reloj.simulado
      ? ` Hoy no hay clases: la demo se sitúa en el ${fechaDia(reloj.hoy())}.` : ''}</p>
      <button type="button" class="enlace-texto" data-accion="tema">${oscuro ? 'Usar modo claro' : 'Usar modo oscuro'}</button>
      <button type="button" class="enlace-texto" data-accion="reiniciar">Empezar de cero</button>`;
  }

  const deps = { cu, contexto, navegar: (h) => enrutador.navegar(h) };
  const ruta = (patron, Pagina, nav, claves = []) => ({ patron, claves, nav: typeof nav === 'function' ? nav : () => nav, crear: () => new Pagina(deps) });
  const enrutador = new Enrutador({
    contenedor: raiz.querySelector('#contenido'),
    rutas: [
      { patron: /^\/?$/, nav: () => null, crear: () => ({ montar: () => enrutador.navegar(ROLES[preferencias.obtener('rol')]?.inicio ?? '#/inicio') }) },
      ruta(/^\/inicio$/, PaginaInicio, 'inicio'),
      ruta(/^\/lista(?:\/([^/]+))?$/, PaginaLista, (rol) => (rol === 'maestro' ? 'lista' : 'hoy'), ['id']),
      ruta(/^\/registro(?:\/([^/]+))?$/, PaginaRegistro, 'registro', ['id']),
      ruta(/^\/hoy$/, PaginaHoy, 'hoy'),
      ruta(/^\/seguimiento$/, PaginaSeguimiento, 'seguimiento'),
      ruta(/^\/seguimiento\/([^/]+)$/, PaginaCaso, 'seguimiento', ['id']),
      ruta(/^\/licencias$/, PaginaLicencias, 'licencias'),
      ruta(/^\/resumen$/, PaginaResumen, 'resumen'),
      ruta(/^\/centralizador$/, PaginaCentralizador, 'centralizador'),
      ruta(/^\/estudiantes$/, PaginaEstudiantes, 'estudiantes'),
      ruta(/^\/estudiante\/([^/]+)$/, PaginaEstudiante, (rol) => (rol === 'maestro' ? 'registro' : 'estudiantes'), ['id']),
      ruta(/^\/paralelos$/, PaginaParalelos, 'paralelos'),
      ruta(/^\/gestion$/, PaginaGestion, 'gestion'),
    ],
  });
  enrutador.alNavegar = (r) => {
    enrutador.rutaActual = r;
    contexto.migas([]);
    pintarSuperior();
  };

  await contexto.recargar();
  pintarPie();

  pie.addEventListener('click', async (e) => {
    if (e.target.closest('[data-accion="tema"]')) {
      const tema = document.documentElement.dataset.tema === 'oscuro' ? 'claro' : 'oscuro';
      ponerTema(tema);
      preferencias.guardar('tema', tema);
      pintarPie();
      pie.querySelector('[data-accion="tema"]').focus();
      return;
    }
    if (!e.target.closest('[data-accion="reiniciar"]')) return;
    const ok = await confirmar({
      titulo: 'Empezar de cero',
      mensaje: 'Se borran los cambios que hiciste en este navegador y vuelven los datos de demostración.',
      textoConfirmar: 'Borrar y empezar de cero',
      peligro: true,
    });
    if (!ok) return;
    try {
      await reiniciarDemo();
      enrutador.paginaActual = null;
      await contexto.recargar();
      pintarPie();
      enrutador.navegar('#/inicio');
      notificar('Los datos de demostración volvieron a su estado inicial.', 'exito');
    } catch (error) {
      notificar(mensajeDeError(error), 'error');
    }
  });

  return enrutador.iniciar();
}
