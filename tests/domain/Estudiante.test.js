import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Estudiante, EDAD_MINIMA, EDAD_MAXIMA } from '../../src/domain/entidades/Estudiante.js';
import { ErrorValidacion } from '../../src/domain/errores.js';

const crear = (cambios = {}) => new Estudiante({ id: 'e1', nombre: 'Ana Rivera', edad: 20, ...cambios });

describe('Entidad Estudiante', () => {
  it('se crea con datos válidos y queda inmutable', () => {
    const e = crear({ avatar: 'img/a.png' });
    assert.equal(e.nombre, 'Ana Rivera');
    assert.equal(e.edad, 20);
    assert.equal(e.avatar, 'img/a.png');
    assert.ok(Object.isFrozen(e));
  });

  it('normaliza espacios del nombre', () => {
    assert.equal(crear({ nombre: '  Ana    Rivera  ' }).nombre, 'Ana Rivera');
  });

  it('acepta tildes, ñ y apóstrofes', () => {
    assert.equal(crear({ nombre: "Íñigo O'Brien Muñoz" }).nombre, "Íñigo O'Brien Muñoz");
  });

  it('convierte la edad enviada como texto (formularios)', () => {
    assert.equal(crear({ edad: '21' }).edad, 21);
  });

  for (const [caso, nombre, mensaje] of [
    ['vacío', '', /al menos 3/],
    ['muy corto', 'Al', /al menos 3/],
    ['muy largo', 'A'.repeat(61), /60 caracteres/],
    ['con números', 'Ana 123', /solo puede contener letras/],
    ['con HTML', '<script>', /solo puede contener letras/],
  ]) {
    it(`rechaza un nombre ${caso}`, () => {
      assert.throws(() => crear({ nombre }), (e) => e instanceof ErrorValidacion && e.campo === 'nombre' && mensaje.test(e.message));
    });
  }

  for (const edad of [EDAD_MINIMA - 1, EDAD_MAXIMA + 1, 20.5, 'abc', '', null]) {
    it(`rechaza la edad inválida ${JSON.stringify(edad)}`, () => {
      assert.throws(() => crear({ edad }), (e) => e instanceof ErrorValidacion && e.campo === 'edad');
    });
  }

  it('acepta los límites de edad', () => {
    assert.equal(crear({ edad: EDAD_MINIMA }).edad, EDAD_MINIMA);
    assert.equal(crear({ edad: EDAD_MAXIMA }).edad, EDAD_MAXIMA);
  });

  it('exige un identificador', () => {
    assert.throws(() => crear({ id: '' }), (e) => e.campo === 'id');
  });

  it('genera una clave de nombre sin tildes ni mayúsculas', () => {
    assert.equal(crear({ nombre: 'José Chávez' }).claveNombre, 'jose chavez');
  });
});
