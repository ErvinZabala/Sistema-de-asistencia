import { SesionRepositorio } from '../../domain/repositorios/SesionRepositorio.js';
import { SesionAsistencia } from '../../domain/entidades/SesionAsistencia.js';

const CLAVE = 'sesiones';

const aRegistro = (sesion) => ({
  cursoId: sesion.cursoId,
  fecha: sesion.fecha,
  cerrada: sesion.cerrada,
  cerradaEn: sesion.cerradaEn,
  registros: sesion.registros,
});

const aEntidad = (registro) => new SesionAsistencia(registro);

/** Implementación del puerto SesionRepositorio sobre Web Storage (indexado por "curso:fecha"). */
export class LocalStorageSesionRepositorio extends SesionRepositorio {
  constructor(almacenamiento) {
    super();
    this.almacenamiento = almacenamiento;
  }

  #leerTodas() {
    return this.almacenamiento.leer(CLAVE, {});
  }

  async obtener(cursoId, fecha) {
    const registro = this.#leerTodas()[`${cursoId}:${fecha}`];
    return registro ? aEntidad(registro) : null;
  }

  async listarPorCurso(cursoId) {
    return Object.values(this.#leerTodas())
      .filter((r) => r.cursoId === cursoId)
      .sort((a, b) => a.fecha.localeCompare(b.fecha))
      .map(aEntidad);
  }

  async guardar(sesion) {
    const todas = this.#leerTodas();
    todas[sesion.id] = aRegistro(sesion);
    this.almacenamiento.escribir(CLAVE, todas);
  }
}
