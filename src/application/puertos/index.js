/**
 * Puertos que la capa de aplicación necesita del exterior.
 * Se definen aquí (hacia el centro) y se implementan en infraestructura.
 * Así los casos de uso se prueban con dobles, sin navegador ni reloj real.
 */

/** @interface Fuente de la fecha actual (inyectable para pruebas deterministas). */
export class Reloj {
  /** @returns {string} fecha local 'AAAA-MM-DD' */
  hoy() { throw new Error('Reloj.hoy no implementado'); }

  /** @returns {string} instante ISO-8601 */
  ahora() { throw new Error('Reloj.ahora no implementado'); }
}

/** @interface Genera identificadores únicos para entidades nuevas. */
export class GeneradorId {
  /** @returns {string} */
  generar() { throw new Error('GeneradorId.generar no implementado'); }
}

/** @interface Entrega un archivo generado al usuario (descarga, correo, etc.). */
export class ServicioDescarga {
  /** @returns {Promise<void>|void} */
  descargar(_nombreArchivo, _contenido, _tipoMime) { throw new Error('ServicioDescarga.descargar no implementado'); }
}

/** @interface Preferencias del usuario (p. ej. la institución activa). */
export class Preferencias {
  obtener(_clave, _porDefecto) { throw new Error('Preferencias.obtener no implementado'); }

  guardar(_clave, _valor) { throw new Error('Preferencias.guardar no implementado'); }
}
