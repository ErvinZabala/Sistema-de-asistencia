import { Estudiante, PARENTESCOS } from '../../domain/entidades/Estudiante.js';
import { Maestro } from '../../domain/entidades/Maestro.js';
import { Paralelo } from '../../domain/entidades/Paralelo.js';
import { ListaDiaria } from '../../domain/entidades/ListaDiaria.js';
import { ErrorReglaNegocio, ErrorValidacion } from '../../domain/errores.js';
import { NIVELES, TURNOS, nombreGrado } from '../../domain/valores/Nivel.js';
import { normalizar } from '../../domain/valores/Texto.js';
import {
  alertasActuales, cargarTodo, dtoEstudiante, dtoMaestro, dtoParalelo, dtoTrimestre, dtoUnidad, obtenerOFallar, porOrden, seguimientoAbiertoDe, unidad,
} from '../comun.js';

/**
 * Caso de uso: datos de la unidad educativa para el armazón de la aplicación,
 * con los pendientes que se muestran en el menú (listas de hoy y alertas sin atender).
 */
export class ObtenerUnidad {
  constructor(d) { this.d = d; }

  async ejecutar() {
    const todo = await cargarTodo(this.d);
    const { unidad: u, hoy } = todo;
    const lectivo = u.esDiaLectivo(hoy);
    const listasHoy = lectivo
      ? todo.paralelos.filter((p) => todo.estudiantes.some((e) => e.paraleloId === p.id && e.vigenteEn(hoy))
        && !todo.listaPorId.get(ListaDiaria.idDe(p.id, hoy))?.registrada).length
      : 0;
    const alertasSinAtender = todo.estudiantes.filter((e) => alertasActuales(todo, e).length && !seguimientoAbiertoDe(todo, e.id)).length;
    return {
      ...dtoUnidad(u),
      hoy,
      lectivo,
      trimestreVigente: dtoTrimestre(u.trimestreVigente(hoy)),
      pendientes: { listasHoy, alertasSinAtender },
      paralelos: todo.paralelos.map((p) => dtoParalelo(p, todo.maestroPorId.get(p.maestroId))),
      maestros: todo.maestros.map(dtoMaestro).sort((a, b) => a.apellidos.localeCompare(b.apellidos, 'es')),
    };
  }
}

export class ActualizarReglas {
  constructor(d) { this.d = d; }

  async ejecutar(datos) {
    const u = await unidad(this.d);
    u.actualizarReglas(datos);
    await this.d.unidades.guardar(u);
    return u.reglas.aPlano();
  }
}

export class AgregarNoLectivo {
  constructor(d) { this.d = d; }

  async ejecutar({ desde, hasta, motivo }) {
    const u = await unidad(this.d);
    const cerrado = u.trimestres.find((t) => t.cerradoEn && desde <= t.fin && t.inicio <= (hasta || desde));
    if (cerrado) throw new ErrorReglaNegocio('No se puede cambiar el calendario de un trimestre cerrado.');
    const n = u.agregarNoLectivo({ desde, hasta: hasta || desde, motivo });
    await this.d.unidades.guardar(u);
    return n;
  }
}

export class QuitarNoLectivo {
  constructor(d) { this.d = d; }

  async ejecutar({ id }) {
    const u = await unidad(this.d);
    u.quitarNoLectivo(id);
    await this.d.unidades.guardar(u);
  }
}

/** Caso de uso: padrón de estudiantes (filtrable por paralelo y texto). */
export class ListarEstudiantes {
  constructor(d) { this.d = d; }

  async ejecutar({ paraleloId = null, busqueda = '', incluirRetirados = false } = {}) {
    const todo = await cargarTodo(this.d);
    const q = normalizar(busqueda);
    const filas = todo.estudiantes
      .filter((e) => (!paraleloId || e.paraleloId === paraleloId) && (incluirRetirados || e.activo))
      .filter((e) => !q || normalizar(`${e.rude} ${e.nombreCompleto} ${e.tutor.nombre}`).includes(q))
      .map((e) => {
        const p = todo.paraleloPorId.get(e.paraleloId);
        return { ...dtoEstudiante(e), edad: e.edadEn(todo.hoy), paralelo: p ? dtoParalelo(p, todo.maestroPorId.get(p.maestroId)) : null, alertas: alertasActuales(todo, e), orden: p?.orden ?? 0 };
      })
      .sort((a, b) => (paraleloId ? 0 : a.orden - b.orden) || a.nombre.localeCompare(b.nombre, 'es'));
    return { filas, total: filas.length, parentescos: PARENTESCOS };
  }
}

/** Caso de uso: inscribir a un estudiante. Regla: el RUDE no se repite. */
export class RegistrarEstudiante {
  constructor(d) { this.d = d; }

  async ejecutar({ rude, apellidos, nombres, fechaNacimiento, paraleloId, ingreso = null, tutorNombre, tutorParentesco, tutorTelefono }) {
    await obtenerOFallar(this.d.paralelos, paraleloId, 'Selecciona el paralelo.');
    const u = await unidad(this.d);
    const fechaIngreso = ingreso || this.d.reloj.hoy();
    if (fechaIngreso < u.inicio || fechaIngreso > u.fin) throw new ErrorValidacion(`La inscripción debe estar dentro de la gestión ${u.gestion}.`, 'ingreso');
    const e = new Estudiante({
      id: this.d.generadorId.generar(), rude, apellidos, nombres, fechaNacimiento, paraleloId, ingreso: fechaIngreso,
      tutor: { nombre: tutorNombre, parentesco: tutorParentesco, telefono: tutorTelefono },
    });
    if ((await this.d.estudiantes.listar({ rude: e.rude })).length) throw new ErrorValidacion(`El RUDE ${e.rude} ya está registrado.`, 'rude');
    await this.d.estudiantes.guardar(e);
    return dtoEstudiante(e);
  }
}

export class RetirarEstudiante {
  constructor(d) { this.d = d; }

  async ejecutar({ id, fecha, motivo }) {
    const e = await obtenerOFallar(this.d.estudiantes, id, 'No existe el estudiante.');
    if (fecha > this.d.reloj.hoy()) throw new ErrorValidacion('La fecha de retiro no puede ser futura.', 'fecha');
    e.retirar({ fecha, motivo });
    await this.d.estudiantes.guardar(e);
    return dtoEstudiante(e);
  }
}

/** Caso de uso: plantel de maestras y maestros con los paralelos a su cargo. */
export class ListarMaestros {
  constructor(d) { this.d = d; }

  async ejecutar() {
    const [maestros, paralelos] = await Promise.all([this.d.maestros.listar(), this.d.paralelos.listar()]);
    return maestros
      .map((m) => ({ ...dtoMaestro(m), paralelos: paralelos.filter((p) => p.maestroId === m.id).sort(porOrden).map((p) => dtoParalelo(p)) }))
      .sort((a, b) => a.apellidos.localeCompare(b.apellidos, 'es'));
  }
}

export class RegistrarMaestro {
  constructor(d) { this.d = d; }

  async ejecutar({ nombres, apellidos, especialidad, telefono }) {
    const m = new Maestro({ id: this.d.generadorId.generar(), nombres, apellidos, especialidad, telefono });
    const repetido = (await this.d.maestros.listar()).some((x) => normalizar(x.nombreCompleto) === normalizar(m.nombreCompleto));
    if (repetido) throw new ErrorValidacion(`${m.nombreCompleto} ya está registrado.`, 'nombres');
    await this.d.maestros.guardar(m);
    return dtoMaestro(m);
  }
}

/** Caso de uso: paralelos de la gestión con su matrícula. */
export class ListarParalelos {
  constructor(d) { this.d = d; }

  async ejecutar() {
    const [paralelos, maestros, estudiantes] = await Promise.all([this.d.paralelos.listar(), this.d.maestros.listar(), this.d.estudiantes.listar()]);
    return {
      paralelos: paralelos.sort(porOrden).map((p) => ({
        ...dtoParalelo(p, maestros.find((m) => m.id === p.maestroId)),
        inscritos: estudiantes.filter((e) => e.paraleloId === p.id && e.activo).length,
        retirados: estudiantes.filter((e) => e.paraleloId === p.id && !e.activo).length,
      })),
      niveles: Object.values(NIVELES).map((n) => ({ clave: n.clave, nombre: n.corto, grados: Array.from({ length: n.grados }, (_, i) => ({ valor: i + 1, nombre: nombreGrado(n.clave, i + 1) })) })),
      turnos: TURNOS,
    };
  }
}

/** Caso de uso: abrir un paralelo. Regla: no se repite nivel, grado y letra. */
export class CrearParalelo {
  constructor(d) { this.d = d; }

  async ejecutar({ nivel, grado, letra, turno, maestroId = null, aula = null }) {
    const p = new Paralelo({ id: this.d.generadorId.generar(), nivel, grado, letra, turno, maestroId, aula });
    if (maestroId) await obtenerOFallar(this.d.maestros, maestroId, 'No existe esa maestra o maestro.');
    if ((await this.d.paralelos.listar()).some((x) => x.nivel === p.nivel && x.grado === p.grado && x.letra === p.letra)) {
      throw new ErrorValidacion(`Ya existe ${p.nombreCompleto}.`, 'letra');
    }
    await this.d.paralelos.guardar(p);
    return dtoParalelo(p);
  }
}

export class AsignarMaestro {
  constructor(d) { this.d = d; }

  async ejecutar({ paraleloId, maestroId }) {
    const p = await obtenerOFallar(this.d.paralelos, paraleloId, 'No existe el paralelo.');
    const m = await obtenerOFallar(this.d.maestros, maestroId, 'No existe esa maestra o maestro.');
    p.asignarMaestro(m.id);
    await this.d.paralelos.guardar(p);
    return dtoParalelo(p, m);
  }
}
