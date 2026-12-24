/**
 * Raíz de composición (Composition Root).
 * Es el ÚNICO lugar que conoce todas las capas: crea las implementaciones
 * concretas de infraestructura y las inyecta en los casos de uso.
 * Cambiar Web Storage por una API REST solo requiere tocar este archivo.
 */
import { AlmacenamientoJson } from './infrastructure/persistencia/AlmacenamientoJson.js';
import {
  RepositorioUnidades, RepositorioParalelos, RepositorioMaestros, RepositorioEstudiantes,
  RepositorioListas, RepositorioLicencias, RepositorioSeguimientos,
} from './infrastructure/persistencia/repositorios.js';
import { RelojSistema, GeneradorIdAleatorio, DescargaNavegador, PreferenciasLocales } from './infrastructure/servicios/adaptadores.js';
import { SembradorDemo } from './infrastructure/semilla/SembradorDemo.js';

import { PanelDelDia, ObtenerLista, GuardarLista, RegistroMensual } from './application/casos-de-uso/asistencia.js';
import {
  ListarSeguimiento, AbrirSeguimiento, ObtenerSeguimiento, RegistrarAccion, CerrarSeguimiento, RegistrarLicencia, ListarLicencias,
} from './application/casos-de-uso/seguimiento.js';
import { Centralizador, ResumenUnidad, CerrarTrimestre, FichaEstudiante, ExportarCsv } from './application/casos-de-uso/direccion.js';
import {
  ObtenerUnidad, ActualizarReglas, AgregarNoLectivo, QuitarNoLectivo, ListarEstudiantes, RegistrarEstudiante, RetirarEstudiante,
  ListarMaestros, RegistrarMaestro, ListarParalelos, CrearParalelo, AsignarMaestro,
} from './application/casos-de-uso/administracion.js';

export const CASOS_DE_USO = {
  panelDelDia: PanelDelDia,
  obtenerLista: ObtenerLista,
  guardarLista: GuardarLista,
  registroMensual: RegistroMensual,
  listarSeguimiento: ListarSeguimiento,
  abrirSeguimiento: AbrirSeguimiento,
  obtenerSeguimiento: ObtenerSeguimiento,
  registrarAccion: RegistrarAccion,
  cerrarSeguimiento: CerrarSeguimiento,
  registrarLicencia: RegistrarLicencia,
  listarLicencias: ListarLicencias,
  centralizador: Centralizador,
  resumenUnidad: ResumenUnidad,
  cerrarTrimestre: CerrarTrimestre,
  fichaEstudiante: FichaEstudiante,
  exportarCsv: ExportarCsv,
  obtenerUnidad: ObtenerUnidad,
  actualizarReglas: ActualizarReglas,
  agregarNoLectivo: AgregarNoLectivo,
  quitarNoLectivo: QuitarNoLectivo,
  listarEstudiantes: ListarEstudiantes,
  registrarEstudiante: RegistrarEstudiante,
  retirarEstudiante: RetirarEstudiante,
  listarMaestros: ListarMaestros,
  registrarMaestro: RegistrarMaestro,
  listarParalelos: ListarParalelos,
  crearParalelo: CrearParalelo,
  asignarMaestro: AsignarMaestro,
};

export function crearContenedor({
  storage = globalThis.localStorage,
  reloj = new RelojSistema(),
  generadorId = new GeneradorIdAleatorio(),
  servicioDescarga = new DescargaNavegador(),
} = {}) {
  // Infraestructura
  const almacenamiento = new AlmacenamientoJson(storage);
  const deps = {
    unidades: new RepositorioUnidades(almacenamiento),
    paralelos: new RepositorioParalelos(almacenamiento),
    maestros: new RepositorioMaestros(almacenamiento),
    estudiantes: new RepositorioEstudiantes(almacenamiento),
    listas: new RepositorioListas(almacenamiento),
    licencias: new RepositorioLicencias(almacenamiento),
    seguimientos: new RepositorioSeguimientos(almacenamiento),
    reloj,
    generadorId,
    servicioDescarga,
  };

  // Aplicación: un objeto por caso de uso, todos con las mismas dependencias inyectadas.
  const casosDeUso = Object.fromEntries(Object.entries(CASOS_DE_USO).map(([nombre, Clase]) => [nombre, new Clase(deps)]));

  const sembrador = new SembradorDemo({ deps, almacenamiento });
  return {
    casosDeUso,
    reloj,
    preferencias: new PreferenciasLocales(almacenamiento),
    sembrarSiVacio: () => sembrador.sembrarSiVacio(),
    reiniciarDemo: () => sembrador.reiniciar(),
  };
}
