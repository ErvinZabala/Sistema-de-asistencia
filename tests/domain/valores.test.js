import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PoliticaAsistencia, Situacion } from '../../src/domain/valores/PoliticaAsistencia.js';
import { BloqueHorario, diaDeSemana } from '../../src/domain/valores/BloqueHorario.js';
import { esFechaValida, validarFechaDeSesion, sumarDias, limitesDelMes, mesesEntre, mesDe, esMesValido } from '../../src/domain/valores/Fecha.js';
import { cuentaComoAsistencia, esEstadoValido, ESTADOS } from '../../src/domain/valores/EstadoAsistencia.js';
import { correo, normalizar, nombrePersona, iniciales } from '../../src/domain/valores/Texto.js';
import { ErrorValidacion } from '../../src/domain/errores.js';

describe('Value object PoliticaAsistencia (reglamento universitario)', () => {
  it('por defecto: 80 % para el examen, excepción desde 70 %, sin mínimo de prácticas y 3 tardanzas = 1 falta', () => {
    assert.deepEqual(PoliticaAsistencia.porDefecto().aPlano(), {
      umbralExamen: 80, umbralExcepcion: 70, umbralPractica: null, tardanzaCuentaComoAsistencia: true, tardanzasPorFalta: 3,
    });
  });

  it('valida sus rangos', () => {
    assert.throws(() => new PoliticaAsistencia({ umbralExamen: 40 }), (e) => e.campo === 'umbralExamen');
    assert.throws(() => new PoliticaAsistencia({ umbralExamen: 80, umbralExcepcion: 85 }), (e) => e.campo === 'umbralExcepcion');
    assert.throws(() => new PoliticaAsistencia({ umbralPractica: 70 }), (e) => e.campo === 'umbralPractica');
    assert.throws(() => new PoliticaAsistencia({ tardanzasPorFalta: 11 }), (e) => e.campo === 'tardanzasPorFalta');
  });

  it('las licencias no se computan y cada N tardanzas suma una falta', () => {
    const p = new PoliticaAsistencia({ tardanzasPorFalta: 3 });
    assert.equal(p.calcular({ presente: 3, ausente: 1, licencia: 5 }).porcentaje, 75);
    assert.equal(p.calcular({ presente: 3, tardanza: 7 }).porcentaje, 80); // 2 de 7 tardanzas se vuelven faltas
    assert.equal(new PoliticaAsistencia({ tardanzaCuentaComoAsistencia: false }).calcular({ presente: 1, tardanza: 1 }).porcentaje, 50);
    assert.equal(p.calcular({ licencia: 2 }).porcentaje, null);
  });

  it('determina la situación frente al examen final', () => {
    const p = PoliticaAsistencia.porDefecto();
    assert.equal(p.situacion({ porcentaje: null }), Situacion.SIN_DATOS);
    assert.equal(p.situacion({ porcentaje: 80 }), Situacion.HABILITADO);
    assert.equal(p.situacion({ porcentaje: 79.9 }), Situacion.REQUIERE_EXCEPCION);
    assert.equal(p.situacion({ porcentaje: 75, excepcionAprobada: true }), Situacion.HABILITADO_EXCEPCION);
    assert.equal(p.situacion({ porcentaje: 69.9, excepcionAprobada: true }), Situacion.INHABILITADO);
  });

  it('sin excepción configurada, por debajo del mínimo queda inhabilitado', () => {
    const p = new PoliticaAsistencia({ umbralExcepcion: 0 });
    assert.equal(p.situacion({ porcentaje: 79 }), Situacion.INHABILITADO);
    assert.equal(p.admiteExcepcion(79), false);
  });

  it('con mínimo de prácticas, no cumplirlo inhabilita aunque la teoría esté bien', () => {
    const p = new PoliticaAsistencia({ umbralPractica: 90 });
    assert.equal(p.situacion({ porcentaje: 95, porcentajePractica: 85 }), Situacion.INHABILITADO);
    assert.equal(p.situacion({ porcentaje: 95, porcentajePractica: 90 }), Situacion.HABILITADO);
    assert.equal(p.situacion({ porcentaje: 95, porcentajePractica: null }), Situacion.HABILITADO);
  });

  it('solo admite excepción entre los dos umbrales', () => {
    const p = PoliticaAsistencia.porDefecto();
    assert.deepEqual([69.9, 70, 79.9, 80, null].map((x) => p.admiteExcepcion(x)), [false, true, true, false, false]);
  });
});

describe('Value object BloqueHorario', () => {
  it('calcula el día de la semana', () => {
    assert.deepEqual(['2026-11-16', '2026-11-21', '2026-11-22'].map(diaDeSemana), [1, 6, 7]);
  });

  it('valida día, formato, orden, duración, franja y tipo', () => {
    assert.throws(() => new BloqueHorario({ dia: 7, inicio: '08:00', fin: '09:00' }), (e) => e.campo === 'dia');
    assert.throws(() => new BloqueHorario({ dia: 1, inicio: '8:00', fin: '09:00' }), (e) => e.campo === 'inicio');
    assert.throws(() => new BloqueHorario({ dia: 1, inicio: '10:00', fin: '09:00' }), /posterior/);
    assert.throws(() => new BloqueHorario({ dia: 1, inicio: '09:00', fin: '09:20' }), /30 minutos/);
    assert.throws(() => new BloqueHorario({ dia: 1, inicio: '05:00', fin: '07:00' }), /06:00/);
    assert.throws(() => new BloqueHorario({ dia: 1, inicio: '08:00', fin: '09:00', tipo: 'taller' }), (e) => e.campo === 'tipo');
  });

  it('detecta cruces solo con superposición real el mismo día', () => {
    const a = new BloqueHorario({ dia: 1, inicio: '08:00', fin: '09:30' });
    assert.equal(a.seCruzaCon(new BloqueHorario({ dia: 1, inicio: '09:00', fin: '10:00' })), true);
    assert.equal(a.seCruzaCon(new BloqueHorario({ dia: 1, inicio: '09:30', fin: '10:30' })), false);
    assert.equal(a.seCruzaCon(new BloqueHorario({ dia: 2, inicio: '08:00', fin: '09:30' })), false);
  });
});

describe('Fechas y meses', () => {
  it('valida fechas reales y bisiestos', () => {
    assert.ok(esFechaValida('2024-02-29'));
    assert.ok(!esFechaValida('2026-02-29'));
    assert.ok(!esFechaValida('20-11-2026'));
    assert.throws(() => validarFechaDeSesion('2026-11-21', '2026-11-20'), /futura/);
  });

  it('opera con días y meses', () => {
    assert.equal(sumarDias('2026-02-27', 2), '2026-03-01');
    assert.deepEqual(limitesDelMes('2026-02'), { desde: '2026-02-01', hasta: '2026-02-28' });
    assert.deepEqual(mesesEntre('2026-11-15', '2027-02-03'), ['2026-11', '2026-12', '2027-01', '2027-02']);
    assert.equal(mesDe('2026-11-20'), '2026-11');
    assert.ok(esMesValido('2026-12') && !esMesValido('2026-13'));
    assert.throws(() => limitesDelMes('noviembre'), ErrorValidacion);
  });
});

describe('Estados de asistencia y texto', () => {
  it('estados válidos y la tardanza cuenta como asistencia', () => {
    assert.deepEqual(ESTADOS, ['presente', 'tardanza', 'ausente', 'licencia']);
    assert.ok(esEstadoValido('licencia') && !esEstadoValido('PRESENTE'));
    assert.ok(cuentaComoAsistencia('tardanza') && !cuentaComoAsistencia('licencia'));
  });

  it('valida nombres, correos y normaliza texto', () => {
    assert.equal(nombrePersona('  María   José ', 'n', 'El nombre'), 'María José');
    assert.throws(() => nombrePersona('R2-D2', 'n', 'El nombre'), /solo puede contener letras/);
    assert.equal(correo(' Ana@Uni.EDU.bo '), 'ana@uni.edu.bo');
    assert.equal(correo(''), null);
    assert.throws(() => correo('ana@'), (e) => e.campo === 'correo');
    assert.equal(normalizar('Chávez ÁÑEZ'), 'chavez anez');
    assert.equal(iniciales('ana lucía', 'rivera paz'), 'AR');
  });
});
