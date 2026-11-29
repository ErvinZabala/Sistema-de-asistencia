import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { ObtenerSesionAsistencia } from '../../src/application/casos-de-uso/ObtenerSesionAsistencia.js';
import { GuardarAsistencia } from '../../src/application/casos-de-uso/GuardarAsistencia.js';
import { ReabrirSesion } from '../../src/application/casos-de-uso/ReabrirSesion.js';
import { resumirRegistros } from '../../src/application/consultas/resumenPreliminar.js';
import { ErrorNoEncontrado, ErrorReglaNegocio, ErrorValidacion } from '../../src/domain/errores.js';
import { crearEntorno, sesionCerrada } from '../dobles/index.js';

const registros = (estados) => estados.map(([estudianteId, estado, justificacion = '']) => ({ estudianteId, estado, justificacion }));

describe('Caso de uso: ObtenerSesionAsistencia', () => {
  let entorno;
  let obtener;
  beforeEach(() => {
    entorno = crearEntorno();
    obtener = new ObtenerSesionAsistencia(entorno);
  });

  it('sin fecha usa la de hoy y devuelve un borrador "nueva" sin persistirlo', async () => {
    const vista = await obtener.ejecutar({ cursoId: 'poo' });
    assert.equal(vista.fecha, '2026-11-20');
    assert.equal(vista.estado, 'nueva');
    assert.equal(vista.editable, true);
    assert.equal(vista.estudiantes.length, 3);
    assert.ok(vista.estudiantes.every((e) => e.estado === 'presente'));
    assert.equal(entorno.sesionRepositorio.datos.size, 0);
  });

  it('devuelve DTOs planos (no entidades del dominio)', async () => {
    const vista = await obtener.ejecutar({ cursoId: 'poo' });
    assert.equal(Object.getPrototypeOf(vista.estudiantes[0]), Object.prototype);
    assert.equal(Object.getPrototypeOf(vista.curso), Object.prototype);
  });

  it('incluye el historial de cada estudiante excluyendo la fecha consultada', async () => {
    await entorno.sesionRepositorio.guardar(sesionCerrada('2026-11-18', ['ausente', 'presente', 'presente']));
    await entorno.sesionRepositorio.guardar(sesionCerrada('2026-11-19', ['ausente', 'presente', 'presente']));
    const vista = await obtener.ejecutar({ cursoId: 'poo', fecha: '2026-11-19' });
    assert.equal(vista.estado, 'guardada');
    assert.equal(vista.editable, false);
    assert.equal(vista.estudiantes[0].historial.sesiones, 1);
    assert.equal(vista.estudiantes[0].historial.enRiesgo, true);
  });

  it('falla con curso inexistente o fecha futura', async () => {
    await assert.rejects(obtener.ejecutar({ cursoId: 'nada' }), ErrorNoEncontrado);
    await assert.rejects(obtener.ejecutar({ cursoId: 'poo', fecha: '2026-11-21' }), (e) => e.campo === 'fecha');
  });

  it('un estudiante inscrito después de una sesión guardada aparece "sin registro"', async () => {
    await entorno.sesionRepositorio.guardar(sesionCerrada('2026-11-19', ['presente', 'presente']));
    const vista = await obtener.ejecutar({ cursoId: 'poo', fecha: '2026-11-19' });
    assert.equal(vista.estudiantes.find((e) => e.id === 'e3').estado, null);
  });
});

describe('Caso de uso: GuardarAsistencia', () => {
  let entorno;
  let guardar;
  beforeEach(() => {
    entorno = crearEntorno();
    guardar = new GuardarAsistencia(entorno);
  });

  it('persiste la sesión cerrada y devuelve el resumen', async () => {
    const r = await guardar.ejecutar({
      cursoId: 'poo',
      fecha: '2026-11-20',
      registros: registros([['e1', 'presente'], ['e2', 'ausente'], ['e3', 'licencia', 'Cita médica']]),
    });
    assert.equal(r.cerradaEn, '2026-11-20T15:30:00.000Z');
    assert.deepEqual(r.resumen, { total: 3, presente: 1, tardanza: 0, ausente: 1, licencia: 1, porcentaje: 50 });
    const guardada = await entorno.sesionRepositorio.obtener('poo', '2026-11-20');
    assert.equal(guardada.cerrada, true);
    assert.equal(guardada.registroDe('e3').justificacion, 'Cita médica');
  });

  it('los estudiantes no enviados quedan como presentes', async () => {
    const r = await guardar.ejecutar({ cursoId: 'poo', fecha: '2026-11-20', registros: registros([['e2', 'ausente']]) });
    assert.equal(r.resumen.presente, 2);
  });

  it('no guarda nada si una licencia no tiene justificación', async () => {
    await assert.rejects(
      guardar.ejecutar({ cursoId: 'poo', fecha: '2026-11-20', registros: registros([['e1', 'licencia', '']]) }),
      (e) => e instanceof ErrorValidacion && e.detalles.estudiantes[0] === 'e1',
    );
    assert.equal(entorno.sesionRepositorio.datos.size, 0);
  });

  it('rechaza registros vacíos, estudiantes ajenos y fechas futuras', async () => {
    await assert.rejects(guardar.ejecutar({ cursoId: 'poo', fecha: '2026-11-20', registros: [] }), ErrorValidacion);
    await assert.rejects(
      guardar.ejecutar({ cursoId: 'poo', fecha: '2026-11-20', registros: registros([['intruso', 'presente']]) }),
      (e) => e.detalles.estudiantes[0] === 'intruso',
    );
    await assert.rejects(
      guardar.ejecutar({ cursoId: 'poo', fecha: '2027-01-01', registros: registros([['e1', 'presente']]) }),
      (e) => e.campo === 'fecha',
    );
  });

  it('no sobrescribe una asistencia ya guardada (hay que reabrirla)', async () => {
    const datos = { cursoId: 'poo', fecha: '2026-11-20', registros: registros([['e1', 'presente']]) };
    await guardar.ejecutar(datos);
    await assert.rejects(guardar.ejecutar(datos), ErrorReglaNegocio);
  });
});

describe('Caso de uso: ReabrirSesion', () => {
  it('reabre una sesión guardada para corregirla y luego se puede volver a guardar', async () => {
    const entorno = crearEntorno();
    const guardar = new GuardarAsistencia(entorno);
    const reabrir = new ReabrirSesion(entorno);
    await guardar.ejecutar({ cursoId: 'poo', fecha: '2026-11-20', registros: registros([['e1', 'ausente']]) });
    await reabrir.ejecutar({ cursoId: 'poo', fecha: '2026-11-20' });
    assert.equal((await entorno.sesionRepositorio.obtener('poo', '2026-11-20')).cerrada, false);
    const r = await guardar.ejecutar({ cursoId: 'poo', fecha: '2026-11-20', registros: registros([['e1', 'presente']]) });
    assert.equal(r.resumen.porcentaje, 100);
  });

  it('falla si no hay asistencia registrada en esa fecha', async () => {
    await assert.rejects(new ReabrirSesion(crearEntorno()).ejecutar({ cursoId: 'poo', fecha: '2026-11-01' }), ErrorNoEncontrado);
  });
});

describe('Consulta: resumirRegistros (contadores en vivo)', () => {
  it('usa las mismas reglas del dominio e ignora registros sin estado', () => {
    assert.deepEqual(
      resumirRegistros([{ estado: 'presente' }, { estado: 'tardanza' }, { estado: 'ausente' }, { estado: 'licencia' }, { estado: null }]),
      { total: 4, presente: 1, tardanza: 1, ausente: 1, licencia: 1, porcentaje: 66.7 },
    );
  });
});
