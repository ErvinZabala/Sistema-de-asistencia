import { BloqueHorario, DIAS, diaDeSemana } from '../../domain/valores/BloqueHorario.js';
import { detectarChoques, describirChoque } from '../../domain/servicios/DetectorChoques.js';
import { ErrorReglaNegocio } from '../../domain/errores.js';
import { aDtoCurso, aDtoInstitucion, obtenerCursoOFallar, obtenerInstitucionOFallar } from '../comun.js';

/**
 * Caso de uso: agregar un bloque al horario semanal de un curso.
 * Reglas: el aula debe tener capacidad para los inscritos y no puede haber
 * choques de aula ni de docente con otros cursos del mismo periodo.
 */
export class AgregarBloqueHorario {
  constructor({ cursoRepositorio, institucionRepositorio }) {
    this.cursos = cursoRepositorio;
    this.instituciones = institucionRepositorio;
  }

  async ejecutar({ cursoId, dia, inicio, fin, aulaId = null }) {
    const curso = await obtenerCursoOFallar(this.cursos, cursoId);
    const inst = await obtenerInstitucionOFallar(this.instituciones, curso.institucionId);
    const aulaFinal = aulaId || curso.aulaId || null;
    const aula = aulaFinal ? inst.aula(aulaFinal) : null;
    if (aula && curso.totalEstudiantes > aula.capacidad) {
      throw new ErrorReglaNegocio(`${aula.nombre} tiene capacidad para ${aula.capacidad} y el curso tiene ${curso.totalEstudiantes} estudiantes.`);
    }
    const bloque = new BloqueHorario({ dia, inicio, fin, aulaId: aulaFinal });

    const delPeriodo = (await this.cursos.listarPorInstitucion(inst.id)).filter((c) => c.periodoId === curso.periodoId);
    const choques = detectarChoques(bloque, { cursoId, docente: curso.docente }, delPeriodo);
    if (choques.length > 0) {
      const extra = choques.length > 1 ? ` (y ${choques.length - 1} choque(s) más)` : '';
      throw new ErrorReglaNegocio(describirChoque(choques[0], aula?.nombre) + extra, {
        choques: choques.map((c) => ({ tipo: c.tipo, cursoId: c.cursoId, curso: c.curso, ...c.bloque.aPlano() })),
      });
    }

    curso.agregarBloque(bloque);
    await this.cursos.guardar(curso);
    return aDtoCurso(curso, inst).horario;
  }
}

export class QuitarBloqueHorario {
  constructor({ cursoRepositorio, institucionRepositorio }) {
    this.cursos = cursoRepositorio;
    this.instituciones = institucionRepositorio;
  }

  async ejecutar({ cursoId, dia, inicio }) {
    const curso = await obtenerCursoOFallar(this.cursos, cursoId);
    curso.quitarBloque({ dia, inicio });
    await this.cursos.guardar(curso);
    const inst = await this.instituciones.obtenerPorId(curso.institucionId);
    return aDtoCurso(curso, inst).horario;
  }
}

const horaEntera = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:00`;

/** Caso de uso: horario semanal de la institución (por periodo), con filtros por aula o docente. */
export class ObtenerHorario {
  constructor({ cursoRepositorio, institucionRepositorio, reloj }) {
    this.cursos = cursoRepositorio;
    this.instituciones = institucionRepositorio;
    this.reloj = reloj;
  }

  async ejecutar({ institucionId, periodoId = null }) {
    const inst = await obtenerInstitucionOFallar(this.instituciones, institucionId);
    const hoy = this.reloj.hoy();
    const periodo = periodoId ? inst.periodo(periodoId) : inst.periodoVigente(hoy);
    const cursos = (await this.cursos.listarPorInstitucion(institucionId))
      .filter((c) => !periodo || c.periodoId === periodo.id)
      .sort((a, b) => a.nombre.localeCompare(b.nombre));

    const bloques = cursos.flatMap((c, indice) => {
      const dto = aDtoCurso(c, inst);
      return dto.horario.map((b) => ({
        ...b,
        cursoId: c.id,
        curso: c.nombre,
        sigla: dto.asignatura?.sigla ?? null,
        paralelo: c.paralelo,
        docente: c.docente,
        color: indice % 8,
        minutoInicio: new BloqueHorario(b).minutoInicio,
        minutoFin: new BloqueHorario(b).minutoFin,
      }));
    });

    const desde = bloques.length ? Math.min(...bloques.map((b) => b.minutoInicio)) : 7 * 60;
    const hasta = bloques.length ? Math.max(...bloques.map((b) => b.minutoFin)) : 13 * 60;
    const diasConClase = Math.max(5, ...bloques.map((b) => b.dia));

    return {
      institucion: aDtoInstitucion(inst),
      periodo: periodo ? { ...periodo } : null,
      periodos: inst.periodos.map((p) => ({ ...p })),
      aulas: inst.aulas.map((a) => ({ id: a.id, nombre: a.nombre })),
      docentes: [...new Set(cursos.map((c) => c.docente))].sort(),
      dias: DIAS.slice(1, diasConClase + 1).map((nombre, i) => ({ numero: i + 1, nombre })),
      hoyDia: diaDeSemana(hoy),
      desde: horaEntera(desde),
      hasta: horaEntera(Math.ceil(hasta / 60) * 60),
      bloques,
      cursosSinHorario: cursos.filter((c) => c.horario.length === 0).map((c) => ({ id: c.id, nombre: c.nombre })),
    };
  }
}
