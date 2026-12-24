import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ErrorReglaNegocio, ErrorValidacion } from '../../src/domain/errores.js';
import { demo, HOY } from '../dobles/index.js';

const REGENCIA = 'Prof. Marcelo Antelo';

describe('Seguimiento (regencia)', () => {
  it('separa alertas sin atender, casos abiertos y cerrados', async () => {
    const { cu } = await demo();
    const s = await cu.listarSeguimiento.ejecutar();
    assert.equal(s.sinAtender[0].estudiante.id, 'sec4a-20', 'las faltas seguidas van primero');
    assert.equal(s.sinAtender[0].alertas[0].texto, '4 faltas seguidas');
    assert.equal(s.sinAtender.length, 4);
    assert.deepEqual(s.enSeguimiento.map((c) => c.id), ['seg-1']);
    assert.deepEqual(s.cerrados.map((c) => c.cierre.resultado).sort(), ['retorno', 'traslado']);
  });

  it('abrir un caso lo saca de "sin atender"; uno solo por estudiante', async () => {
    const { cu } = await demo();
    const caso = await cu.abrirSeguimiento.ejecutar({ estudianteId: 'sec4a-20', motivo: '4 faltas seguidas sin aviso', actor: REGENCIA });
    assert.equal(caso.abiertoEn, HOY);
    const s = await cu.listarSeguimiento.ejecutar();
    assert.ok(!s.sinAtender.some((x) => x.estudiante.id === 'sec4a-20'));
    await assert.rejects(cu.abrirSeguimiento.ejecutar({ estudianteId: 'sec4a-20', motivo: 'Otra vez el mismo', actor: REGENCIA }), /ya tiene un seguimiento abierto/);
    await assert.rejects(cu.abrirSeguimiento.ejecutar({ estudianteId: 'sec6a-16', motivo: 'Estudiante retirado', actor: REGENCIA }), /retirado/);
  });

  it('el detalle del caso trae el contacto de la familia y los últimos días', async () => {
    const { cu } = await demo();
    const c = await cu.obtenerSeguimiento.ejecutar({ id: 'seg-1' });
    assert.equal(c.estudiante.id, 'pri3a-16');
    assert.match(c.estudiante.tutor.telefono, /^[67]\d{7}$/);
    assert.ok(c.acciones.length >= 2);
    assert.ok(c.ultimosDias.length > 0);
  });

  it('registra un contacto y cierra el caso', async () => {
    const { cu } = await demo();
    await cu.registrarAccion.ejecutar({ seguimientoId: 'seg-1', tipo: 'entrevista', fecha: HOY, detalle: 'La madre se comprometió a enviarlo', actor: REGENCIA });
    const cerrado = await cu.cerrarSeguimiento.ejecutar({ seguimientoId: 'seg-1', resultado: 'retorno', fecha: HOY, actor: REGENCIA });
    assert.ok(!cerrado.abierto);
    assert.equal(cerrado.retirado, false);
    await assert.rejects(cu.registrarAccion.ejecutar({ seguimientoId: 'seg-1', tipo: 'llamada', fecha: HOY, detalle: 'Ya está cerrado', actor: REGENCIA }), ErrorReglaNegocio);
  });

  it('cerrar por traslado o abandono retira al estudiante de las listas', async () => {
    const { cu } = await demo();
    const caso = await cu.abrirSeguimiento.ejecutar({ estudianteId: 'sec4a-20', motivo: 'Faltas seguidas sin aviso', actor: REGENCIA });
    await cu.registrarAccion.ejecutar({ seguimientoId: caso.id, tipo: 'visita', fecha: HOY, detalle: 'La familia se mudó a Cochabamba', actor: REGENCIA });
    const r = await cu.cerrarSeguimiento.ejecutar({ seguimientoId: caso.id, resultado: 'traslado', fecha: HOY, actor: REGENCIA });
    assert.ok(r.retirado);
    const lista = await cu.obtenerLista.ejecutar({ paraleloId: 'sec4a' });
    assert.ok(!lista.estudiantes.some((e) => e.id === 'sec4a-20'), 'desde hoy ya no figura');
  });
});

describe('Licencias', () => {
  it('lista vigentes, próximas y pasadas', async () => {
    const { cu } = await demo();
    const l = await cu.listarLicencias.ejecutar();
    assert.deepEqual(l.vigentes.map((x) => x.id), ['lic-1']);
    assert.deepEqual(l.proximas.map((x) => x.id), ['lic-2']);
    assert.deepEqual(l.pasadas.map((x) => x.id), ['lic-3']);
  });

  it('una licencia nueva corrige las listas ya tomadas en esas fechas', async () => {
    const { cu } = await demo();
    const antes = await cu.obtenerLista.ejecutar({ paraleloId: 'pri6a', fecha: '2026-12-04' });
    const id = antes.estudiantes.find((e) => e.estado === 'presente').id;
    const r = await cu.registrarLicencia.ejecutar({
      estudianteId: id, desde: '2026-12-03', hasta: '2026-12-04', motivo: 'Reposo médico', solicitante: 'La madre', actor: REGENCIA,
    });
    assert.equal(r.listasActualizadas, 2);
    const despues = await cu.obtenerLista.ejecutar({ paraleloId: 'pri6a', fecha: '2026-12-04' });
    assert.equal(despues.estudiantes.find((e) => e.id === id).estado, 'licencia');
  });

  it('no se superpone con otra ni cae en un trimestre cerrado', async () => {
    const { cu } = await demo();
    const base = { estudianteId: 'pri1a-20', motivo: 'Viaje familiar', solicitante: 'El padre', actor: REGENCIA };
    await assert.rejects(cu.registrarLicencia.ejecutar({ ...base, desde: '2026-12-10', hasta: '2026-12-11' }), /Ya tiene una licencia/);
    await assert.rejects(cu.registrarLicencia.ejecutar({ ...base, desde: '2026-04-06' }), /está cerrado/);
    await assert.rejects(cu.registrarLicencia.ejecutar({ ...base, desde: '2026-12-11', hasta: '2026-12-01' }), ErrorValidacion);
  });
});
