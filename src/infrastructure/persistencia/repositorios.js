import {
  UnidadRepositorio, ParaleloRepositorio, MaestroRepositorio, EstudianteRepositorio,
  ListaRepositorio, LicenciaRepositorio, SeguimientoRepositorio,
} from '../../domain/repositorios/index.js';
import { UnidadEducativa } from '../../domain/entidades/UnidadEducativa.js';
import { Paralelo } from '../../domain/entidades/Paralelo.js';
import { Maestro } from '../../domain/entidades/Maestro.js';
import { Estudiante } from '../../domain/entidades/Estudiante.js';
import { ListaDiaria } from '../../domain/entidades/ListaDiaria.js';
import { Licencia } from '../../domain/entidades/Licencia.js';
import { Seguimiento } from '../../domain/entidades/Seguimiento.js';
import { LETRA } from '../../domain/valores/EstadoAsistencia.js';

/**
 * Colección de registros planos guardada bajo una clave de Web Storage.
 * Mantiene una copia en memoria (se invalida al escribir) para no volver a
 * parsear JSON en cada consulta.
 */
class Coleccion {
  #cache = null;
  #version = -1;

  constructor(almacenamiento, clave) {
    this.almacenamiento = almacenamiento;
    this.clave = clave;
  }

  /** Relee si la clave cambió por otra vía (p. ej. al reiniciar la demo). */
  todos() {
    const version = this.almacenamiento.version?.(this.clave) ?? 0;
    if (this.#cache === null || version !== this.#version) {
      this.#cache = this.almacenamiento.leer(this.clave, {});
      this.#version = version;
    }
    return this.#cache;
  }

  #reemplazar(todos) {
    this.almacenamiento.escribir(this.clave, todos);
    this.#cache = todos;
    this.#version = this.almacenamiento.version?.(this.clave) ?? 0;
  }

  poner(id, registro) {
    this.#reemplazar({ ...this.todos(), [id]: registro });
  }

  ponerVarios(pares) {
    this.#reemplazar({ ...this.todos(), ...Object.fromEntries(pares) });
  }

  quitar(id) {
    const { [id]: _quitado, ...resto } = this.todos();
    this.#reemplazar(resto);
  }
}

const coincide = (registro, criterio) => Object.entries(criterio).every(([k, v]) => v === undefined || registro[k] === v);

/** Fábrica de repositorios: cada uno implementa su puerto del dominio con un mapeo entidad ↔ registro. */
function crearRepositorio(Base, { clave, aEntidad, aRegistro }) {
  return class extends Base {
    constructor(almacenamiento) {
      super();
      this.coleccion = new Coleccion(almacenamiento, clave);
    }

    async obtenerPorId(id) {
      const r = this.coleccion.todos()[id];
      return r ? aEntidad(r) : null;
    }

    async listar(criterio = {}) {
      return Object.values(this.coleccion.todos()).filter((r) => coincide(r, criterio)).map(aEntidad);
    }

    async guardar(entidad) {
      this.coleccion.poner(entidad.id, aRegistro(entidad));
    }

    /** Escritura en lote (la usa el sembrador de la demo). */
    async guardarVarios(entidades) {
      this.coleccion.ponerVarios(entidades.map((e) => [e.id, aRegistro(e)]));
    }

    async eliminar(id) {
      this.coleccion.quitar(id);
    }
  };
}

export const RepositorioUnidades = crearRepositorio(UnidadRepositorio, {
  clave: 'unidades',
  aEntidad: (r) => new UnidadEducativa(r),
  aRegistro: (u) => ({
    id: u.id, nombre: u.nombre, codigoSie: u.codigoSie, distrito: u.distrito, director: u.director, regente: u.regente,
    gestion: u.gestion, trimestres: u.trimestres, noLectivos: u.noLectivos.map(({ desde, hasta, motivo }) => ({ desde, hasta, motivo })),
    reglas: u.reglas.aPlano(),
  }),
});

export const RepositorioParalelos = crearRepositorio(ParaleloRepositorio, {
  clave: 'paralelos',
  aEntidad: (r) => new Paralelo(r),
  aRegistro: (p) => ({ id: p.id, nivel: p.nivel, grado: p.grado, letra: p.letra, turno: p.turno, maestroId: p.maestroId, aula: p.aula }),
});

export const RepositorioMaestros = crearRepositorio(MaestroRepositorio, {
  clave: 'maestros',
  aEntidad: (r) => new Maestro(r),
  aRegistro: (m) => ({ id: m.id, nombres: m.nombres, apellidos: m.apellidos, especialidad: m.especialidad, telefono: m.telefono }),
});

export const RepositorioEstudiantes = crearRepositorio(EstudianteRepositorio, {
  clave: 'estudiantes',
  aEntidad: (r) => new Estudiante(r),
  aRegistro: (e) => ({
    id: e.id, rude: e.rude, apellidos: e.apellidos, nombres: e.nombres, fechaNacimiento: e.fechaNacimiento,
    paraleloId: e.paraleloId, ingreso: e.ingreso, retiro: e.retiro, tutor: e.tutor,
  }),
});

const DE_LETRA = Object.fromEntries(Object.entries(LETRA).map(([estado, letra]) => [letra, estado]));

/**
 * Las listas son el grueso de los datos (una por paralelo y día): se guardan
 * compactas, con una letra por estudiante y solo las notas que existen.
 */
export const RepositorioListas = crearRepositorio(ListaRepositorio, {
  clave: 'listas',
  aEntidad: (r) => new ListaDiaria({
    ...r,
    registros: r.ids.map((estudianteId, i) => ({ estudianteId, estado: DE_LETRA[r.marcas[i]], nota: r.notas?.[estudianteId] ?? '' })),
  }),
  aRegistro: (l) => {
    const registros = l.registros;
    const notas = Object.fromEntries(registros.filter((x) => x.nota).map((x) => [x.estudianteId, x.nota]));
    return {
      id: l.id, paraleloId: l.paraleloId, fecha: l.fecha, registradaPor: l.registradaPor, registradaEn: l.registradaEn,
      ids: registros.map((x) => x.estudianteId), marcas: registros.map((x) => LETRA[x.estado]).join(''), ...(Object.keys(notas).length ? { notas } : {}),
    };
  },
});

export const RepositorioLicencias = crearRepositorio(LicenciaRepositorio, {
  clave: 'licencias',
  aEntidad: (r) => new Licencia(r),
  aRegistro: (l) => ({ ...l }),
});

export const RepositorioSeguimientos = crearRepositorio(SeguimientoRepositorio, {
  clave: 'seguimientos',
  aEntidad: (r) => new Seguimiento(r),
  aRegistro: (s) => ({
    id: s.id, estudianteId: s.estudianteId, abiertoEn: s.abiertoEn, motivo: s.motivo, abiertoPor: s.abiertoPor,
    acciones: s.acciones, cierre: s.cierre, abierto: s.abierto,
  }),
});
