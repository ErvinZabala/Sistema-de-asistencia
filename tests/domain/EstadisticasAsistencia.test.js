import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { estadisticasDeEstudiante, estadisticasDeCurso, UMBRAL_RIESGO } from '../../src/domain/servicios/EstadisticasAsistencia.js';
import { SesionAsistencia } from '../../src/domain/entidades/SesionAsistencia.js';
import { Curso } from '../../src/domain/entidades/Curso.js';
import { cuentaComoAsistencia, cuentaParaPorcentaje, esEstadoValido, ESTADOS } from '../../src/domain/valores/EstadoAsistencia.js';
import { esFechaValida } from '../../src/domain/valores/Fecha.js';
import { datosCurso, sesionCerrada } from '../dobles/index.js';

describe('Value objects', () => {
  it('EstadoAsistencia: reglas de conteo', () => {
    assert.deepEqual(ESTADOS, ['presente', 'tardanza', 'ausente', 'licencia']);
    assert.ok(esEstadoValido('tardanza'));
    assert.ok(!esEstadoValido('PRESENTE'));
    assert.ok(cuentaComoAsistencia('tardanza'));
    assert.ok(!cuentaComoAsistencia('licencia'));
    assert.ok(!cuentaParaPorcentaje('licencia'));
    assert.ok(cuentaParaPorcentaje('ausente'));
  });

  it('Fecha: valida calendario real (años bisiestos incluidos)', () => {
    assert.ok(esFechaValida('2024-02-29'));
    assert.ok(!esFechaValida('2026-02-29'));
    assert.ok(!esFechaValida('2026-13-01'));
    assert.ok(!esFechaValida(20261120));
  });
});

describe('Servicio de dominio: estadísticas', () => {
  const sesiones = [
    sesionCerrada('2026-11-16', ['presente', 'ausente', 'presente']),
    sesionCerrada('2026-11-17', ['presente', 'ausente', 'licencia']),
    sesionCerrada('2026-11-18', ['tardanza', 'ausente', 'presente']),
    sesionCerrada('2026-11-19', ['presente', 'presente', 'presente']),
    sesionCerrada('2026-11-20', ['presente', 'presente', 'ausente']),
  ];

  it('calcula conteos y porcentaje de un estudiante', () => {
    const e1 = estadisticasDeEstudiante('e1', sesiones);
    assert.deepEqual(e1, {
      estudianteId: 'e1', sesiones: 5, presente: 4, tardanza: 1, ausente: 0, licencia: 0, porcentaje: 100, enRiesgo: false,
    });
  });

  it(`marca "en riesgo" por debajo del ${UMBRAL_RIESGO}%`, () => {
    const e2 = estadisticasDeEstudiante('e2', sesiones);
    assert.equal(e2.porcentaje, 40);
    assert.equal(e2.enRiesgo, true);
  });

  it('las licencias no penalizan: 3 de 4 computables = 75%', () => {
    const e3 = estadisticasDeEstudiante('e3', sesiones);
    assert.equal(e3.licencia, 1);
    assert.equal(e3.porcentaje, 75);
  });

  it('el umbral es configurable', () => {
    assert.equal(estadisticasDeEstudiante('e3', sesiones, 70).enRiesgo, false);
  });

  it('ignora las sesiones abiertas (borradores)', () => {
    const borrador = new SesionAsistencia({ cursoId: 'poo', fecha: '2026-11-21', registros: [{ estudianteId: 'e1', estado: 'ausente' }] });
    assert.equal(estadisticasDeEstudiante('e1', [...sesiones, borrador]).porcentaje, 100);
  });

  it('sin datos devuelve porcentaje null y no está en riesgo', () => {
    assert.deepEqual(
      { p: estadisticasDeEstudiante('e1', []).porcentaje, r: estadisticasDeEstudiante('e1', []).enRiesgo },
      { p: null, r: false },
    );
  });

  it('resume el curso con promedio ponderado, riesgo y última fecha', () => {
    const stats = estadisticasDeCurso(new Curso(datosCurso()), sesiones);
    // asistencias: e1=5, e2=2, e3=3 → 10 de 14 computables
    assert.equal(stats.porcentajePromedio, 71.4);
    assert.equal(stats.sesionesRegistradas, 5);
    assert.equal(stats.estudiantesEnRiesgo, 2);
    assert.equal(stats.ultimaSesion, '2026-11-20');
    assert.equal(stats.porEstudiante.length, 3);
  });

  it('excluye a estudiantes dados de baja del promedio del curso', () => {
    const curso = new Curso(datosCurso());
    curso.eliminarEstudiante('e2');
    const stats = estadisticasDeCurso(curso, sesiones);
    assert.equal(stats.porcentajePromedio, 88.9); // 8 de 9
    assert.equal(stats.estudiantesEnRiesgo, 1);
  });

  it('ignora sesiones de otros cursos', () => {
    const otra = sesionCerrada('2026-11-20', ['ausente', 'ausente', 'ausente'], 'bd');
    assert.equal(estadisticasDeCurso(new Curso(datosCurso()), [...sesiones, otra]).sesionesRegistradas, 5);
  });
});
