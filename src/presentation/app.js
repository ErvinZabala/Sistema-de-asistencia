import './componentes/notificaciones.js';
import './componentes/curso-card.js';
import './componentes/estudiante-asistencia.js';
import { html } from './util/html.js';
import { iconos } from './util/iconos.js';
import { Enrutador } from './enrutador.js';
import { confirmar } from './componentes/dialogo.js';
import { notificar } from './componentes/notificaciones.js';
import { mensajeDeError } from './util/errores.js';
import { PaginaInicio } from './paginas/PaginaInicio.js';
import { PaginaCurso } from './paginas/PaginaCurso.js';
import { PaginaReporte } from './paginas/PaginaReporte.js';
import { PaginaEstructura } from './paginas/PaginaEstructura.js';
import { PaginaHorario } from './paginas/PaginaHorario.js';
import { PaginaConfiguracion } from './paginas/PaginaConfiguracion.js';

const CLAVE_ACTIVA = 'institucionActiva';

/**
 * Punto de entrada de la capa de presentación.
 * Recibe los casos de uso ya construidos (inyección de dependencias):
 * la UI nunca crea repositorios ni toca localStorage.
 */
export async function iniciarApp(raiz, { casosDeUso, reloj, avatares, preferencias, reiniciarDemo }) {
  raiz.innerHTML = html`
    <a class="saltar" href="#contenido">Saltar al contenido</a>
    <header class="barra-superior">
      <div class="barra-superior__contenido">
        <a class="marca" href="#/">
          <span class="marca__logo">${iconos.logo}</span>
          <span class="marca__texto">Gestor de Asistencias</span>
        </a>
        <label class="selector-institucion">
          <span class="visualmente-oculto">Institución activa</span>
          <span class="selector-institucion__icono" aria-hidden="true">${iconos.edificio}</span>
          <select id="selector-institucion"></select>
        </label>
        <nav class="nav" aria-label="Principal">
          <a class="nav__enlace" data-nav="panel" href="#/">${iconos.inicio}<span>Panel</span></a>
          <a class="nav__enlace" data-nav="horario" href="#/horario">${iconos.calendario}<span>Horario</span></a>
          <a class="nav__enlace" data-nav="estructura" href="#/estructura">${iconos.capas}<span>Estructura</span></a>
          <a class="nav__enlace" data-nav="configuracion" href="#/configuracion">${iconos.ajustes}<span>Configuración</span></a>
        </nav>
      </div>
    </header>
    <main id="contenido" class="contenido" tabindex="-1"></main>
    <footer class="pie">
      <p>JavaScript puro · Arquitectura Cebolla · Datos guardados en tu navegador</p>
      <button type="button" class="boton boton--fantasma boton--chico" data-accion="reiniciar">${iconos.reiniciar} Restablecer datos de demostración</button>
    </footer>
    <app-toast></app-toast>`;

  const selector = raiz.querySelector('#selector-institucion');

  /** Contexto compartido por las páginas: la institución (tenant) activa. */
  const contexto = {
    instituciones: [],
    activaId: preferencias.obtener(CLAVE_ACTIVA),
    get activa() {
      return this.instituciones.find((i) => i.id === this.activaId) ?? null;
    },
    async recargar() {
      this.instituciones = await casosDeUso.listarInstituciones.ejecutar();
      if (!this.activa) this.activaId = this.instituciones[0]?.id ?? null;
      selector.innerHTML = html`${this.instituciones.map((i) => html`
        <option value="${i.id}" ${i.id === this.activaId ? 'selected' : ''}>${i.nombre}</option>`)}`;
      document.documentElement.dataset.tipoInstitucion = this.activa?.tipo ?? '';
    },
    async seleccionar(id) {
      this.activaId = id;
      preferencias.guardar(CLAVE_ACTIVA, id);
      await this.recargar();
    },
  };
  await contexto.recargar();

  const comun = { ...casosDeUso, reloj, contexto, avatares };
  const enrutador = new Enrutador({
    contenedor: raiz.querySelector('#contenido'),
    rutas: [
      { patron: /^\/?$/, nav: 'panel', crear: () => new PaginaInicio(comun) },
      { patron: /^\/horario$/, nav: 'horario', crear: () => new PaginaHorario(comun) },
      { patron: /^\/estructura$/, nav: 'estructura', crear: () => new PaginaEstructura({ ...comun, navegar: (h) => enrutador.navegar(h) }) },
      { patron: /^\/configuracion$/, nav: 'configuracion', crear: () => new PaginaConfiguracion({ ...comun, navegar: (h) => enrutador.navegar(h) }) },
      { patron: /^\/curso\/([^/]+)\/reporte$/, claves: ['id'], nav: 'panel', crear: () => new PaginaReporte(comun) },
      {
        patron: /^\/curso\/([^/]+)$/,
        claves: ['id'],
        nav: 'panel',
        crear: () => new PaginaCurso({ ...comun, navegar: (h) => enrutador.navegar(h) }),
      },
    ],
  });
  contexto.navegar = (h) => enrutador.navegar(h);

  selector.addEventListener('change', async () => {
    const pagina = enrutador.paginaActual;
    if (pagina?.puedeSalir && !(await pagina.puedeSalir())) {
      selector.value = contexto.activaId;
      return;
    }
    await contexto.seleccionar(selector.value);
    enrutador.paginaActual = null;
    const enPaginaGeneral = ['#/horario', '#/estructura', '#/configuracion'].includes(location.hash);
    enrutador.navegar(enPaginaGeneral ? location.hash : '#/');
    notificar(`Ahora trabajas en ${contexto.activa.nombre}.`, 'info');
  });

  raiz.querySelector('[data-accion="reiniciar"]').addEventListener('click', async () => {
    const ok = await confirmar({
      titulo: 'Restablecer datos',
      mensaje: 'Se borrarán los cambios hechos en este navegador y se cargarán de nuevo las instituciones, cursos e historial de demostración.',
      textoConfirmar: 'Restablecer',
      peligro: true,
    });
    if (!ok) return;
    try {
      await reiniciarDemo();
      await contexto.recargar();
      enrutador.paginaActual = null;
      enrutador.navegar('#/');
      notificar('Datos de demostración restablecidos.', 'exito');
    } catch (error) {
      notificar(mensajeDeError(error), 'error');
    }
  });

  return enrutador.iniciar();
}
