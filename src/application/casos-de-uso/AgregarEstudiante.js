import { Estudiante } from '../../domain/entidades/Estudiante.js';
import { validarEdadParaInstitucion } from '../../domain/valores/PlantillaInstitucion.js';
import { aDtoEstudiante, institucionDeCurso, obtenerCursoOFallar } from '../comun.js';

/** Caso de uso: inscribir un estudiante nuevo en un curso (respeta cupo y edad según el tipo de institución). */
export class AgregarEstudiante {
  constructor({ cursoRepositorio, institucionRepositorio = null, generadorId }) {
    this.cursos = cursoRepositorio;
    this.instituciones = institucionRepositorio;
    this.generadorId = generadorId;
  }

  async ejecutar({ cursoId, nombre, edad, avatar = null }) {
    const curso = await obtenerCursoOFallar(this.cursos, cursoId);
    const estudiante = new Estudiante({ id: this.generadorId.generar(), nombre, edad, avatar });
    const institucion = await institucionDeCurso(this.instituciones, curso);
    if (institucion) validarEdadParaInstitucion(estudiante.edad, institucion.tipo);
    curso.agregarEstudiante(estudiante);
    await this.cursos.guardar(curso);
    return aDtoEstudiante(estudiante);
  }
}
