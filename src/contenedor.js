/**
 * Raíz de composición (Composition Root).
 * Es el ÚNICO lugar que conoce todas las capas: crea las implementaciones
 * concretas de infraestructura y las inyecta en los casos de uso.
 * Cambiar Web Storage por una API REST solo requiere tocar este archivo.
 */
import { AlmacenamientoJson } from './infrastructure/persistencia/AlmacenamientoJson.js';
import {
  RepositorioInstituciones, RepositorioEstudiantes, RepositorioDocentes, RepositorioCursos,
  RepositorioInscripciones, RepositorioSesiones, RepositorioPlanillas, RepositorioExcepciones,
} from './infrastructure/persistencia/repositorios.js';
import { RelojSistema, GeneradorIdAleatorio, DescargaNavegador, PreferenciasLocales } from './infrastructure/servicios/adaptadores.js';
import { SembradorDemo } from './infrastructure/semilla/SembradorDemo.js';

import { ListarClasesDeHoy, ListarCursos, ObtenerHojaAsistencia, GuardarAsistencia } from './application/casos-de-uso/docencia.js';
import { ObtenerPlanilla, EnviarPlanilla, ResolverPlanilla, ListarPlanillas } from './application/casos-de-uso/planillas.js';
import { ReporteHabilitados, ReporteConsolidado, ConstanciaEstudiante, ExportarReporte } from './application/casos-de-uso/reportes.js';
import { RegistrarExcepcion, ResolverExcepcion, ListarExcepciones } from './application/casos-de-uso/excepciones.js';
import {
  ObtenerUniversidad, ActualizarReglamento, ListarEstudiantes, RegistrarEstudiante, ListarDocentes, RegistrarDocente,
  ObtenerCurso, CrearCurso, AgregarBloqueHorario, QuitarBloqueHorario, InscribirEstudiante, RetirarInscripcion,
  ObtenerEstructura, AgregarElementoEstructura, EliminarElementoEstructura,
} from './application/casos-de-uso/administracion.js';

export function crearContenedor({
  storage = globalThis.localStorage,
  reloj = new RelojSistema(),
  generadorId = new GeneradorIdAleatorio(),
  servicioDescarga = new DescargaNavegador(),
} = {}) {
  // Infraestructura
  const almacenamiento = new AlmacenamientoJson(storage);
  const deps = {
    instituciones: new RepositorioInstituciones(almacenamiento),
    estudiantes: new RepositorioEstudiantes(almacenamiento),
    docentes: new RepositorioDocentes(almacenamiento),
    cursos: new RepositorioCursos(almacenamiento),
    inscripciones: new RepositorioInscripciones(almacenamiento),
    sesiones: new RepositorioSesiones(almacenamiento),
    planillas: new RepositorioPlanillas(almacenamiento),
    excepciones: new RepositorioExcepciones(almacenamiento),
    reloj,
    generadorId,
    servicioDescarga,
  };

  // Aplicación: un objeto por caso de uso, todos con las mismas dependencias inyectadas.
  const clases = {
    listarClasesDeHoy: ListarClasesDeHoy, listarCursos: ListarCursos, obtenerHojaAsistencia: ObtenerHojaAsistencia,
    guardarAsistencia: GuardarAsistencia, obtenerPlanilla: ObtenerPlanilla, enviarPlanilla: EnviarPlanilla,
    resolverPlanilla: ResolverPlanilla, listarPlanillas: ListarPlanillas, reporteHabilitados: ReporteHabilitados,
    reporteConsolidado: ReporteConsolidado, constanciaEstudiante: ConstanciaEstudiante, exportarReporte: ExportarReporte,
    registrarExcepcion: RegistrarExcepcion, resolverExcepcion: ResolverExcepcion, listarExcepciones: ListarExcepciones,
    obtenerUniversidad: ObtenerUniversidad, actualizarReglamento: ActualizarReglamento, listarEstudiantes: ListarEstudiantes,
    registrarEstudiante: RegistrarEstudiante, listarDocentes: ListarDocentes, registrarDocente: RegistrarDocente,
    obtenerCurso: ObtenerCurso, crearCurso: CrearCurso, agregarBloqueHorario: AgregarBloqueHorario,
    quitarBloqueHorario: QuitarBloqueHorario, inscribirEstudiante: InscribirEstudiante, retirarInscripcion: RetirarInscripcion,
    obtenerEstructura: ObtenerEstructura, agregarElementoEstructura: AgregarElementoEstructura,
    eliminarElementoEstructura: EliminarElementoEstructura,
  };
  const casosDeUso = Object.fromEntries(Object.entries(clases).map(([nombre, Clase]) => [nombre, new Clase(deps)]));

  const sembrador = new SembradorDemo({ deps, almacenamiento });
  return {
    casosDeUso,
    reloj,
    preferencias: new PreferenciasLocales(almacenamiento),
    sembrarSiVacio: () => sembrador.sembrarSiVacio(),
    reiniciarDemo: () => sembrador.reiniciar(),
  };
}
