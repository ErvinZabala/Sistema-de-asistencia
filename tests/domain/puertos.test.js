import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CursoRepositorio } from '../../src/domain/repositorios/CursoRepositorio.js';
import { SesionRepositorio } from '../../src/domain/repositorios/SesionRepositorio.js';
import { Reloj, GeneradorId, ServicioDescarga } from '../../src/application/puertos/index.js';

describe('Puertos (interfaces)', () => {
  it('los repositorios abstractos obligan a implementar cada método', async () => {
    const c = new CursoRepositorio();
    const s = new SesionRepositorio();
    for (const p of [c.obtenerTodos(), c.obtenerPorId('x'), c.guardar({}), s.obtener('a', 'b'), s.listarPorCurso('a'), s.guardar({})]) {
      await assert.rejects(p, /no implementado/);
    }
  });

  it('los puertos de aplicación obligan a implementar cada método', () => {
    assert.throws(() => new Reloj().hoy(), /no implementado/);
    assert.throws(() => new Reloj().ahora(), /no implementado/);
    assert.throws(() => new GeneradorId().generar(), /no implementado/);
    assert.throws(() => new ServicioDescarga().descargar('a', 'b', 'c'), /no implementado/);
  });
});
