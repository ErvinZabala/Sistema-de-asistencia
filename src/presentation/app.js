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

/**
 * Punto de entrada de la capa de presentación.
 * Recibe los casos de uso ya construidos (inyección de dependencias):
 * la UI nunca crea repositorios ni toca localStorage.
 */
export function iniciarApp(raiz, { casosDeUso, reloj, avatares, reiniciarDemo }) {
  raiz.innerHTML = html`
    <a class="saltar" href="#contenido">Saltar al contenido</a>
    <header class="barra-superior">
      <div class="barra-superior__contenido">
        <a class="marca" href="#/">
          <span class="marca__logo">${iconos.logo}</span>
          <span>Gestor de Asistencias</span>
        </a>
        <nav class="nav" aria-label="Principal">
          <a class="nav__enlace" data-nav="panel" href="#/">Panel</a>
        </nav>
      </div>
    </header>
    <main id="contenido" class="contenido" tabindex="-1"></main>
    <footer class="pie">
      <p>Hecho con JavaScript puro · Arquitectura Cebolla · Datos guardados en tu navegador</p>
      <button type="button" class="boton boton--fantasma boton--chico" data-accion="reiniciar">${iconos.reiniciar} Restablecer datos de demostración</button>
    </footer>
    <app-toast></app-toast>`;

  const enrutador = new Enrutador({
    contenedor: raiz.querySelector('#contenido'),
    rutas: [
      { patron: /^\/?$/, nav: 'panel', crear: () => new PaginaInicio({ ...casosDeUso, reloj }) },
      {
        patron: /^\/curso\/([^/]+)\/reporte$/,
        claves: ['id'],
        nav: 'panel',
        crear: () => new PaginaReporte(casosDeUso),
      },
      {
        patron: /^\/curso\/([^/]+)$/,
        claves: ['id'],
        nav: 'panel',
        crear: () => new PaginaCurso({ ...casosDeUso, avatares, navegar: (h) => enrutador.navegar(h) }),
      },
    ],
  });

  raiz.querySelector('[data-accion="reiniciar"]').addEventListener('click', async () => {
    const ok = await confirmar({
      titulo: 'Restablecer datos',
      mensaje: 'Se borrarán los cambios hechos en este navegador y se cargarán de nuevo los cursos y el historial de demostración.',
      textoConfirmar: 'Restablecer',
      peligro: true,
    });
    if (!ok) return;
    try {
      await reiniciarDemo();
      enrutador.paginaActual = null;
      enrutador.navegar('#/');
      notificar('Datos de demostración restablecidos.', 'exito');
    } catch (error) {
      notificar(mensajeDeError(error), 'error');
    }
  });

  return enrutador.iniciar();
}
