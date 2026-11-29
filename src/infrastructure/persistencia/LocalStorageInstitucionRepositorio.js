import { InstitucionRepositorio } from '../../domain/repositorios/InstitucionRepositorio.js';
import { Institucion } from '../../domain/entidades/Institucion.js';

const CLAVE = 'instituciones';

const aRegistro = (i) => ({
  id: i.id,
  nombre: i.nombre,
  tipo: i.tipo,
  politica: i.politica.aPlano(),
  programas: i.programas.map((p) => ({ ...p })),
  asignaturas: i.asignaturas.map((a) => ({ ...a })),
  periodos: i.periodos.map((p) => ({ ...p })),
  aulas: i.aulas.map((a) => ({ ...a })),
});

/** Implementación del puerto InstitucionRepositorio sobre Web Storage. */
export class LocalStorageInstitucionRepositorio extends InstitucionRepositorio {
  constructor(almacenamiento) {
    super();
    this.almacenamiento = almacenamiento;
  }

  #leerTodas() {
    return this.almacenamiento.leer(CLAVE, []);
  }

  async obtenerTodas() {
    return this.#leerTodas().map((r) => new Institucion(r));
  }

  async obtenerPorId(id) {
    const r = this.#leerTodas().find((x) => x.id === id);
    return r ? new Institucion(r) : null;
  }

  async guardar(institucion) {
    const todas = this.#leerTodas();
    const indice = todas.findIndex((x) => x.id === institucion.id);
    if (indice === -1) todas.push(aRegistro(institucion));
    else todas[indice] = aRegistro(institucion);
    this.almacenamiento.escribir(CLAVE, todas);
  }
}
