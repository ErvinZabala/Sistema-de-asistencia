import { Estudiante } from '../../domain/entidades/Estudiante.js';
import { aDtoEstudiante, obtenerCursoOFallar } from '../comun.js';

/** Caso de uso: inscribir un estudiante nuevo en un curso. */
export class AgregarEstudiante {
  constructor({ cursoRepositorio, generadorId }) {
    this.cursos = cursoRepositorio;
    this.generadorId = generadorId;
  }

  async ejecutar({ cursoId, nombre, edad, avatar = null }) {
    const curso = await obtenerCursoOFallar(this.cursos, cursoId);
    const estudiante = new Estudiante({ id: this.generadorId.generar(), nombre, edad, avatar });
    curso.agregarEstudiante(estudiante);
    await this.cursos.guardar(curso);
    return aDtoEstudiante(estudiante);
  }
}
