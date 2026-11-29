import { Curso } from '../../domain/entidades/Curso.js';
import { Institucion } from '../../domain/entidades/Institucion.js';
import { SesionAsistencia } from '../../domain/entidades/SesionAsistencia.js';
import { EstadoAsistencia } from '../../domain/valores/EstadoAsistencia.js';
import { diaDeSemana } from '../../domain/valores/BloqueHorario.js';
import { INSTITUCIONES_DEMO, JUSTIFICACIONES_DEMO } from './datosDemo.js';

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

export function sumarDias(fechaIso, dias) {
  const [a, m, d] = fechaIso.split('-').map(Number);
  const fecha = new Date(Date.UTC(a, m - 1, d + dias));
  return fecha.toISOString().slice(0, 10);
}

/** Últimos `cantidad` días hábiles anteriores a `hoy` (AAAA-MM-DD), del más antiguo al más reciente. */
export function diasHabilesAnteriores(hoy, cantidad) {
  const dias = [];
  let fecha = hoy;
  while (dias.length < cantidad) {
    fecha = sumarDias(fecha, -1);
    if (diaDeSemana(fecha) <= 5) dias.unshift(fecha);
  }
  return dias;
}

/** Fechas de clase de un curso (según su horario) en las últimas `semanas`, sin incluir hoy. */
export function fechasDeClase(curso, hoy, semanas, desde) {
  const fechas = [];
  for (let i = semanas * 7; i >= 1; i -= 1) {
    const fecha = sumarDias(hoy, -i);
    if (fecha >= desde && curso.tieneClaseEl(diaDeSemana(fecha))) fechas.push(fecha);
  }
  return fechas;
}

const PROBABILIDADES = {
  ejemplar: { presente: 0.97, tardanza: 0.03, ausente: 0, licencia: 0 },
  normal: { presente: 0.85, tardanza: 0.07, ausente: 0.05, licencia: 0.03 },
  riesgo: { presente: 0.52, tardanza: 0.1, ausente: 0.33, licencia: 0.05 },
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
  constructor({ institucionRepositorio, cursoRepositorio, sesionRepositorio, almacenamiento, reloj, semanasHistoricas = 6 }) {
    this.instituciones = institucionRepositorio;
    this.cursos = cursoRepositorio;
    this.sesiones = sesionRepositorio;
    this.almacenamiento = almacenamiento;
    this.reloj = reloj;
    this.semanas = semanasHistoricas;
  }

  async sembrarSiVacio() {
    if ((await this.instituciones.obtenerTodas()).length > 0) return false;
    await this.sembrar();
    return true;
  }

  async reiniciar() {
    ['instituciones', 'cursos', 'sesiones'].forEach((clave) => this.almacenamiento.eliminar(clave));
    await this.sembrar();
  }

  async sembrar() {
    const hoy = this.reloj.hoy();
    const anio = hoy.slice(0, 4);
    for (const datos of INSTITUCIONES_DEMO) {
      const periodos = datos.periodos.map(({ desdeSemanas, hastaSemanas, ...p }) => ({
        ...p,
        nombre: `${p.nombre}${datos.tipo === 'universidad' ? '-' : ' '}${anio}`,
        inicio: sumarDias(hoy, desdeSemanas * 7),
        fin: sumarDias(hoy, hastaSemanas * 7),
      }));
      const institucion = new Institucion({ ...datos, periodos });
      await this.instituciones.guardar(institucion);

      for (const c of datos.cursos) {
        const curso = new Curso({
          ...c,
          institucionId: institucion.id,
          estudiantes: c.estudiantes.map(({ perfil: _p, ...e }) => e),
        });
        await this.cursos.guardar(curso);

        const periodo = institucion.periodo(curso.periodoId);
        const azar = generadorAleatorio(hash(curso.id));
        for (const fecha of fechasDeClase(curso, hoy, this.semanas, periodo.inicio)) {
          const sesion = SesionAsistencia.iniciar(curso, fecha, hoy);
          c.estudiantes.forEach((e) => {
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
}
