import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ErrorValidacion } from '../../src/domain/errores.js';
import { cuentaComoAsistencia, esEstadoValido, LETRA } from '../../src/domain/valores/EstadoAsistencia.js';
import { ReglasSeguimiento } from '../../src/domain/valores/ReglasSeguimiento.js';
import { NIVELES, nivel, nombreGrado, edadEsperada } from '../../src/domain/valores/Nivel.js';
import {
  esFechaValida, sumarDias, limitesDelMes, mesesEntre, diaDeSemana, fechasEntre,
} from '../../src/domain/valores/Fecha.js';
import { texto, nombrePersona, entero, telefono, normalizar, iniciales } from '../../src/domain/valores/Texto.js';
import { codigoVerificacion } from '../../src/domain/servicios/CodigoVerificacion.js';

describe('EstadoAsistencia', () => {
  it('usa las letras del registro escolar: P, A, F y L', () => {
    assert.deepEqual(LETRA, { presente: 'P', atraso: 'A', falta: 'F', licencia: 'L' });
    assert.ok(esEstadoValido('atraso'));
    assert.ok(!esEstadoValido('tardanza'));
  });

  it('el atraso cuenta como asistencia; la falta y la licencia no', () => {
    assert.ok(cuentaComoAsistencia('presente'));
    assert.ok(cuentaComoAsistencia('atraso'));
    assert.ok(!cuentaComoAsistencia('falta'));
    assert.ok(!cuentaComoAsistencia('licencia'));
  });
});

describe('ReglasSeguimiento', () => {
  it('trae valores por defecto razonables para una unidad educativa', () => {
    assert.deepEqual(new ReglasSeguimiento().aPlano(), { faltasSeguidas: 3, faltasMes: 5, atrasosMes: 6, asistenciaMinima: 85 });
  });

  it('calcula el porcentaje sin computar las licencias', () => {
    const r = new ReglasSeguimiento();
    assert.equal(r.porcentaje({ presente: 17, atraso: 1, falta: 2, licencia: 5 }), 90);
    assert.equal(r.porcentaje({ presente: 2, atraso: 0, falta: 1 }), 66.7);
    assert.equal(r.porcentaje({ licencia: 3 }), null);
  });

  it('rechaza umbrales fuera de rango', () => {
    assert.throws(() => new ReglasSeguimiento({ faltasSeguidas: 1 }), ErrorValidacion);
    assert.throws(() => new ReglasSeguimiento({ asistenciaMinima: 120 }), ErrorValidacion);
    assert.equal(new ReglasSeguimiento({ atrasosMes: 0 }).atrasosMes, 0);
  });

  it('es inmutable', () => {
    assert.throws(() => { new ReglasSeguimiento().faltasSeguidas = 9; }, TypeError);
  });
});

describe('Nivel (Ley 070)', () => {
  it('inicial tiene 2 secciones; primaria y secundaria, 6 años', () => {
    assert.equal(NIVELES.inicial.grados, 2);
    assert.equal(NIVELES.primaria.grados, 6);
    assert.equal(NIVELES.secundaria.grados, 6);
    assert.throws(() => nivel('universidad'), ErrorValidacion);
  });

  it('nombra el grado como en la libreta', () => {
    assert.equal(nombreGrado('inicial', 2), '2.ª sección');
    assert.equal(nombreGrado('secundaria', 4), '4.°');
  });

  it('estima la edad habitual por grado', () => {
    assert.equal(edadEsperada('inicial', 1), 4);
    assert.equal(edadEsperada('primaria', 1), 6);
    assert.equal(edadEsperada('secundaria', 6), 17);
  });
});

describe('Fecha', () => {
  it('valida fechas de calendario reales', () => {
    assert.ok(esFechaValida('2026-02-28'));
    assert.ok(!esFechaValida('2026-02-30'));
    assert.ok(!esFechaValida('07/12/2026'));
    assert.ok(!esFechaValida(null));
  });

  it('suma días cruzando meses y años', () => {
    assert.equal(sumarDias('2026-12-31', 1), '2027-01-01');
    assert.equal(sumarDias('2026-03-01', -1), '2026-02-28');
  });

  it('calcula meses, días de la semana y rangos', () => {
    assert.deepEqual(limitesDelMes('2026-02'), { desde: '2026-02-01', hasta: '2026-02-28' });
    assert.throws(() => limitesDelMes('2026-13'), ErrorValidacion);
    assert.deepEqual(mesesEntre('2026-11-20', '2027-01-05'), ['2026-11', '2026-12', '2027-01']);
    assert.equal(diaDeSemana('2026-12-07'), 1); // lunes
    assert.equal(diaDeSemana('2026-12-06'), 7); // domingo
    assert.deepEqual(fechasEntre('2026-12-30', '2027-01-01'), ['2026-12-30', '2026-12-31', '2027-01-01']);
  });
});

describe('Texto', () => {
  it('limpia espacios y aplica largos', () => {
    assert.equal(texto('  Duelo   familiar ', 'm', 'El motivo'), 'Duelo familiar');
    assert.equal(texto('', 'm', 'El motivo', { requerido: false }), null);
    assert.throws(() => texto('a', 'm', 'El motivo'), ErrorValidacion);
  });

  it('acepta nombres con tildes y apóstrofes, no números', () => {
    assert.equal(nombrePersona("María D'Ávila", 'n', 'El nombre'), "María D'Ávila");
    assert.throws(() => nombrePersona('Ana 2', 'n', 'El nombre'), ErrorValidacion);
  });

  it('valida celulares y fijos bolivianos de 8 dígitos', () => {
    assert.equal(telefono(' 71234567 '), '71234567');
    assert.equal(telefono('33456789'), '33456789');
    assert.throws(() => telefono('1234567'), ErrorValidacion);
    assert.throws(() => telefono('91234567'), ErrorValidacion);
    assert.equal(telefono('', 'tel', false), null);
  });

  it('enteros, comparación sin tildes e iniciales', () => {
    assert.equal(entero('4', 'n', 'El número', 1, 6), 4);
    assert.throws(() => entero(2.5, 'n', 'El número', 1, 6), ErrorValidacion);
    assert.equal(normalizar(' Ñandú '), 'nandu');
    assert.equal(iniciales('José Luis', 'Terrazas Ticona'), 'JT');
  });
});

describe('Código de verificación', () => {
  it('es determinista y cambia si cambia el contenido', () => {
    const a = codigoVerificacion('CT3', { filas: [1, 2, 3] });
    assert.match(a, /^CT3-[2-9A-HJ-NP-Z]{6}$/);
    assert.equal(a, codigoVerificacion('CT3', { filas: [1, 2, 3] }));
    assert.notEqual(a, codigoVerificacion('CT3', { filas: [1, 2, 4] }));
  });
});
