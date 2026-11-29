/**
 * Servicio de dominio: detecta choques de horario de un bloque nuevo
 * contra los cursos del mismo periodo.
 * - Choque de aula: la misma aula ocupada a la misma hora.
 * - Choque de docente: el mismo docente en dos clases a la vez.
 */
const normalizar = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

export function detectarChoques(bloque, { cursoId, docente }, cursos) {
  const choques = [];
  for (const curso of cursos) {
    if (curso.id === cursoId) continue;
    for (const otro of curso.horario) {
      if (!bloque.seCruzaCon(otro)) continue;
      if (bloque.aulaId && otro.aulaId === bloque.aulaId) {
        choques.push({ tipo: 'aula', cursoId: curso.id, curso: curso.nombre, bloque: otro });
      }
      if (docente && normalizar(curso.docente) === normalizar(docente)) {
        choques.push({ tipo: 'docente', cursoId: curso.id, curso: curso.nombre, bloque: otro });
      }
    }
  }
  return choques;
}

export function describirChoque(choque, nombreAula = 'el aula') {
  const franja = `${choque.bloque.nombreDia} ${choque.bloque.inicio}–${choque.bloque.fin}`;
  return choque.tipo === 'aula'
    ? `${nombreAula} ya está ocupada el ${franja} por "${choque.curso}".`
    : `El docente ya dicta "${choque.curso}" el ${franja}.`;
}
