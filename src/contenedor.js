/**
 * Raíz de composición (Composition Root).
 * Es el ÚNICO lugar que conoce todas las capas: crea las implementaciones
 * concretas de infraestructura y las inyecta en los casos de uso.
 * Cambiar localStorage por una API REST solo requiere tocar este archivo.
 */
import { AlmacenamientoJson } from './infrastructure/persistencia/AlmacenamientoJson.js';
import { LocalStorageCursoRepositorio } from './infrastructure/persistencia/LocalStorageCursoRepositorio.js';
import { LocalStorageSesionRepositorio } from './infrastructure/persistencia/LocalStorageSesionRepositorio.js';
import { LocalStorageInstitucionRepositorio } from './infrastructure/persistencia/LocalStorageInstitucionRepositorio.js';
import { RelojSistema, GeneradorIdAleatorio, DescargaNavegador, PreferenciasLocales } from './infrastructure/servicios/adaptadores.js';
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
import { ListarInstituciones, CrearInstitucion, ActualizarPolitica } from './application/casos-de-uso/GestionInstituciones.js';
import { ObtenerEstructura, AgregarElementoEstructura, EliminarElementoEstructura } from './application/casos-de-uso/GestionEstructura.js';
import { CrearCurso, EliminarCurso } from './application/casos-de-uso/GestionCursos.js';
import { AgregarBloqueHorario, QuitarBloqueHorario, ObtenerHorario } from './application/casos-de-uso/GestionHorarios.js';

export function crearContenedor({
  storage = globalThis.localStorage,
  reloj = new RelojSistema(),
  generadorId = new GeneradorIdAleatorio(),
  servicioDescarga = new DescargaNavegador(),
} = {}) {
  // Infraestructura
  const almacenamiento = new AlmacenamientoJson(storage);
  const institucionRepositorio = new LocalStorageInstitucionRepositorio(almacenamiento);
  const cursoRepositorio = new LocalStorageCursoRepositorio(almacenamiento);
  const sesionRepositorio = new LocalStorageSesionRepositorio(almacenamiento);
  const preferencias = new PreferenciasLocales(almacenamiento);
  const deps = { institucionRepositorio, cursoRepositorio, sesionRepositorio, reloj, generadorId };

  // Aplicación
  const generarReporteCurso = new GenerarReporteCurso(deps);
  const casosDeUso = {
    listarInstituciones: new ListarInstituciones(deps),
    crearInstitucion: new CrearInstitucion(deps),
    actualizarPolitica: new ActualizarPolitica(deps),
    obtenerEstructura: new ObtenerEstructura(deps),
    agregarElementoEstructura: new AgregarElementoEstructura(deps),
    eliminarElementoEstructura: new EliminarElementoEstructura(deps),
    crearCurso: new CrearCurso(deps),
    eliminarCurso: new EliminarCurso(deps),
    agregarBloqueHorario: new AgregarBloqueHorario(deps),
    quitarBloqueHorario: new QuitarBloqueHorario(deps),
    obtenerHorario: new ObtenerHorario(deps),
    listarCursosConResumen: new ListarCursosConResumen(deps),
    obtenerSesionAsistencia: new ObtenerSesionAsistencia(deps),
    guardarAsistencia: new GuardarAsistencia(deps),
    reabrirSesion: new ReabrirSesion(deps),
    agregarEstudiante: new AgregarEstudiante(deps),
    eliminarEstudiante: new EliminarEstudiante(deps),
    generarReporteCurso,
    exportarReporteCsv: new ExportarReporteCsv({ generarReporteCurso, servicioDescarga, reloj }),
  };

  const sembrador = new SembradorDemo({ ...deps, almacenamiento });

  return {
    casosDeUso,
    reloj,
    preferencias,
    avatares: AVATARES,
    sembrarSiVacio: () => sembrador.sembrarSiVacio(),
    reiniciarDemo: () => sembrador.reiniciar(),
  };
}
