/**
 * Raíz de composición (Composition Root).
 * Es el ÚNICO lugar que conoce todas las capas: crea las implementaciones
 * concretas de infraestructura y las inyecta en los casos de uso.
 * Cambiar localStorage por una API REST solo requiere tocar este archivo.
 */
import { AlmacenamientoJson } from './infrastructure/persistencia/AlmacenamientoJson.js';
import { LocalStorageCursoRepositorio } from './infrastructure/persistencia/LocalStorageCursoRepositorio.js';
import { LocalStorageSesionRepositorio } from './infrastructure/persistencia/LocalStorageSesionRepositorio.js';
import { RelojSistema, GeneradorIdAleatorio, DescargaNavegador } from './infrastructure/servicios/adaptadores.js';
import { SembradorDemo } from './infrastructure/semilla/SembradorDemo.js';
import { AVATARES } from './infrastructure/semilla/datosDemo.js';

import { ListarCursosConResumen } from './application/casos-de-uso/ListarCursosConResumen.js';
import { ObtenerSesionAsistencia } from './application/casos-de-uso/ObtenerSesionAsistencia.js';
import { GuardarAsistencia } from './application/casos-de-uso/GuardarAsistencia.js';
import { ReabrirSesion } from './application/casos-de-uso/ReabrirSesion.js';
import { AgregarEstudiante } from './application/casos-de-uso/AgregarEstudiante.js';
import { EliminarEstudiante } from './application/casos-de-uso/EliminarEstudiante.js';
import { GenerarReporteCurso } from './application/casos-de-uso/GenerarReporteCurso.js';
import { ExportarReporteCsv } from './application/casos-de-uso/ExportarReporteCsv.js';

export function crearContenedor({
  storage = globalThis.localStorage,
  reloj = new RelojSistema(),
  generadorId = new GeneradorIdAleatorio(),
  servicioDescarga = new DescargaNavegador(),
} = {}) {
  // Infraestructura
  const almacenamiento = new AlmacenamientoJson(storage);
  const cursoRepositorio = new LocalStorageCursoRepositorio(almacenamiento);
  const sesionRepositorio = new LocalStorageSesionRepositorio(almacenamiento);
  const repos = { cursoRepositorio, sesionRepositorio };

  // Aplicación
  const generarReporteCurso = new GenerarReporteCurso(repos);
  const casosDeUso = {
    listarCursosConResumen: new ListarCursosConResumen(repos),
    obtenerSesionAsistencia: new ObtenerSesionAsistencia({ ...repos, reloj }),
    guardarAsistencia: new GuardarAsistencia({ ...repos, reloj }),
    reabrirSesion: new ReabrirSesion(repos),
    agregarEstudiante: new AgregarEstudiante({ ...repos, generadorId }),
    eliminarEstudiante: new EliminarEstudiante(repos),
    generarReporteCurso,
    exportarReporteCsv: new ExportarReporteCsv({ generarReporteCurso, servicioDescarga, reloj }),
  };

  const sembrador = new SembradorDemo({ ...repos, almacenamiento, reloj });

  return {
    casosDeUso,
    reloj,
    avatares: AVATARES,
    sembrarSiVacio: () => sembrador.sembrarSiVacio(),
    reiniciarDemo: () => sembrador.reiniciar(),
  };
}
