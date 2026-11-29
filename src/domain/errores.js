/**
 * Errores del dominio. Las capas externas los traducen a mensajes de UI,
 * pero el dominio no sabe nada de cómo se muestran.
 */
export class ErrorDominio extends Error {
  constructor(mensaje, detalles = {}) {
    super(mensaje);
    this.name = 'ErrorDominio';
    this.detalles = detalles;
  }
}

/** Un dato de entrada no cumple el formato esperado. `campo` indica cuál. */
export class ErrorValidacion extends ErrorDominio {
  constructor(mensaje, campo = null, detalles = {}) {
    super(mensaje, detalles);
    this.name = 'ErrorValidacion';
    this.campo = campo;
  }
}

/** Se violó una regla de negocio (p. ej. editar una sesión cerrada). */
export class ErrorReglaNegocio extends ErrorDominio {
  constructor(mensaje, detalles = {}) {
    super(mensaje, detalles);
    this.name = 'ErrorReglaNegocio';
  }
}

export class ErrorNoEncontrado extends ErrorDominio {
  constructor(mensaje, detalles = {}) {
    super(mensaje, detalles);
    this.name = 'ErrorNoEncontrado';
  }
}
