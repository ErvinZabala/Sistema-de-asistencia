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
  constructor(storage, prefijo = 'gestor-asistencias:v2:') {
    if (!storage) throw new ErrorPersistencia('No hay almacenamiento disponible en este navegador.');
    this.storage = storage;
    this.prefijo = prefijo;
  }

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
    } catch (e) {
      throw new ErrorPersistencia('No se pudo guardar: el almacenamiento del navegador está lleno o bloqueado.', e);
    }
  }

  eliminar(clave) {
    this.storage.removeItem(this.prefijo + clave);
  }
}
