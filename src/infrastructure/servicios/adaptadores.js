import { Reloj, GeneradorId, ServicioDescarga } from '../../application/puertos/index.js';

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
