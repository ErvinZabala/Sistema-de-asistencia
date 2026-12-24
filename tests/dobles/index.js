/**
 * Dobles de prueba: los casos de uso se ejecutan sin navegador, con un
 * almacenamiento en memoria, reloj fijo, ids secuenciales y descarga espía.
 */
import { Reloj, GeneradorId, ServicioDescarga } from '../../src/application/puertos/index.js';
import { crearContenedor } from '../../src/contenedor.js';
import { UnidadEducativa } from '../../src/domain/entidades/UnidadEducativa.js';

/** Hoy en las pruebas: lunes 7 de diciembre de 2026 (tercer trimestre en curso). */
export const HOY = '2026-12-07';

export class StorageEnMemoria {
  constructor() { this.mapa = new Map(); }

  getItem(k) { return this.mapa.has(k) ? this.mapa.get(k) : null; }

  setItem(k, v) { this.mapa.set(k, String(v)); }

  removeItem(k) { this.mapa.delete(k); }
}

export class RelojFijo extends Reloj {
  constructor(fecha = HOY) { super(); this.fecha = fecha; }

  hoy() { return this.fecha; }

  ahora() { return `${this.fecha}T13:30:00.000Z`; }
}

export class GeneradorSecuencial extends GeneradorId {
  constructor() { super(); this.n = 0; }

  generar() { this.n += 1; return `nuevo-${this.n}`; }
}

export class DescargaEspia extends ServicioDescarga {
  constructor() { super(); this.archivos = []; }

  descargar(nombreArchivo, contenido, tipoMime) { this.archivos.push({ nombreArchivo, contenido, tipoMime }); }
}

/**
 * Contenedor real con la unidad educativa de demostración ya sembrada.
 * La semilla es determinista, así que sus casos guionados sirven de escenario:
 * sec4a-20 con 4 faltas seguidas, seg-1 abierto (pri3a-16), lic-1 vigente (pri1a-20)…
 */
export async function demo(hoy = HOY) {
  const storage = new StorageEnMemoria();
  const reloj = new RelojFijo(hoy);
  const descargas = new DescargaEspia();
  const c = crearContenedor({ storage, reloj, generadorId: new GeneradorSecuencial(), servicioDescarga: descargas });
  await c.sembrarSiVacio();
  return { ...c, cu: c.casosDeUso, storage, descargas };
}

/** Gestión 2026 con tres trimestres y un feriado, para las pruebas de dominio. */
export const datosUnidad = (cambios = {}) => ({
  id: 'ue',
  nombre: 'Unidad Educativa de Prueba',
  codigoSie: '80900001',
  distrito: 'Santa Cruz 3',
  director: 'Lic. Ana Pérez',
  regente: 'Prof. Luis Rojas',
  gestion: 2026,
  trimestres: [
    { numero: 1, inicio: '2026-02-02', fin: '2026-05-08' },
    { numero: 2, inicio: '2026-05-11', fin: '2026-08-28' },
    { numero: 3, inicio: '2026-08-31', fin: '2026-12-11' },
  ],
  noLectivos: [{ desde: '2026-11-02', motivo: 'Todos Santos' }],
  ...cambios,
});

export const unidadDePrueba = (cambios) => new UnidadEducativa(datosUnidad(cambios));
