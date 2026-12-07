import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { ListarClasesDeHoy, ListarCursos, ObtenerHojaAsistencia, GuardarAsistencia } from '../../src/application/casos-de-uso/docencia.js';
import { ObtenerPlanilla, EnviarPlanilla, ResolverPlanilla, ListarPlanillas, construirPlanilla } from '../../src/application/casos-de-uso/planillas.js';
import { ErrorReglaNegocio, ErrorValidacion } from '../../src/domain/errores.js';
import { crearEntorno, registrarClase, CLASES_POO_NOV, esViernes } from '../dobles/index.js';

const DOCENTE = 'Lic. Juan Vargas';
const COORDINACION = 'Lic. Ana Pérez';

/** Noviembre completo hasta hoy: e2 falta 2 veces (77,8 %), e3 llega tarde una vez y tiene una licencia. */
async function registrarNoviembre(d, fechas = CLASES_POO_NOV) {
  for (const f of fechas) {
    await registrarClase(d, 'poo', f, '08:00', {
      e1: 'presente',
      e2: ['2026-11-04', '2026-11-11'].includes(f) ? 'ausente' : 'presente',
      e3: f === '2026-11-02' ? 'tardanza' : f === '2026-11-06' ? 'licencia' : 'presente',
    }, esViernes(f) ? 'practica' : 'teoria');
  }
}

describe('Docencia: clases de hoy, cursos y hoja de asistencia', () => {
  let d;
  beforeEach(async () => { d = await crearEntorno(); });

  it('lista las clases de hoy del docente según el horario', async () => {
    const r = await new ListarClasesDeHoy(d).ejecutar({ docenteId: 'doc1' });
    assert.equal(r.hoy, '2026-11-20');
    assert.deepEqual(r.clases.map((c) => [c.curso.sigla, c.inicio, c.tipo, c.inscritos, c.registrada]), [['INF-210', '08:00', 'practica', 3, false]]);
    assert.equal((await new ListarClasesDeHoy(d).ejecutar({ docenteId: 'doc2' })).clases.length, 0); // BD es los martes
  });

  it('lista los cursos de un docente con clases pendientes y planilla del mes', async () => {
    await registrarNoviembre(d);
    const r = await new ListarCursos(d).ejecutar({ docenteId: 'doc1' });
    assert.equal(r.mesActual, '2026-11');
    assert.equal(r.cursos.length, 1);
    const [poo] = r.cursos;
    assert.equal(poo.inscritos, 3);
    assert.equal(poo.clasesRegistradas, 9);
    assert.ok(poo.clasesSinRegistrar > 0); // agosto a octubre sin registrar
    assert.equal(poo.requierenExcepcion, 1);
    assert.deepEqual(poo.planillaMes, { mes: '2026-11', estado: 'borrador' });
  });

  it('sin fecha abre la última clase programada, con todos presentes por defecto', async () => {
    const h = await new ObtenerHojaAsistencia(d).ejecutar({ cursoId: 'poo' });
    assert.equal(h.fecha, '2026-11-20');
    assert.equal(h.tipo, 'practica');
    assert.equal(h.estado, 'nueva');
    assert.equal(h.editable, true);
    assert.deepEqual(h.estudiantes.map((e) => [e.nombre, e.estado]), [
      ['Canaviri Roca, Luis', 'presente'], ['Chávez Lino, José', 'presente'], ['Rivera Paz, Ana', 'presente'],
    ]);
  });

  it('rechaza fechas sin clase en el horario, futuras o fuera del periodo', async () => {
    const hoja = new ObtenerHojaAsistencia(d);
    await assert.rejects(hoja.ejecutar({ cursoId: 'poo', fecha: '2026-11-17' }), /no hay clase/);
    await assert.rejects(hoja.ejecutar({ cursoId: 'poo', fecha: '2026-11-23' }), /futura/);
    await assert.rejects(hoja.ejecutar({ cursoId: 'poo', fecha: '2026-07-27' }), /fuera del periodo/);
  });

  it('guarda la asistencia y la hoja la muestra como registrada', async () => {
    const r = await new GuardarAsistencia(d).ejecutar({
      cursoId: 'poo', fecha: '2026-11-18', inicio: '08:00',
      registros: [{ estudianteId: 'e2', estado: 'ausente' }, { estudianteId: 'e3', estado: 'licencia', justificacion: 'Viaje de la selección' }],
    });
    assert.deepEqual(r.conteo, { presente: 1, tardanza: 0, ausente: 1, licencia: 1 });
    const h = await new ObtenerHojaAsistencia(d).ejecutar({ cursoId: 'poo', fecha: '2026-11-18' });
    assert.equal(h.estado, 'registrada');
    assert.equal(h.estudiantes.find((e) => e.id === 'e3').justificacion, 'Viaje de la selección');
  });

  it('valida licencias sin motivo y estudiantes no inscritos', async () => {
    const guardar = new GuardarAsistencia(d);
    await assert.rejects(
      guardar.ejecutar({ cursoId: 'poo', fecha: '2026-11-18', inicio: '08:00', registros: [{ estudianteId: 'e1', estado: 'licencia' }] }),
      (e) => e instanceof ErrorValidacion && e.detalles.estudiantes[0] === 'e1',
    );
    await assert.rejects(
      guardar.ejecutar({ cursoId: 'poo', fecha: '2026-11-18', inicio: '08:00', registros: [{ estudianteId: 'e4', estado: 'presente' }] }),
      /no están inscritos/,
    );
    await assert.rejects(guardar.ejecutar({ cursoId: 'poo', fecha: '2026-11-18', registros: [] }), ErrorValidacion);
  });
});

describe('Planilla mensual oficial', () => {
  let d;
  beforeEach(async () => { d = await crearEntorno(); });

  it('arma columnas por clase del horario, marcas P/T/A/L y situación', async () => {
    await registrarNoviembre(d);
    const p = await construirPlanilla(d, 'poo', '2026-11');
    assert.equal(p.columnas.length, 13); // L, MI y V de noviembre
    assert.equal(p.columnas.filter((c) => c.futura).length, 4);
    assert.deepEqual(p.resumen, {
      clasesProgramadas: 9, clasesRegistradas: 9, clasesSinRegistrar: 0, inscritos: 3, porcentajeGrupo: 92.3, inhabilitados: 0, requierenExcepcion: 1,
    });
    const luis = p.filas.find((f) => f.estudiante.id === 'e2');
    assert.equal(luis.marcas.slice(0, 4).join(''), 'PAPP');
    assert.equal(luis.porcentajeMes, 77.8);
    assert.equal(luis.situacion, 'requiere-excepcion');
    assert.equal(p.filas.find((f) => f.estudiante.id === 'e3').marcas.slice(0, 3).join(''), 'TPL');
    assert.match(p.codigoVerificacion, /^PA-2611-INF210SA-[A-Z2-9]{6}$/);
  });

  it('el código de verificación cambia si cambia una marca', async () => {
    await registrarNoviembre(d);
    const antes = (await construirPlanilla(d, 'poo', '2026-11')).codigoVerificacion;
    await new GuardarAsistencia(d).ejecutar({ cursoId: 'poo', fecha: '2026-11-20', inicio: '08:00', registros: [{ estudianteId: 'e1', estado: 'tardanza' }] });
    assert.notEqual((await construirPlanilla(d, 'poo', '2026-11')).codigoVerificacion, antes);
  });

  it('sin mes usa el actual, o el anterior si el actual aún no tiene clases registradas', async () => {
    await registrarClase(d, 'poo', '2026-10-30', '08:00', { e1: 'presente', e2: 'presente', e3: 'presente' }, 'practica');
    assert.equal((await new ObtenerPlanilla(d).ejecutar({ cursoId: 'poo' })).mes, '2026-10');
    await registrarClase(d, 'poo', '2026-11-02', '08:00', { e1: 'presente', e2: 'presente', e3: 'presente' });
    assert.equal((await new ObtenerPlanilla(d).ejecutar({ cursoId: 'poo' })).mes, '2026-11');
    await assert.rejects(new ObtenerPlanilla(d).ejecutar({ cursoId: 'poo', mes: '2027-01' }), /fuera del periodo/);
  });

  it('no se envía con clases sin registrar', async () => {
    await registrarNoviembre(d, CLASES_POO_NOV.slice(0, -1));
    await assert.rejects(new EnviarPlanilla(d).ejecutar({ cursoId: 'poo', mes: '2026-11', actor: DOCENTE }), /Faltan 1 clase/);
  });

  it('circuito completo: enviar bloquea, observar desbloquea, validar y reabrir', async () => {
    await registrarNoviembre(d);
    const guardar = () => new GuardarAsistencia(d).ejecutar({
      cursoId: 'poo', fecha: '2026-11-13', inicio: '08:00', registros: [{ estudianteId: 'e1', estado: 'tardanza' }],
    });
    const resolver = (accion, motivo) => new ResolverPlanilla(d).ejecutar({ cursoId: 'poo', mes: '2026-11', accion, actor: COORDINACION, motivo });

    assert.equal((await new EnviarPlanilla(d).ejecutar({ cursoId: 'poo', mes: '2026-11', actor: DOCENTE })).estado, 'enviada');
    await assert.rejects(guardar(), (e) => e instanceof ErrorReglaNegocio && /enviada/.test(e.message));
    assert.equal((await new ObtenerHojaAsistencia(d).ejecutar({ cursoId: 'poo', fecha: '2026-11-13' })).editable, false);

    assert.equal((await resolver('observar', 'Revisar la tardanza del 13 de noviembre')).estado, 'observada');
    await guardar();
    await new EnviarPlanilla(d).ejecutar({ cursoId: 'poo', mes: '2026-11', actor: DOCENTE });
    assert.equal((await resolver('validar')).estado, 'validada');
    await assert.rejects(guardar(), /validada/);
    assert.equal((await resolver('reabrir', 'Licencia médica presentada tarde')).estado, 'observada');
    await assert.rejects(resolver('aprobar'), /Acción desconocida/);

    const p = await construirPlanilla(d, 'poo', '2026-11');
    assert.deepEqual(p.planilla.eventos.map((e) => e.tipo), ['enviada', 'observada', 'enviada', 'validada', 'reabierta']);
    assert.equal(p.planilla.eventos[0].actor, DOCENTE);
  });

  it('la bandeja de coordinación prioriza las planillas enviadas', async () => {
    await registrarNoviembre(d);
    await new EnviarPlanilla(d).ejecutar({ cursoId: 'poo', mes: '2026-11', actor: DOCENTE });
    const r = await new ListarPlanillas(d).ejecutar();
    assert.equal(r.mes, '2026-11');
    assert.equal(r.conteo.enviada, 1);
    assert.equal(r.conteo.borrador, 1);
    assert.deepEqual(r.filas.map((f) => [f.curso.sigla, f.estado]), [['INF-210', 'enviada'], ['INF-310', 'borrador']]);
    assert.equal(r.filas[0].enviadaEn, '2026-11-20T15:30:00.000Z');
    assert.equal((await new ListarPlanillas(d).ejecutar({ estado: 'borrador' })).filas.length, 1);
  });
});
