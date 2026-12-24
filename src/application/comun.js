import { ErrorNoEncontrado } from '../domain/errores.js';
import { NIVELES, TURNOS } from '../domain/valores/Nivel.js';
import { alertasDe } from '../domain/servicios/Asistencia.js';

/** La unidad educativa (esta versión trabaja con una sola). */
export async function unidad(d) {
  const [u] = await d.unidades.listar();
  if (!u) throw new ErrorNoEncontrado('No hay una unidad educativa registrada.');
  return u;
}

export async function obtenerOFallar(repo, id, mensaje) {
  const entidad = id ? await repo.obtenerPorId(id) : null;
  if (!entidad) throw new ErrorNoEncontrado(mensaje, { id });
  return entidad;
}

export const porOrden = (a, b) => a.orden - b.orden;

/** Orden de las listas oficiales: por apellidos y nombres. */
export const porApellidos = (a, b) => a.nombreCompleto.localeCompare(b.nombreCompleto, 'es');

/**
 * Todo lo que necesitan los reportes, cargado una sola vez.
 * `historiales` agrupa las marcas de cada estudiante por fecha (una pasada por las listas).
 */
export async function cargarTodo(d) {
  const [u, paralelos, maestros, estudiantes, listas, seguimientos, licencias] = await Promise.all([
    unidad(d), d.paralelos.listar(), d.maestros.listar(), d.estudiantes.listar(), d.listas.listar(), d.seguimientos.listar(), d.licencias.listar(),
  ]);
  const historiales = new Map(estudiantes.map((e) => [e.id, []]));
  listas.filter((l) => l.registrada).sort((a, b) => a.fecha.localeCompare(b.fecha)).forEach((l) => {
    l.registros.forEach((r) => historiales.get(r.estudianteId)?.push({ fecha: l.fecha, estado: r.estado, nota: r.nota }));
  });
  const maestroPorId = new Map(maestros.map((m) => [m.id, m]));
  return {
    unidad: u,
    hoy: d.reloj.hoy(),
    paralelos: paralelos.sort(porOrden),
    paraleloPorId: new Map(paralelos.map((p) => [p.id, p])),
    maestros,
    maestroPorId,
    estudiantes: estudiantes.sort(porApellidos),
    listas,
    listaPorId: new Map(listas.map((l) => [l.id, l])),
    historiales,
    seguimientos,
    licencias,
  };
}

/** Alertas actuales de un estudiante activo (al día de hoy, con el trimestre vigente). */
export function alertasActuales(todo, estudiante) {
  if (!estudiante.activo) return [];
  const trimestre = todo.unidad.trimestreVigente(todo.hoy);
  return alertasDe(todo.historiales.get(estudiante.id) ?? [], todo.unidad.reglas, { hoy: todo.hoy, trimestre });
}

export const seguimientoAbiertoDe = (todo, estudianteId) => todo.seguimientos.find((s) => s.estudianteId === estudianteId && s.abierto) ?? null;

/** Lectivos del rango (hasta hoy) sin lista registrada para un paralelo. */
export function listasPendientes(todo, paralelo, desde, hasta) {
  const tope = hasta < todo.hoy ? hasta : todo.hoy;
  const conEstudiantes = (f) => todo.estudiantes.some((e) => e.paraleloId === paralelo.id && e.vigenteEn(f));
  return todo.unidad.diasLectivos(desde, tope)
    .filter((f) => !todo.listaPorId.get(`${paralelo.id}:${f}`)?.registrada && conEstudiantes(f));
}

// ---------- DTOs: la presentación recibe objetos planos ----------

export const dtoMaestro = (m) => (m
  ? { id: m.id, nombre: m.nombreCompleto, nombres: m.nombres, apellidos: m.apellidos, iniciales: m.iniciales, especialidad: m.especialidad, telefono: m.telefono }
  : { id: null, nombre: 'Sin asignar', iniciales: '—' });

export const dtoParalelo = (p, maestro = null) => ({
  id: p.id,
  nombre: p.nombre,
  nombreCompleto: p.nombreCompleto,
  nivel: p.nivel,
  nivelNombre: NIVELES[p.nivel].nombre,
  nivelCorto: NIVELES[p.nivel].corto,
  grado: p.grado,
  letra: p.letra,
  turno: p.turno,
  turnoNombre: TURNOS[p.turno],
  aula: p.aula,
  maestro: dtoMaestro(maestro),
});

export const dtoEstudiante = (e) => ({
  id: e.id,
  rude: e.rude,
  nombre: e.nombreCompleto,
  nombres: e.nombres,
  apellidos: e.apellidos,
  iniciales: e.iniciales,
  fechaNacimiento: e.fechaNacimiento,
  paraleloId: e.paraleloId,
  ingreso: e.ingreso,
  retiro: e.retiro,
  activo: e.activo,
  tutor: { ...e.tutor },
});

export const dtoTrimestre = (t) => (t ? { ...t, nombre: `${['', 'Primer', 'Segundo', 'Tercer'][t.numero]} trimestre`, cerrado: Boolean(t.cerradoEn) } : null);

export const dtoUnidad = (u) => ({
  id: u.id,
  nombre: u.nombre,
  codigoSie: u.codigoSie,
  distrito: u.distrito,
  director: u.director,
  regente: u.regente,
  gestion: u.gestion,
  inicio: u.inicio,
  fin: u.fin,
  trimestres: u.trimestres.map(dtoTrimestre),
  noLectivos: u.noLectivos,
  reglas: u.reglas.aPlano(),
});

export const dtoSeguimiento = (s) => ({
  id: s.id,
  estudianteId: s.estudianteId,
  abiertoEn: s.abiertoEn,
  abiertoPor: s.abiertoPor,
  motivo: s.motivo,
  abierto: s.abierto,
  acciones: s.acciones,
  ultimaAccion: s.ultimaAccion,
  cierre: s.cierre,
});
