import { Curso } from '../../domain/entidades/Curso.js';
import { SesionAsistencia } from '../../domain/entidades/SesionAsistencia.js';
import { EstadoAsistencia } from '../../domain/valores/EstadoAsistencia.js';
import { CURSOS_DEMO, JUSTIFICACIONES_DEMO } from './datosDemo.js';

/** PRNG determinista (mulberry32): mismo historial demo en cada reinicio. */
function generadorAleatorio(semilla) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hash = (texto) => [...texto].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261);

/** Últimos `cantidad` días hábiles anteriores a `hoy` (AAAA-MM-DD), del más antiguo al más reciente. */
export function diasHabilesAnteriores(hoy, cantidad) {
  const [a, m, d] = hoy.split('-').map(Number);
  const fecha = new Date(Date.UTC(a, m - 1, d));
  const dias = [];
  while (dias.length < cantidad) {
    fecha.setUTCDate(fecha.getUTCDate() - 1);
    const diaSemana = fecha.getUTCDay();
    if (diaSemana !== 0 && diaSemana !== 6) dias.unshift(fecha.toISOString().slice(0, 10));
  }
  return dias;
}

const PROBABILIDADES = {
  ejemplar: { presente: 0.97, tardanza: 0.03, ausente: 0, licencia: 0 },
  normal: { presente: 0.84, tardanza: 0.08, ausente: 0.05, licencia: 0.03 },
  riesgo: { presente: 0.5, tardanza: 0.12, ausente: 0.33, licencia: 0.05 },
};

function elegirEstado(azar, perfil) {
  const p = PROBABILIDADES[perfil] ?? PROBABILIDADES.normal;
  let acumulado = 0;
  for (const estado of Object.values(EstadoAsistencia)) {
    acumulado += p[estado];
    if (azar < acumulado) return estado;
  }
  return EstadoAsistencia.PRESENTE;
}

/**
 * Carga datos de demostración usando los mismos repositorios (y por tanto
 * las mismas reglas de dominio) que la aplicación real.
 */
export class SembradorDemo {
  constructor({ cursoRepositorio, sesionRepositorio, almacenamiento, reloj, sesionesHistoricas = 12 }) {
    this.cursos = cursoRepositorio;
    this.sesiones = sesionRepositorio;
    this.almacenamiento = almacenamiento;
    this.reloj = reloj;
    this.sesionesHistoricas = sesionesHistoricas;
  }

  async sembrarSiVacio() {
    if ((await this.cursos.obtenerTodos()).length > 0) return false;
    await this.sembrar();
    return true;
  }

  async reiniciar() {
    this.almacenamiento.eliminar('cursos');
    this.almacenamiento.eliminar('sesiones');
    await this.sembrar();
  }

  async sembrar() {
    const hoy = this.reloj.hoy();
    const fechas = diasHabilesAnteriores(hoy, this.sesionesHistoricas);
    for (const datos of CURSOS_DEMO) {
      const curso = new Curso({ ...datos, estudiantes: datos.estudiantes.map(({ perfil: _p, ...e }) => e) });
      await this.cursos.guardar(curso);
      const azar = generadorAleatorio(hash(curso.id));
      for (const fecha of fechas) {
        const sesion = SesionAsistencia.iniciar(curso, fecha, hoy);
        datos.estudiantes.forEach((e) => {
          const estado = elegirEstado(azar(), e.perfil);
          const justificacion = estado === EstadoAsistencia.LICENCIA
            ? JUSTIFICACIONES_DEMO[Math.floor(azar() * JUSTIFICACIONES_DEMO.length)]
            : '';
          sesion.marcar(e.id, estado, justificacion);
        });
        sesion.cerrar(`${fecha}T14:00:00.000Z`);
        await this.sesiones.guardar(sesion);
      }
    }
  }
}
