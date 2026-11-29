import { ErrorNoEncontrado } from '../domain/errores.js';

/** Carga un curso o lanza ErrorNoEncontrado (evita repetir el chequeo en cada caso de uso). */
export async function obtenerCursoOFallar(cursoRepositorio, cursoId) {
  const curso = await cursoRepositorio.obtenerPorId(cursoId);
  if (!curso) throw new ErrorNoEncontrado(`No existe el curso "${cursoId}".`, { cursoId });
  return curso;
}

/** DTOs: la presentación recibe objetos planos, nunca entidades del dominio. */
export const aDtoCurso = (curso) => ({
  id: curso.id,
  nombre: curso.nombre,
  docente: curso.docente,
  imagen: curso.imagen,
  totalEstudiantes: curso.totalEstudiantes,
});

export const aDtoEstudiante = (estudiante) => ({
  id: estudiante.id,
  nombre: estudiante.nombre,
  edad: estudiante.edad,
  avatar: estudiante.avatar,
});

/** Ordena por porcentaje ascendente (los más críticos primero); sin datos al final. */
export const porPorcentajeAscendente = (a, b) => {
  if (a.porcentaje === null) return b.porcentaje === null ? a.nombre.localeCompare(b.nombre) : 1;
  if (b.porcentaje === null) return -1;
  return a.porcentaje - b.porcentaje || a.nombre.localeCompare(b.nombre);
};
