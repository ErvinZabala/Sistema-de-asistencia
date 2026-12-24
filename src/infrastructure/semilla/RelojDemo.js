import { UnidadEducativa } from '../../domain/entidades/UnidadEducativa.js';
import { sumarDias } from '../../domain/valores/Fecha.js';
import { RelojSistema } from '../servicios/adaptadores.js';
import { calendario } from './SembradorDemo.js';
import { UNIDAD } from './datosDemo.js';

/**
 * Día en el que se sitúa la demostración: siempre uno de clases, para que se pueda
 * pasar lista cualquier día del año.
 * - En la gestión: el día real o, si es fin de semana o feriado, el último de clases.
 * - En vacaciones (y hasta mediados de marzo, sin historial todavía): el lunes de la última semana.
 */
export function diaDeDemostracion(real) {
  const anio = Number(real.slice(0, 4)) - (real.slice(5) < '03-15' ? 1 : 0);
  const u = new UnidadEducativa({ ...UNIDAD, gestion: anio, ...calendario(anio) });
  let dia = real > u.fin ? sumarDias(u.fin, -4) : real;
  while (!u.esDiaLectivo(dia)) dia = sumarDias(dia, -1);
  return dia;
}

/** Reloj de la demostración: la hora es la real; el día, siempre uno de clases. */
export class RelojDemo extends RelojSistema {
  constructor(base = new RelojSistema()) {
    super();
    this.base = base;
  }

  hoy() {
    const real = this.base.hoy();
    if (this.real !== real) {
      this.real = real;
      this.dia = diaDeDemostracion(real);
    }
    return this.dia;
  }

  ahora() {
    const [a, m, d] = this.hoy().split('-').map(Number);
    const momento = new Date(this.base.ahora());
    momento.setFullYear(a, m - 1, d);
    return momento.toISOString();
  }

  /** ¿El día mostrado no es el real? La interfaz lo avisa. */
  get simulado() { return this.hoy() !== this.base.hoy(); }
}
