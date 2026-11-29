import { Reloj, GeneradorId, ServicioDescarga, Preferencias } from '../../application/puertos/index.js';

/** Preferencias del usuario guardadas junto al resto de datos locales. */
export class PreferenciasLocales extends Preferencias {
  constructor(almacenamiento) {
    super();
    this.almacenamiento = almacenamiento;
  }

  obtener(clave, porDefecto = null) {
    return this.almacenamiento.leer('preferencias', {})[clave] ?? porDefecto;
  }

  guardar(clave, valor) {
    this.almacenamiento.escribir('preferencias', { ...this.almacenamiento.leer('preferencias', {}), [clave]: valor });
  }
}

const dosDigitos = (n) => String(n).padStart(2, '0');

/** Reloj real del sistema (fecha local del usuario, no UTC). */
export class RelojSistema extends Reloj {
  hoy() {
    const d = new Date();
    return `${d.getFullYear()}-${dosDigitos(d.getMonth() + 1)}-${dosDigitos(d.getDate())}`;
  }

  ahora() {
    return new Date().toISOString();
  }
}

export class GeneradorIdAleatorio extends GeneradorId {
  generar() {
    if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
    return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }
}

/** Descarga un archivo en el navegador mediante un Blob temporal. */
export class DescargaNavegador extends ServicioDescarga {
  descargar(nombreArchivo, contenido, tipoMime) {
    const url = URL.createObjectURL(new Blob([contenido], { type: tipoMime }));
    const enlace = Object.assign(document.createElement('a'), { href: url, download: nombreArchivo });
    document.body.append(enlace);
    enlace.click();
    enlace.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
