import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CursoRepositorio } from '../../src/domain/repositorios/CursoRepositorio.js';
import { SesionRepositorio } from '../../src/domain/repositorios/SesionRepositorio.js';
import { InstitucionRepositorio } from '../../src/domain/repositorios/InstitucionRepositorio.js';
import { Reloj, GeneradorId, ServicioDescarga, Preferencias } from '../../src/application/puertos/index.js';

describe('Puertos (interfaces)', () => {
  it('los repositorios abstractos obligan a implementar cada método', async () => {
    const c = new CursoRepositorio();
    const s = new SesionRepositorio();
    const i = new InstitucionRepositorio();
    for (const p of [c.obtenerTodos(), c.listarPorInstitucion('x'), c.obtenerPorId('x'), c.guardar({}), c.eliminar('x'), i.obtenerTodas(), i.obtenerPorId('x'), i.guardar({}), s.obtener('a', 'b'), s.listarPorCurso('a'), s.guardar({})]) {
      await assert.rejects(p, /no implementado/);
    }
  });

  it('los puertos de aplicación obligan a implementar cada método', () => {
    assert.throws(() => new Reloj().hoy(), /no implementado/);
    assert.throws(() => new Reloj().ahora(), /no implementado/);
    assert.throws(() => new GeneradorId().generar(), /no implementado/);
    assert.throws(() => new ServicioDescarga().descargar('a', 'b', 'c'), /no implementado/);
    assert.throws(() => new Preferencias().obtener('a'), /no implementado/);
    assert.throws(() => new Preferencias().guardar('a', 1), /no implementado/);
  });
});
