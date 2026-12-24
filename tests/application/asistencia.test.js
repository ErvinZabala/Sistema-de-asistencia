import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ErrorNoEncontrado, ErrorReglaNegocio, ErrorValidacion } from '../../src/domain/errores.js';
import { demo, HOY } from '../dobles/index.js';

const registrosDe = (lista) => lista.estudiantes.map((e) => ({ estudianteId: e.id, estado: e.estado, nota: e.nota }));

describe('Panel del día (regencia)', () => {
  it('muestra qué paralelos ya pasaron lista y quiénes no vinieron', async () => {
    const { cu } = await demo();
    const p = await cu.panelDelDia.ejecutar();
    assert.equal(p.hoy, HOY);
    assert.ok(p.lectivo);
    assert.equal(p.trimestre.numero, 3);
    assert.deepEqual(p.paralelos.filter((x) => x.lista.registrada).map((x) => x.id), ['ini2a', 'pri1a', 'pri6a']);
    assert.equal(p.totales.listasTomadas, 3);
    assert.equal(p.totales.paralelos, 7);
    assert.ok(p.ausentes.every((a) => ['falta', 'licencia'].includes(a.estado)));
    assert.ok(p.ausentes.some((a) => a.estudiante.id === 'pri1a-20' && a.estado === 'licencia'), 'la licencia vigente figura');
  });

  it('un domingo no es día de clases', async () => {
    const { cu } = await demo('2026-12-06');
    const p = await cu.panelDelDia.ejecutar();
    assert.ok(!p.lectivo);
  });
});

describe('Pasar lista', () => {
  it('abre la lista pendiente con todos presentes y marca las alertas', async () => {
    const { cu } = await demo();
    const l = await cu.obtenerLista.ejecutar({ paraleloId: 'pri3a' });
    assert.equal(l.fecha, HOY);
    assert.equal(l.estado, 'nueva');
    assert.ok(l.editable);
    assert.equal(l.estudiantes.length, 24);
    assert.ok(l.estudiantes.every((e) => e.estado === 'presente'));
    assert.ok(l.estudiantes.find((e) => e.id === 'pri3a-16').alertas.length > 0, 'el caso en seguimiento trae su alerta');
  });

  it('la licencia vigente ya aparece marcada al abrir la lista', async () => {
    const { cu } = await demo();
    const l = await cu.obtenerLista.ejecutar({ paraleloId: 'pri1a', fecha: '2026-12-04' });
    assert.equal(l.estudiantes.find((e) => e.id === 'pri1a-20').estado, 'licencia');
  });

  it('guarda la lista y el panel la cuenta como tomada', async () => {
    const { cu } = await demo();
    const l = await cu.obtenerLista.ejecutar({ paraleloId: 'pri3a' });
    const registros = registrosDe(l);
    registros[0] = { ...registros[0], estado: 'falta', nota: 'Avisó la madre' };
    registros[1] = { ...registros[1], estado: 'atraso', nota: '08:20' };
    const r = await cu.guardarLista.ejecutar({ paraleloId: 'pri3a', fecha: HOY, registros, actor: 'Prof. Wilma Justiniano' });
    assert.deepEqual(r.conteo, { presente: 22, atraso: 1, falta: 1, licencia: 0 });
    const panel = await cu.panelDelDia.ejecutar();
    assert.ok(panel.paralelos.find((x) => x.id === 'pri3a').lista.registrada);
    const otra = await cu.obtenerLista.ejecutar({ paraleloId: 'pri3a' });
    assert.equal(otra.estudiantes.find((e) => e.id === registros[0].estudianteId).nota, 'Avisó la madre');
  });

  it('rechaza días futuros, fines de semana, trimestres cerrados y estudiantes ajenos', async () => {
    const { cu } = await demo();
    const l = await cu.obtenerLista.ejecutar({ paraleloId: 'pri3a' });
    const registros = registrosDe(l);
    const guardar = (cambios) => cu.guardarLista.ejecutar({ paraleloId: 'pri3a', fecha: HOY, registros, actor: 'X', ...cambios });
    await assert.rejects(guardar({ fecha: '2026-12-08' }), /futuro/);
    await assert.rejects(guardar({ fecha: '2026-12-05' }), /fin de semana/);
    await assert.rejects(guardar({ fecha: '2026-03-02' }), ErrorReglaNegocio);
    await assert.rejects(guardar({ registros: [{ estudianteId: 'sec4a-01', estado: 'presente' }] }), /no pertenecen/);
    await assert.rejects(guardar({ registros: [] }), ErrorValidacion);
    await assert.rejects(guardar({ paraleloId: 'no-existe' }), ErrorNoEncontrado);
  });

  it('exige el motivo de cada licencia', async () => {
    const { cu } = await demo();
    const l = await cu.obtenerLista.ejecutar({ paraleloId: 'sec1a' });
    const registros = registrosDe(l);
    registros[2] = { ...registros[2], estado: 'licencia', nota: '' };
    await assert.rejects(cu.guardarLista.ejecutar({ paraleloId: 'sec1a', fecha: HOY, registros, actor: 'X' }), /Falta el motivo/);
  });
});

describe('Registro mensual', () => {
  it('arma el cuadro del mes con los días de clases y el resumen', async () => {
    const { cu } = await demo();
    const r = await cu.registroMensual.ejecutar({ paraleloId: 'pri1a' });
    assert.equal(r.mes, '2026-12');
    assert.equal(r.resumen.diasDeClases, 5);
    assert.equal(r.resumen.inscritos, 22);
    assert.equal(r.resumen.listasPendientes, 0);
    assert.deepEqual([r.meses[0], r.meses.at(-1)], ['2026-02', '2026-12']);
  });

  it('cuenta las listas que quedaron sin tomar', async () => {
    const { cu } = await demo();
    const r = await cu.registroMensual.ejecutar({ paraleloId: 'sec4a' });
    assert.ok(r.resumen.listasPendientes >= 1, 'la de hoy está pendiente');
  });
});
