import { Institucion } from '../../domain/entidades/Institucion.js';
import { Docente } from '../../domain/entidades/Docente.js';
import { Estudiante } from '../../domain/entidades/Estudiante.js';
import { Curso } from '../../domain/entidades/Curso.js';
import { Inscripcion } from '../../domain/entidades/Inscripcion.js';
import { SesionAsistencia } from '../../domain/entidades/SesionAsistencia.js';
import { Planilla } from '../../domain/entidades/Planilla.js';
import { SolicitudExcepcion } from '../../domain/entidades/SolicitudExcepcion.js';
import { EstadoAsistencia } from '../../domain/valores/EstadoAsistencia.js';
import { clasesProgramadas } from '../../domain/servicios/CalendarioClases.js';
import { estadisticasDeEstudiante } from '../../domain/servicios/EstadisticasAsistencia.js';
import { limitesDelMes, mesDe, mesesEntre, sumarDias } from '../../domain/valores/Fecha.js';
import { APELLIDOS, COHORTES, CURSOS, DOCENTES, MOTIVOS_LICENCIA, NOMBRES, UNIVERSIDAD } from './datosDemo.js';

/** PRNG determinista (mulberry32): la misma demo en cada reinicio. */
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

/** Lunes de la semana de una fecha. */
const lunesDe = (fecha) => {
  const dia = new Date(`${fecha}T00:00:00Z`).getUTCDay();
  return sumarDias(fecha, dia === 0 ? -6 : 1 - dia);
};

const PERFILES = {
  ejemplar: { presente: 0.95, tardanza: 0.05, ausente: 0, licencia: 0 },
  normal: { presente: 0.84, tardanza: 0.08, ausente: 0.05, licencia: 0.03 },
  limite: { presente: 0.66, tardanza: 0.1, ausente: 0.19, licencia: 0.05 },
  riesgo: { presente: 0.52, tardanza: 0.1, ausente: 0.34, licencia: 0.04 },
};

function elegirEstado(azar, perfil) {
  let acumulado = 0;
  for (const estado of Object.values(EstadoAsistencia)) {
    acumulado += PERFILES[perfil][estado];
    if (azar < acumulado) return estado;
  }
  return EstadoAsistencia.PRESENTE;
}

const momento = (fecha, hora) => `${fecha}T${hora}:00.000Z`;

/**
 * Carga la universidad de demostración usando las entidades del dominio
 * (y por tanto sus reglas). Determinista: mismo "hoy" → mismos datos.
 */
export class SembradorDemo {
  constructor({ deps, almacenamiento }) {
    this.d = deps;
    this.almacenamiento = almacenamiento;
  }

  async sembrarSiVacio() {
    if ((await this.d.instituciones.listar()).length) return false;
    await this.sembrar();
    return true;
  }

  async reiniciar() {
    ['instituciones', 'estudiantes', 'docentes', 'cursos', 'inscripciones', 'sesiones', 'planillas', 'excepciones']
      .forEach((c) => this.almacenamiento.eliminar(c));
    await this.sembrar();
  }

  async sembrar() {
    const d = this.d;
    const hoy = d.reloj.hoy();
    const anio = hoy.slice(0, 4);
    const inicio = lunesDe(sumarDias(hoy, -16 * 7));
    const periodo = { id: 'sem2', nombre: `Semestre 2-${anio}`, inicio, fin: sumarDias(hoy, 3 * 7) };
    const anterior = { id: 'sem1', nombre: `Semestre 1-${anio}`, inicio: sumarDias(inicio, -26 * 7), fin: sumarDias(inicio, -8 * 7) };
    const uni = new Institucion({ ...UNIVERSIDAD, periodos: [anterior, periodo] });
    await d.instituciones.guardar(uni);
    for (const doc of DOCENTES) await d.docentes.guardar(new Docente(doc));

    // Padrón: estudiantes por cohorte con perfiles de asistencia variados.
    const azarPadron = generadorAleatorio(hash('padron'));
    const usados = new Set();
    const perfiles = new Map();
    const porCohorte = new Map();
    for (const cohorte of COHORTES) {
      const lista = [];
      for (let i = 0; i < cohorte.cantidad; i += 1) {
        let nombres; let apellidos;
        do {
          nombres = NOMBRES[Math.floor(azarPadron() * NOMBRES.length)];
          apellidos = `${APELLIDOS[Math.floor(azarPadron() * APELLIDOS.length)]} ${APELLIDOS[Math.floor(azarPadron() * APELLIDOS.length)]}`;
        } while (usados.has(`${nombres} ${apellidos}`) || apellidos.split(' ')[0] === apellidos.split(' ')[1]);
        usados.add(`${nombres} ${apellidos}`);
        const codigo = `UH-${cohorte.ingreso}${String(100 + lista.length * 7 + Math.floor(azarPadron() * 6)).padStart(3, '0')}`;
        const e = new Estudiante({
          id: `${cohorte.id}-${String(i + 1).padStart(2, '0')}`, codigo, apellidos, nombres, carreraId: cohorte.carreraId,
          correo: `${nombres.split(' ')[0]}.${apellidos.split(' ')[0]}@est.horizonte.example`.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(),
        });
        await d.estudiantes.guardar(e);
        const r = azarPadron();
        perfiles.set(e.id, r < 0.08 ? 'riesgo' : r < 0.17 ? 'limite' : r < 0.4 ? 'ejemplar' : 'normal');
        lista.push(e);
      }
      porCohorte.set(cohorte.id, lista);
    }

    // Cursos, inscripciones e historial de asistencia del periodo.
    const ayer = sumarDias(hoy, -1);
    const mesActual = mesDe(hoy);
    const meses = mesesEntre(periodo.inicio, periodo.fin).filter((m) => m < mesActual);
    for (const datos of CURSOS) {
      const curso = new Curso({ ...datos, institucionId: uni.id, periodoId: periodo.id });
      await d.cursos.guardar(curso);
      const inscritos = datos.cohortes.flatMap((c) => porCohorte.get(c)).slice(0, datos.limite ?? Infinity);
      for (const e of inscritos) {
        await d.inscripciones.guardar(new Inscripcion({ id: `${curso.id}:${e.id}`, estudianteId: e.id, cursoId: curso.id, fecha: periodo.inicio }));
      }

      const azar = generadorAleatorio(hash(curso.id));
      const clases = clasesProgramadas(curso, periodo.inicio, ayer);
      // Dos cursos dejan su última clase sin registrar (se ve en "clases sin registrar").
      const sinRegistrar = ['inf225-sb', 'com220-sa'].includes(curso.id) ? 1 : 0;
      for (const c of clases.slice(0, clases.length - sinRegistrar)) {
        const sesion = SesionAsistencia.iniciar({ cursoId: curso.id, fecha: c.fecha, inicio: c.inicio, tipo: c.tipo }, inscritos.map((e) => e.id));
        for (const e of inscritos) {
          const estado = elegirEstado(azar(), perfiles.get(e.id));
          sesion.marcar(e.id, estado, estado === 'licencia' ? MOTIVOS_LICENCIA[Math.floor(azar() * MOTIVOS_LICENCIA.length)] : '');
        }
        sesion.registrar(momento(c.fecha, c.fin));
        await d.sesiones.guardar(sesion);
      }

      // Planillas: meses anteriores validados; el último mes con estados variados.
      const docente = DOCENTES.find((x) => x.id === curso.docenteId);
      const actorDocente = `${docente.titulo} ${docente.nombres} ${docente.apellidos}`;
      for (const mes of meses) {
        const p = new Planilla({ cursoId: curso.id, mes });
        const ultimo = mes === meses.at(-1);
        const finMes = limitesDelMes(mes).hasta;
        const estadoFinal = ultimo ? { 'inf210-sa': 'enviada', 'inf310-sa': 'enviada', 'inf320-sa': 'observada', 'inf225-sb': 'borrador', 'com220-sa': 'borrador' }[curso.id] ?? 'validada' : 'validada';
        if (estadoFinal === 'borrador') continue;
        p.enviar({ actor: actorDocente, momento: momento(finMes, '18:40') });
        if (estadoFinal === 'validada') p.validar({ actor: uni.coordinacion, momento: momento(sumarDias(finMes, 2), '10:15') });
        if (estadoFinal === 'observada') {
          p.observar({ actor: uni.coordinacion, momento: momento(sumarDias(finMes, 1), '09:05'), motivo: 'Revisar la clase del día 14: figura todo el grupo ausente.' });
        }
        await d.planillas.guardar(p);
      }

      // Solicitudes de excepción para quienes están entre 70 % y 80 %.
      const sesiones = await d.sesiones.listar({ cursoId: curso.id });
      let creadas = 0;
      for (const e of inscritos) {
        const stats = estadisticasDeEstudiante(e.id, sesiones, uni.politica);
        if (creadas >= 2 || !uni.politica.admiteExcepcion(stats.porcentaje)) continue;
        const s = new SolicitudExcepcion({
          id: `exc-${curso.id}-${e.id}`, estudianteId: e.id, cursoId: curso.id,
          motivo: creadas === 0 ? 'Tratamiento médico durante tres semanas de octubre.' : 'Trabajo con turnos rotativos certificado por el empleador.',
          respaldo: creadas === 0 ? 'Certificado médico n.º 4512' : 'Carta de la empresa con sello',
          creadaEn: momento(sumarDias(hoy, -3 + creadas), '11:20'),
        });
        if (creadas === 1 && curso.id === 'inf110-sa') s.aprobar({ actor: uni.coordinacion, momento: momento(sumarDias(hoy, -1), '16:00'), observacion: 'Justificativo válido.' });
        await d.excepciones.guardar(s);
        creadas += 1;
      }
    }
  }
}
