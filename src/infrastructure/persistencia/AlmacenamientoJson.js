/** Error técnico de persistencia (cuota llena, datos corruptos, almacenamiento bloqueado). */
export class ErrorPersistencia extends Error {
  constructor(mensaje, causa) {
    super(mensaje);
    this.name = 'ErrorPersistencia';
    this.cause = causa;
  }
}

/**
 * Adaptador sobre cualquier objeto con la API de Web Storage
 * (localStorage, sessionStorage o un doble en memoria para pruebas).
 * Serializa a JSON y aísla los errores técnicos.
 */
export class AlmacenamientoJson {
  constructor(storage, prefijo = 'registro-asistencia:v4:') {
    if (!storage) throw new ErrorPersistencia('No hay almacenamiento disponible en este navegador.');
    this.storage = storage;
    this.prefijo = prefijo;
    this.versiones = new Map();
  }

  /** Cambia cada vez que se escribe o elimina la clave: permite invalidar cachés. */
  version(clave) { return this.versiones.get(clave) ?? 0; }

  #cambio(clave) { this.versiones.set(clave, this.version(clave) + 1); }

  leer(clave, porDefecto) {
    let crudo;
    try {
      crudo = this.storage.getItem(this.prefijo + clave);
    } catch (e) {
      throw new ErrorPersistencia('No se pudo leer el almacenamiento del navegador.', e);
    }
    if (crudo === null || crudo === undefined) return porDefecto;
    try {
      return JSON.parse(crudo);
    } catch (e) {
      throw new ErrorPersistencia(`Los datos guardados en "${clave}" están dañados.`, e);
    }
  }

  escribir(clave, valor) {
    try {
      this.storage.setItem(this.prefijo + clave, JSON.stringify(valor));
      this.#cambio(clave);
    } catch (e) {
      throw new ErrorPersistencia('No se pudo guardar: el almacenamiento del navegador está lleno o bloqueado.', e);
    }
  }

  eliminar(clave) {
    this.storage.removeItem(this.prefijo + clave);
    this.#cambio(clave);
  }
}
