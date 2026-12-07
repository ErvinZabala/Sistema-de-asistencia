import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Curso } from '../../src/domain/entidades/Curso.js';
import { SesionAsistencia } from '../../src/domain/entidades/SesionAsistencia.js';
import { BloqueHorario } from '../../src/domain/valores/BloqueHorario.js';
import { PoliticaAsistencia, Situacion } from '../../src/domain/valores/PoliticaAsistencia.js';
import { clasesProgramadas, recortarAlPeriodo } from '../../src/domain/servicios/CalendarioClases.js';
import { detectarChoques, choquesDeEstudiante } from '../../src/domain/servicios/DetectorChoques.js';
import { codigoVerificacion } from '../../src/domain/servicios/CodigoVerificacion.js';
import { estadisticasDeEstudiante, estadisticasDeCurso } from '../../src/domain/servicios/EstadisticasAsistencia.js';
import { datosPoo, datosBd } from '../dobles/index.js';

const clase = (fecha, estados, tipo = 'teoria', registrada = true) => {
  const s = SesionAsistencia.iniciar({ cursoId: 'poo', fecha, inicio: '08:00', tipo }, Object.keys(estados));
  Object.entries(estados).forEach(([id, e]) => s.marcar(id, e, 'Cita médica'));
  if (registrada) s.registrar(`${fecha}T12:00:00Z`);
  return s;
};

describe('Servicio CalendarioClases', () => {
  it('genera una clase por cada bloque del horario en el rango', () => {
    const clases = clasesProgramadas(new Curso(datosPoo()), '2026-11-16', '2026-11-22');
    assert.deepEqual(clases.map((c) => [c.fecha, c.tipo]), [['2026-11-16', 'teoria'], ['2026-11-18', 'teoria'], ['2026-11-20', 'practica']]);
    assert.deepEqual(clasesProgramadas(new Curso(datosPoo()), '2026-11-22', '2026-11-16'), []);
  });

  it('recorta un rango al periodo', () => {
    assert.deepEqual(recortarAlPeriodo({ inicio: '2026-08-03', fin: '2026-12-12' }, '2026-08-01', '2026-12-31'), { desde: '2026-08-03', hasta: '2026-12-12' });
  });
});

describe('Servicio DetectorChoques', () => {
  const cursos = [new Curso(datosPoo()), new Curso(datosBd())];

  it('detecta aula ocupada y docente con dos clases a la vez', () => {
    const bloque = new BloqueHorario({ dia: 2, inicio: '11:00', fin: '12:00', aulaId: 'a200' });
    assert.deepEqual(detectarChoques(bloque, { cursoId: 'nuevo', docenteId: 'doc2' }, cursos).map((c) => [c.tipo, c.cursoId]), [['aula', 'bd'], ['docente', 'bd']]);
  });

  it('ignora el propio curso y los bloques que solo se tocan', () => {
    const bloque = new BloqueHorario({ dia: 2, inicio: '11:30', fin: '12:30', aulaId: 'a200' });
    assert.deepEqual(detectarChoques(bloque, { cursoId: 'nuevo', docenteId: 'doc2' }, cursos), []);
    const propio = new BloqueHorario({ dia: 2, inicio: '10:00', fin: '11:00', aulaId: 'a200' });
    assert.deepEqual(detectarChoques(propio, { cursoId: 'bd', docenteId: 'doc2' }, cursos), []);
  });

  it('detecta cursos del estudiante que se cruzan', () => {
    const cruzado = new Curso(datosBd({ id: 'x', horario: [{ dia: 1, inicio: '09:00', fin: '10:00' }] }));
    assert.deepEqual(choquesDeEstudiante(cruzado, cursos).map((c) => c.cursoId), ['poo']);
  });
});

describe('Servicio CodigoVerificacion', () => {
  it('es determinista y cambia con el contenido', () => {
    const a = codigoVerificacion('PL', { curso: 'poo', filas: [1, 2] });
    assert.match(a, /^PL-[2-9A-HJ-NP-Z]{6}$/);
    assert.equal(a, codigoVerificacion('PL', { curso: 'poo', filas: [1, 2] }));
    assert.notEqual(a, codigoVerificacion('PL', { curso: 'poo', filas: [1, 3] }));
  });
});

describe('Servicio EstadisticasAsistencia', () => {
  it('solo cuenta clases registradas y separa las prácticas', () => {
    const sesiones = [
      clase('2026-11-16', { e1: 'presente' }),
      clase('2026-11-18', { e1: 'ausente' }),
      clase('2026-11-20', { e1: 'presente' }, 'practica'),
      clase('2026-11-23', { e1: 'ausente' }, 'teoria', false),
    ];
    const e = estadisticasDeEstudiante('e1', sesiones);
    assert.equal(e.clases, 3);
    assert.equal(e.porcentaje, 66.7);
    assert.equal(e.porcentajePractica, 100);
    assert.equal(e.situacion, Situacion.INHABILITADO);
    assert.equal(e.enRiesgo, true);
  });

  it('resume el curso con la excepción aprobada', () => {
    const sesiones = ['02', '04', '06', '09'].map((d, i) => clase(`2026-11-${d}`, { e1: 'presente', e2: i === 0 ? 'ausente' : 'presente', e3: 'presente' }));
    const r = estadisticasDeCurso(['e1', 'e2', 'e3'], sesiones, PoliticaAsistencia.porDefecto(), new Set(['e2']));
    assert.equal(r.clasesRegistradas, 4);
    assert.equal(r.porEstudiante[1].porcentaje, 75);
    assert.equal(r.porEstudiante[1].situacion, Situacion.HABILITADO_EXCEPCION);
    assert.equal(r.habilitados, 3);
    assert.equal(r.porcentajePromedio, 91.7);
  });
});
