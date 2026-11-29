import { ErrorNoEncontrado } from '../domain/errores.js';
import { PoliticaAsistencia } from '../domain/valores/PoliticaAsistencia.js';

/** Carga un curso o lanza ErrorNoEncontrado (evita repetir el chequeo en cada caso de uso). */
export async function obtenerCursoOFallar(cursoRepositorio, cursoId) {
  const curso = await cursoRepositorio.obtenerPorId(cursoId);
  if (!curso) throw new ErrorNoEncontrado(`No existe el curso "${cursoId}".`, { cursoId });
  return curso;
}

export async function obtenerInstitucionOFallar(institucionRepositorio, institucionId) {
  const institucion = await institucionRepositorio.obtenerPorId(institucionId);
  if (!institucion) throw new ErrorNoEncontrado('No existe la institución seleccionada.', { institucionId });
  return institucion;
}

/** Institución dueña del curso (null para cursos sin institución, p. ej. datos antiguos). */
export async function institucionDeCurso(institucionRepositorio, curso) {
  if (!institucionRepositorio || !curso.institucionId) return null;
  return institucionRepositorio.obtenerPorId(curso.institucionId);
}

export const politicaDe = (institucion) => institucion?.politica ?? PoliticaAsistencia.porDefecto();

const intentar = (fn) => { try { return fn(); } catch { return null; } };

/** Ubica el curso dentro de la estructura académica (nombres legibles para la UI). */
export function contextoDeCurso(curso, institucion) {
  if (!institucion) {
    return { programa: null, unidadAcademica: null, etapa: null, asignatura: null, aula: null, periodo: null, etiquetaCurso: 'Curso', horario: [] };
  }
  const programa = curso.programaId ? intentar(() => institucion.programa(curso.programaId)) : null;
  const asignatura = curso.asignaturaId ? intentar(() => institucion.asignatura(curso.asignaturaId)) : null;
  const aula = curso.aulaId ? intentar(() => institucion.aula(curso.aulaId)) : null;
  const periodo = curso.periodoId ? intentar(() => institucion.periodo(curso.periodoId)) : null;
  const nombreAula = (id) => (id ? intentar(() => institucion.aula(id))?.nombre ?? null : null);
  return {
    programa: programa?.nombre ?? null,
    unidadAcademica: programa?.unidadAcademica ?? null,
    etapa: programa && curso.etapa ? institucion.plantilla.nombreEtapa(curso.etapa, programa.nombre) : null,
    asignatura: asignatura ? { id: asignatura.id, nombre: asignatura.nombre, sigla: asignatura.sigla } : null,
    aula: aula ? { id: aula.id, nombre: aula.nombre, capacidad: aula.capacidad } : null,
    periodo: periodo ? { ...periodo } : null,
    etiquetaCurso: institucion.plantilla.etiquetas.curso,
    horario: curso.horario.map((b) => ({
      dia: b.dia, nombreDia: b.nombreDia, inicio: b.inicio, fin: b.fin, aulaId: b.aulaId, aula: nombreAula(b.aulaId),
    })),
  };
}

/** DTOs: la presentación recibe objetos planos, nunca entidades del dominio. */
export const aDtoCurso = (curso, institucion = null) => ({
  id: curso.id,
  nombre: curso.nombre,
  docente: curso.docente,
  imagen: curso.imagen,
  totalEstudiantes: curso.totalEstudiantes,
  cupo: curso.cupo,
  paralelo: curso.paralelo,
  institucionId: curso.institucionId,
  ...contextoDeCurso(curso, institucion),
});

export const aDtoEstudiante = (estudiante) => ({
  id: estudiante.id,
  nombre: estudiante.nombre,
  edad: estudiante.edad,
  avatar: estudiante.avatar,
});

export const aDtoInstitucion = (institucion) => ({
  id: institucion.id,
  nombre: institucion.nombre,
  tipo: institucion.tipo,
  nombreTipo: institucion.plantilla.nombreTipo,
  etiquetas: { ...institucion.plantilla.etiquetas },
  politica: institucion.politica.aPlano(),
  edadMinima: institucion.plantilla.edadMinima,
  edadMaxima: institucion.plantilla.edadMaxima,
  requiereAsignatura: institucion.plantilla.requiereAsignatura,
  etapasMaximas: institucion.plantilla.etapasMaximas,
});

/** Ordena por porcentaje ascendente (los más críticos primero); sin datos al final. */
export const porPorcentajeAscendente = (a, b) => {
  if (a.porcentaje === null) return b.porcentaje === null ? a.nombre.localeCompare(b.nombre) : 1;
  if (b.porcentaje === null) return -1;
  return a.porcentaje - b.porcentaje || a.nombre.localeCompare(b.nombre);
};
