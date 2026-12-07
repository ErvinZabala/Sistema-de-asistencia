/**
 * Servicio de dominio: choques de horario.
 * - Aula ocupada a la misma hora.
 * - Docente con dos clases a la vez.
 * - Estudiante inscrito en dos cursos que se cruzan.
 */
export function detectarChoques(bloque, { cursoId, docenteId }, cursos) {
  const choques = [];
  for (const curso of cursos) {
    if (curso.id === cursoId) continue;
    for (const otro of curso.horario) {
      if (!bloque.seCruzaCon(otro)) continue;
      if (bloque.aulaId && otro.aulaId === bloque.aulaId) choques.push({ tipo: 'aula', cursoId: curso.id, bloque: otro });
      if (docenteId && curso.docenteId === docenteId) choques.push({ tipo: 'docente', cursoId: curso.id, bloque: otro });
    }
  }
  return choques;
}

/** Choques entre el horario de un curso y los cursos en los que el estudiante ya está inscrito. */
export function choquesDeEstudiante(cursoNuevo, cursosInscritos) {
  const choques = [];
  for (const curso of cursosInscritos) {
    if (curso.id === cursoNuevo.id) continue;
    for (const b of cursoNuevo.horario) {
      const otro = curso.horario.find((x) => x.seCruzaCon(b));
      if (otro) choques.push({ tipo: 'estudiante', cursoId: curso.id, bloque: otro });
    }
  }
  return choques;
}
