import { ErrorNoEncontrado } from '../domain/errores.js';
import { EstadoExcepcion } from '../domain/entidades/SolicitudExcepcion.js';

/** La universidad (esta versión trabaja con una sola institución). */
export async function universidad(d) {
  const [uni] = await d.instituciones.listar();
  if (!uni) throw new ErrorNoEncontrado('No hay una universidad registrada.');
  return uni;
}

export async function obtenerOFallar(repo, id, mensaje) {
  const entidad = id ? await repo.obtenerPorId(id) : null;
  if (!entidad) throw new ErrorNoEncontrado(mensaje, { id });
  return entidad;
}

const intentar = (fn) => { try { return fn(); } catch { return null; } };

/** Carga un curso con todo su contexto académico. */
export async function cargarCurso(d, cursoId) {
  const curso = await obtenerOFallar(d.cursos, cursoId, 'No existe el curso seleccionado.');
  const uni = await universidad(d);
  const materia = uni.materia(curso.materiaId);
  return {
    curso,
    uni,
    materia,
    carrera: uni.carrera(materia.carreraId),
    periodo: uni.periodo(curso.periodoId),
    docente: await d.docentes.obtenerPorId(curso.docenteId),
    aula: curso.aulaId ? intentar(() => uni.aula(curso.aulaId)) : null,
  };
}

/** Inscripciones del curso; con fecha, solo las vigentes ese día. */
export async function inscripcionesDe(d, cursoId, fecha = null) {
  const todas = await d.inscripciones.listar({ cursoId });
  return todas.filter((i) => (fecha ? i.vigenteEn(fecha) : i.activa));
}

export async function excepcionesAprobadas(d, cursoId) {
  const lista = await d.excepciones.listar({ cursoId, estado: EstadoExcepcion.APROBADA });
  return new Set(lista.map((e) => e.estudianteId));
}

// ---------- DTOs: la presentación recibe objetos planos ----------

export const dtoDocente = (doc) => (doc
  ? { id: doc.id, nombre: doc.nombreCompleto, titulo: doc.titulo, nombres: doc.nombres, apellidos: doc.apellidos, correo: doc.correo, iniciales: doc.iniciales }
  : { id: null, nombre: 'Sin docente', iniciales: '—' });

export const dtoEstudiante = (e) => ({
  id: e.id,
  codigo: e.codigo,
  nombre: e.nombreCompleto,
  nombres: e.nombres,
  apellidos: e.apellidos,
  iniciales: e.iniciales,
  carreraId: e.carreraId,
  correo: e.correo,
  activo: e.activo,
});

export function dtoCurso({ curso, uni, materia, carrera, periodo, docente, aula }) {
  const nombreAula = (id) => (id ? intentar(() => uni.aula(id))?.nombre ?? null : null);
  return {
    id: curso.id,
    grupo: curso.grupo,
    sigla: materia.sigla,
    materia: materia.nombre,
    semestre: materia.semestre,
    carrera: carrera.nombre,
    carreraId: carrera.id,
    facultad: carrera.facultad,
    periodo: { ...periodo },
    docente: dtoDocente(docente),
    aula: aula ? { id: aula.id, nombre: aula.nombre, capacidad: aula.capacidad } : null,
    cupo: curso.cupo,
    horario: curso.horario.map((b) => ({ ...b.aPlano(), nombreDia: b.nombreDia, aula: nombreAula(b.aulaId) ?? aula?.nombre ?? null })),
  };
}

export const dtoPolitica = (politica) => politica.aPlano();

/** Orden alfabético oficial por apellidos. */
export const porApellidos = (a, b) => a.nombre.localeCompare(b.nombre, 'es');
