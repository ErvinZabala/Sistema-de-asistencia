import { UnidadEducativa } from '../../domain/entidades/UnidadEducativa.js';
import { Maestro } from '../../domain/entidades/Maestro.js';
import { Paralelo } from '../../domain/entidades/Paralelo.js';
import { Estudiante } from '../../domain/entidades/Estudiante.js';
import { ListaDiaria } from '../../domain/entidades/ListaDiaria.js';
import { Licencia } from '../../domain/entidades/Licencia.js';
import { Seguimiento } from '../../domain/entidades/Seguimiento.js';
import { diaDeSemana, sumarDias } from '../../domain/valores/Fecha.js';
import { edadEsperada } from '../../domain/valores/Nivel.js';
import {
  ADULTOS_F, ADULTOS_M, APELLIDOS, MAESTROS, NOMBRES_F, NOMBRES_M, NOTAS_ATRASO, NOTAS_LICENCIA, PARALELOS, UNIDAD, pascua,
} from './datosDemo.js';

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

/** Primer día de la semana indicada (1 = lunes … 5 = viernes) en o después de una fecha. */
const proximo = (fecha, dia) => sumarDias(fecha, (dia - diaDeSemana(fecha) + 7) % 7);

/** Feriados nacionales, el de Santa Cruz y el descanso pedagógico de invierno. */
export function calendario(anio) {
  const p = pascua(anio);
  const t1 = { numero: 1, inicio: proximo(`${anio}-02-02`, 1), fin: proximo(`${anio}-05-06`, 5) };
  const t2 = { numero: 2, inicio: sumarDias(t1.fin, 3), fin: proximo(`${anio}-08-26`, 5) };
  const t3 = { numero: 3, inicio: sumarDias(t2.fin, 3), fin: proximo(`${anio}-12-07`, 5) };
  const invierno = proximo(`${anio}-07-01`, 1);
  const andino = diaDeSemana(`${anio}-06-21`) > 5 ? proximo(`${anio}-06-21`, 1) : `${anio}-06-21`;
  const noLectivos = [
    { desde: sumarDias(p, -48), hasta: sumarDias(p, -47), motivo: 'Carnaval' },
    { desde: sumarDias(p, -2), motivo: 'Viernes Santo' },
    { desde: `${anio}-05-01`, motivo: 'Día del Trabajo' },
    { desde: sumarDias(p, 60), motivo: 'Corpus Christi' },
    { desde: andino, motivo: 'Año Nuevo Andino Amazónico' },
    { desde: invierno, hasta: sumarDias(invierno, 11), motivo: 'Descanso pedagógico de invierno' },
    { desde: `${anio}-08-06`, motivo: 'Día de la Independencia' },
    { desde: `${anio}-09-21`, motivo: 'Día del Estudiante' },
    { desde: `${anio}-09-24`, motivo: 'Aniversario de Santa Cruz' },
    { desde: `${anio}-11-02`, motivo: 'Día de Todos los Difuntos' },
  ].filter((n) => diaDeSemana(n.desde) <= 5 || n.hasta);
  return { trimestres: [t1, t2, t3], noLectivos };
}

const PERFILES = {
  regular: { presente: 0.945, atraso: 0.03, falta: 0.02, licencia: 0.005 },
  atrasos: { presente: 0.76, atraso: 0.2, falta: 0.03, licencia: 0.01 },
  irregular: { presente: 0.76, atraso: 0.06, falta: 0.16, licencia: 0.02 },
};

function elegirEstado(azar, perfil) {
  let acumulado = 0;
  for (const [estado, prob] of Object.entries(PERFILES[perfil])) {
    acumulado += prob;
    if (azar < acumulado) return estado;
  }
  return 'presente';
}

/** Hora local de Bolivia (UTC−4) expresada como instante ISO. */
const momento = (fecha, horaLocal) => {
  const [h, m] = horaLocal.split(':').map(Number);
  return `${fecha}T${String(h + 4).padStart(2, '0')}:${String(m).padStart(2, '0')}:00.000Z`;
};

/**
 * Carga la unidad educativa de demostración usando las entidades del dominio
 * (y por tanto sus reglas). Determinista: mismo "hoy" → mismos datos.
 *
 * Casos que deja preparados para mostrar el producto:
 * - 4.° A de secundaria: un estudiante con 4 faltas seguidas, sin atender.
 * - 3.° A de primaria: un caso en seguimiento con llamada y citación.
 * - 6.° A de secundaria: un caso cerrado por traslado (estudiante retirado).
 * - 1.° A de primaria: una licencia médica vigente.
 * - Listas de hoy: tomadas en inicial y parte de primaria; pendientes en 3.° A y la tarde.
 */
export class SembradorDemo {
  constructor({ deps, almacenamiento }) {
    this.d = deps;
    this.almacenamiento = almacenamiento;
  }

  async sembrarSiVacio() {
    if ((await this.d.unidades.listar()).length) return false;
    await this.sembrar();
    return true;
  }

  async reiniciar() {
    ['unidades', 'paralelos', 'maestros', 'estudiantes', 'listas', 'licencias', 'seguimientos']
      .forEach((c) => this.almacenamiento.eliminar(c));
    await this.sembrar();
  }

  async sembrar() {
    const d = this.d;
    const hoy = d.reloj.hoy();
    // Antes de mediados de marzo todavía no hay historial: se muestra la gestión anterior completa.
    const anio = Number(hoy.slice(0, 4)) - (hoy.slice(5) < '03-15' ? 1 : 0);
    const { trimestres, noLectivos } = calendario(anio);
    const u = new UnidadEducativa({ ...UNIDAD, gestion: anio, trimestres, noLectivos });
    const lectivosHasta = (f) => u.diasLectivos(u.inicio, f);
    const pasados = lectivosHasta(sumarDias(hoy, -1));
    const ultimos = (n) => pasados.slice(-n);

    // Trimestres terminados: cerrados por dirección el lunes siguiente.
    u.trimestres.filter((t) => t.fin < hoy).forEach((t) => {
      u.cerrarTrimestre(t.numero, { actor: u.director, momento: momento(sumarDias(t.fin, 3), '10:30'), hoy });
    });
    await d.unidades.guardar(u);
    await d.maestros.guardarVarios(MAESTROS.map((m) => new Maestro(m)));
    await d.paralelos.guardarVarios(PARALELOS.map(({ cantidad: _c, ...p }) => new Paralelo(p)));

    // Padrón: estudiantes por paralelo con su persona de contacto.
    const azar = generadorAleatorio(hash(`padron-${anio}`));
    const elegir = (lista) => lista[Math.floor(azar() * lista.length)];
    const usados = new Set();
    const estudiantes = [];
    const perfiles = new Map();
    for (const p of PARALELOS) {
      for (let i = 0; i < p.cantidad; i += 1) {
        const mujer = azar() < 0.5;
        let nombres; let paterno; let materno;
        do {
          nombres = elegir(mujer ? NOMBRES_F : NOMBRES_M);
          paterno = elegir(APELLIDOS);
          materno = elegir(APELLIDOS);
        } while (paterno === materno || usados.has(`${nombres} ${paterno} ${materno}`));
        usados.add(`${nombres} ${paterno} ${materno}`);
        const edad = edadEsperada(p.nivel, p.grado);
        const nacimiento = sumarDias(`${anio - edad}-01-01`, Math.floor(azar() * 365) + 30);
        const r = azar();
        const parentesco = r < 0.62 ? 'Madre' : r < 0.86 ? 'Padre' : r < 0.94 ? 'Abuela' : 'Tía';
        const tutor = {
          parentesco,
          nombre: parentesco === 'Padre' ? `${elegir(ADULTOS_M)} ${paterno} ${elegir(APELLIDOS)}` : `${elegir(ADULTOS_F)} ${parentesco === 'Madre' ? materno : elegir(APELLIDOS)} ${elegir(APELLIDOS)}`,
          telefono: `7${String(Math.floor(azar() * 9000000) + 1000000)}`,
        };
        const e = new Estudiante({
          id: `${p.id}-${String(i + 1).padStart(2, '0')}`,
          rude: `${UNIDAD.codigoSie}${anio - edad + 6}${String(1000 + estudiantes.length * 7 + i).slice(-4)}`,
          apellidos: `${paterno} ${materno}`, nombres, fechaNacimiento: nacimiento, paraleloId: p.id, ingreso: u.inicio, tutor,
        });
        const x = azar();
        perfiles.set(e.id, x < 0.035 ? 'irregular' : x < 0.08 ? 'atrasos' : 'regular');
        estudiantes.push(e);
      }
    }

    // Casos guionados (siempre los mismos estudiantes, por orden alfabético en su paralelo).
    const delParalelo = (id) => estudiantes.filter((e) => e.paraleloId === id).sort((a, b) => a.nombreCompleto.localeCompare(b.nombreCompleto, 'es'));
    const ausente = delParalelo('sec4a')[6];
    const enSeguimiento = delParalelo('pri3a')[9];
    const trasladado = delParalelo('sec6a')[4];
    const conLicencia = delParalelo('pri1a')[3];
    const retornado = delParalelo('pri6a')[12];
    const nuevo = delParalelo('sec1a').at(-1);
    [ausente, enSeguimiento, trasladado, retornado].forEach((e) => perfiles.set(e.id, 'regular'));
    nuevo.ingreso = pasados.at(-40) ?? u.inicio;

    const forzado = new Map(); // `${estudianteId}:${fecha}` → estado
    const forzar = (e, fechas, estado) => fechas.forEach((f) => forzado.set(`${e.id}:${f}`, estado));
    forzar(ausente, ultimos(4), 'falta');
    forzar(enSeguimiento, ultimos(18).filter((_, i) => [0, 3, 4, 8, 11, 12, 15].includes(i)), 'falta');
    // Los casos cerrados ocurren en fechas fijas (26 de octubre, septiembre) si ya pasaron;
    // si no, unas semanas atrás, para que la demo funcione cualquier día del año.
    const desdeIndice = (fecha, largo, atras) => {
      const i = pasados.findIndex((f) => f >= fecha);
      return i >= 0 && i + largo <= pasados.length ? i : Math.max(0, pasados.length - atras);
    };
    const iRetiro = Math.max(12, desdeIndice(`${anio}-10-26`, 1, 25));
    const retiro = pasados[iRetiro];
    const ausenciaTraslado = pasados.slice(iRetiro - 12, iRetiro);
    forzar(trasladado, ausenciaTraslado, 'falta');
    const iSeptiembre = desdeIndice(`${anio}-09-01`, 14, 45);
    const septiembre = pasados.slice(iSeptiembre, iSeptiembre + 14);
    forzar(retornado, septiembre.slice(2, 7), 'falta');

    // Las licencias se anclan a hoy, o al fin de la gestión si ya terminó (demo vista en enero).
    const ancla = hoy < u.fin ? hoy : u.fin;
    const licencia = new Licencia({
      id: 'lic-1', estudianteId: conLicencia.id, desde: ultimos(2)[0] ?? hoy, hasta: sumarDias(ancla, 3),
      motivo: 'Varicela, con certificado médico', solicitante: `${conLicencia.tutor.parentesco}: ${conLicencia.tutor.nombre}`,
      registradaPor: u.regente, registradaEn: momento(ultimos(2)[0] ?? hoy, '07:50'),
    });
    const sec6 = delParalelo('sec6a');
    const juegos = proximo(sumarDias(ancla, 1), 3); // el miércoles siguiente, por tres días
    const licencias = [
      licencia,
      new Licencia({
        id: 'lic-2', estudianteId: sec6[10].id, desde: juegos, hasta: sumarDias(juegos, 2),
        motivo: 'Juegos Plurinacionales (atletismo)', solicitante: `${sec6[10].tutor.parentesco}: ${sec6[10].tutor.nombre}`,
        registradaPor: u.regente, registradaEn: momento(sumarDias(ancla, -1), '15:10'),
      }),
      new Licencia({
        id: 'lic-3', estudianteId: delParalelo('pri6a')[2].id, desde: ultimos(9)[0], hasta: ultimos(8)[0],
        motivo: 'Viaje familiar a Vallegrande', solicitante: `${delParalelo('pri6a')[2].tutor.parentesco}: ${delParalelo('pri6a')[2].tutor.nombre}`,
        registradaPor: u.regente, registradaEn: momento(sumarDias(ultimos(9)[0], -3), '11:00'),
      }),
    ];
    trasladado.retirar({ fecha: retiro, motivo: 'Se trasladó a otra unidad educativa' });
    await d.estudiantes.guardarVarios(estudiantes);
    await d.licencias.guardarVarios(licencias);

    // Listas de toda la gestión hasta ayer; hoy solo en inicial, 1.° y 6.° de primaria.
    const listas = [];
    const tomadasHoy = new Set(['ini2a', 'pri1a', 'pri6a']);
    for (const p of PARALELOS) {
      const maestro = MAESTROS.find((m) => m.id === p.maestroId);
      const actor = `${maestro.nombres} ${maestro.apellidos}`;
      const azarLista = generadorAleatorio(hash(`${p.id}-${anio}`));
      const dias = u.esDiaLectivo(hoy) && tomadasHoy.has(p.id) ? [...pasados, hoy] : pasados;
      for (const fecha of dias) {
        const vigentes = estudiantes.filter((e) => e.paraleloId === p.id && e.vigenteEn(fecha));
        const conLic = new Map(licencias.filter((l) => l.cubre(fecha)).map((l) => [l.estudianteId, `${l.motivo} (licencia)`]));
        const lista = ListaDiaria.iniciar({ paraleloId: p.id, fecha }, vigentes.map((e) => e.id), conLic);
        for (const e of vigentes) {
          if (conLic.has(e.id)) continue;
          const estado = forzado.get(`${e.id}:${fecha}`) ?? elegirEstado(azarLista(), perfiles.get(e.id));
          const nota = estado === 'licencia' ? elegir(NOTAS_LICENCIA) : estado === 'atraso' ? elegir(NOTAS_ATRASO) : '';
          lista.marcar(e.id, estado, nota);
        }
        const hora = p.turno === 'manana' ? `08:${String(5 + Math.floor(azarLista() * 20)).padStart(2, '0')}` : `13:${String(40 + Math.floor(azarLista() * 15)).padStart(2, '0')}`;
        lista.registrar({ actor, momento: momento(fecha, hora) });
        listas.push(lista);
      }
    }
    await d.listas.guardarVarios(listas);

    // Seguimiento: uno abierto, dos cerrados.
    const fechaDe = (n) => ultimos(n)[0];
    const caso = new Seguimiento({
      id: 'seg-1', estudianteId: enSeguimiento.id, abiertoEn: fechaDe(6), abiertoPor: u.regente,
      motivo: 'Faltas frecuentes en las últimas semanas sin aviso de la familia.',
    });
    caso.registrarAccion({ tipo: 'llamada', fecha: fechaDe(6), detalle: 'La madre no contestó. Se dejó mensaje de voz pidiendo que llame a regencia.', actor: u.regente }, hoy);
    caso.registrarAccion({ tipo: 'citacion', fecha: fechaDe(3), detalle: 'Se envió citación escrita con el estudiante para el viernes a las 11:00.', actor: u.regente }, hoy);
    const traslado = new Seguimiento({
      id: 'seg-2', estudianteId: trasladado.id, abiertoEn: ausenciaTraslado[3], abiertoPor: u.regente,
      motivo: 'Cuatro faltas seguidas sin aviso.',
    });
    traslado.registrarAccion({ tipo: 'llamada', fecha: ausenciaTraslado[3], detalle: 'El padre informa que la familia se mudó a Montero.', actor: u.regente }, hoy);
    traslado.registrarAccion({ tipo: 'entrevista', fecha: ausenciaTraslado[9], detalle: 'El padre pidió el certificado de traslado; se derivó a secretaría.', actor: u.director }, hoy);
    traslado.cerrar({ resultado: 'traslado', fecha: retiro, nota: 'Certificado de traslado entregado.', actor: u.regente }, hoy);
    const retorno = new Seguimiento({
      id: 'seg-3', estudianteId: retornado.id, abiertoEn: septiembre[5], abiertoPor: u.regente,
      motivo: 'Cuatro faltas seguidas en septiembre.',
    });
    retorno.registrarAccion({ tipo: 'visita', fecha: septiembre[5], detalle: 'Visita al domicilio: estaba cuidando a su hermano menor enfermo.', actor: u.regente }, hoy);
    retorno.cerrar({ resultado: 'retorno', fecha: septiembre[9], nota: 'Volvió a clases y la abuela se hará cargo del hermano.', actor: u.regente }, hoy);
    await d.seguimientos.guardarVarios([caso, traslado, retorno]);
  }
}
