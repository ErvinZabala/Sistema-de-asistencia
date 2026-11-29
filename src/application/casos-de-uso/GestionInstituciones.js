import { Institucion } from '../../domain/entidades/Institucion.js';
import { ErrorValidacion } from '../../domain/errores.js';
import { aDtoInstitucion, obtenerInstitucionOFallar } from '../comun.js';

/** Caso de uso: listar las instituciones (tenants) disponibles. */
export class ListarInstituciones {
  constructor({ institucionRepositorio, cursoRepositorio }) {
    this.instituciones = institucionRepositorio;
    this.cursos = cursoRepositorio;
  }

  async ejecutar() {
    const instituciones = await this.instituciones.obtenerTodas();
    const resultado = [];
    for (const i of instituciones) {
      const cursos = await this.cursos.listarPorInstitucion(i.id);
      resultado.push({ ...aDtoInstitucion(i), totalCursos: cursos.length });
    }
    return resultado.sort((a, b) => a.nombre.localeCompare(b.nombre));
  }
}

/** Caso de uso: registrar una nueva institución a partir de una plantilla (colegio o universidad). */
export class CrearInstitucion {
  constructor({ institucionRepositorio, generadorId }) {
    this.instituciones = institucionRepositorio;
    this.generadorId = generadorId;
  }

  async ejecutar({ nombre, tipo }) {
    const institucion = new Institucion({ id: this.generadorId.generar(), nombre, tipo });
    const existentes = await this.instituciones.obtenerTodas();
    const clave = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    if (existentes.some((i) => clave(i.nombre) === clave(institucion.nombre))) {
      throw new ErrorValidacion(`Ya existe una institución llamada "${institucion.nombre}".`, 'nombre');
    }
    await this.instituciones.guardar(institucion);
    return aDtoInstitucion(institucion);
  }
}

/** Caso de uso: cambiar la política de asistencia de una institución. */
export class ActualizarPolitica {
  constructor({ institucionRepositorio }) {
    this.instituciones = institucionRepositorio;
  }

  async ejecutar({ institucionId, ...cambios }) {
    const institucion = await obtenerInstitucionOFallar(this.instituciones, institucionId);
    const politica = institucion.actualizarPolitica(cambios);
    await this.instituciones.guardar(institucion);
    return politica.aPlano();
  }
}
