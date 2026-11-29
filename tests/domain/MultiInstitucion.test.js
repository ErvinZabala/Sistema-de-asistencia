import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PoliticaAsistencia } from '../../src/domain/valores/PoliticaAsistencia.js';
import { plantillaDe, validarEdadParaInstitucion } from '../../src/domain/valores/PlantillaInstitucion.js';
import { BloqueHorario, diaDeSemana } from '../../src/domain/valores/BloqueHorario.js';
import { Institucion } from '../../src/domain/entidades/Institucion.js';
import { Curso } from '../../src/domain/entidades/Curso.js';
import { detectarChoques, describirChoque } from '../../src/domain/servicios/DetectorChoques.js';
import { estadisticasDeEstudiante } from '../../src/domain/servicios/EstadisticasAsistencia.js';
import { ErrorNoEncontrado, ErrorReglaNegocio, ErrorValidacion } from '../../src/domain/errores.js';
import { datosCursoUniversitario, datosUniversidad, sesionCerrada } from '../dobles/index.js';

describe('Value object PoliticaAsistencia', () => {
  it('por defecto: umbral 80, la tardanza cuenta y no se convierte en falta', () => {
    assert.deepEqual(PoliticaAsistencia.porDefecto().aPlano(), { umbralRiesgo: 80, tardanzaCuentaComoAsistencia: true, tardanzasPorFalta: 0 });
  });

  it('valida sus rangos', () => {
    assert.throws(() => new PoliticaAsistencia({ umbralRiesgo: 40 }), (e) => e.campo === 'umbralRiesgo');
    assert.throws(() => new PoliticaAsistencia({ umbralRiesgo: 80.5 }), (e) => e.campo === 'umbralRiesgo');
    assert.throws(() => new PoliticaAsistencia({ tardanzasPorFalta: 11 }), (e) => e.campo === 'tardanzasPorFalta');
  });

  it('las licencias nunca entran al cálculo', () => {
    assert.equal(PoliticaAsistencia.porDefecto().calcular({ presente: 3, ausente: 1, licencia: 5 }).porcentaje, 75);
  });

  it('si la tardanza no cuenta, equivale a una falta', () => {
    const p = new PoliticaAsistencia({ tardanzaCuentaComoAsistencia: false });
    assert.equal(p.calcular({ presente: 2, tardanza: 2 }).porcentaje, 50);
  });

  it('convierte cada N tardanzas en una falta', () => {
    const p = new PoliticaAsistencia({ tardanzasPorFalta: 3 });
    // 7 tardanzas → 2 se convierten en falta: (3 presentes + 5 tardanzas válidas) / 10
    assert.equal(p.calcular({ presente: 3, tardanza: 7 }).porcentaje, 80);
  });

  it('el riesgo depende del umbral de la institución', () => {
    const colegio = new PoliticaAsistencia({ umbralRiesgo: 85 });
    assert.equal(colegio.estaEnRiesgo(84.9), true);
    assert.equal(colegio.estaEnRiesgo(85), false);
    assert.equal(colegio.estaEnRiesgo(null), false);
  });

  it('las estadísticas del estudiante aplican la política recibida', () => {
    const sesiones = ['2026-11-16', '2026-11-17', '2026-11-18', '2026-11-19'].map((f) => sesionCerrada(f, ['tardanza']));
    assert.equal(estadisticasDeEstudiante('e1', sesiones).porcentaje, 100);
    assert.equal(estadisticasDeEstudiante('e1', sesiones, new PoliticaAsistencia({ tardanzasPorFalta: 2 })).porcentaje, 50);
    const estricta = estadisticasDeEstudiante('e1', sesiones, new PoliticaAsistencia({ tardanzaCuentaComoAsistencia: false }));
    assert.deepEqual([estricta.porcentaje, estricta.enRiesgo], [0, true]);
  });
});

describe('Plantillas de institución', () => {
  it('cambian el vocabulario según el tipo', () => {
    assert.equal(plantillaDe('colegio').etiquetas.curso, 'Paralelo');
    assert.equal(plantillaDe('universidad').etiquetas.curso, 'Grupo');
    assert.equal(plantillaDe('colegio').nombreEtapa(3, 'Secundaria'), '3.º de Secundaria');
    assert.equal(plantillaDe('universidad').nombreEtapa(5), 'Semestre 5');
    assert.equal(plantillaDe('colegio').nombreCurso({ etapaNombre: '3.º de Secundaria', paralelo: 'B' }), '3.º de Secundaria "B"');
  });

  it('rechaza tipos desconocidos', () => {
    assert.throws(() => plantillaDe('jardin'), (e) => e.campo === 'tipo');
  });

  it('valida la edad según el tipo', () => {
    assert.equal(validarEdadParaInstitucion(10, 'colegio'), 10);
    assert.throws(() => validarEdadParaInstitucion(25, 'colegio'), /entre 3 y 20/);
    assert.throws(() => validarEdadParaInstitucion(10, 'universidad'), /entre 15 y 99/);
  });
});

describe('Value object BloqueHorario', () => {
  it('calcula el día de la semana (1 = lunes … 7 = domingo)', () => {
    assert.deepEqual(['2026-11-23', '2026-11-28', '2026-11-29'].map(diaDeSemana), [1, 6, 7]);
  });

  it('valida día, formato, orden y duración', () => {
    assert.throws(() => new BloqueHorario({ dia: 7, inicio: '08:00', fin: '09:00' }), (e) => e.campo === 'dia');
    assert.throws(() => new BloqueHorario({ dia: 1, inicio: '8:00', fin: '09:00' }), (e) => e.campo === 'inicio');
    assert.throws(() => new BloqueHorario({ dia: 1, inicio: '10:00', fin: '09:00' }), /posterior/);
    assert.throws(() => new BloqueHorario({ dia: 1, inicio: '09:00', fin: '09:10' }), /15 minutos/);
    assert.throws(() => new BloqueHorario({ dia: 1, inicio: '05:00', fin: '07:00' }), /06:00/);
  });

  it('detecta cruces solo el mismo día y con superposición real', () => {
    const a = new BloqueHorario({ dia: 1, inicio: '08:00', fin: '09:30' });
    assert.equal(a.seCruzaCon(new BloqueHorario({ dia: 1, inicio: '09:00', fin: '10:00' })), true);
    assert.equal(a.seCruzaCon(new BloqueHorario({ dia: 1, inicio: '09:30', fin: '10:00' })), false); // contiguo
    assert.equal(a.seCruzaCon(new BloqueHorario({ dia: 2, inicio: '08:00', fin: '09:30' })), false);
  });
});

describe('Aggregate Institucion', () => {
  const crear = () => new Institucion(datosUniversidad());

  it('se reconstruye con su estructura y política', () => {
    const i = crear();
    assert.equal(i.plantilla.etiquetas.programa, 'Carrera');
    assert.equal(i.programas.length, 1);
    assert.equal(i.asignaturas.length, 2);
    assert.equal(i.nombreEtapa('sis', 3), 'Semestre 3');
    assert.equal(i.politica.umbralRiesgo, 80);
  });

  it('valida programas: nombre único y etapas dentro del máximo de la plantilla', () => {
    const i = crear();
    assert.throws(() => i.agregarPrograma({ id: 'x', nombre: 'INGENIERÍA DE SISTEMAS', etapas: 10 }), (e) => e.campo === 'nombre');
    assert.throws(() => i.agregarPrograma({ id: 'x', nombre: 'Medicina', etapas: 14 }), (e) => e.campo === 'etapas');
    const colegio = new Institucion({ id: 'c', nombre: 'Colegio X', tipo: 'colegio' });
    assert.throws(() => colegio.agregarPrograma({ id: 'p', nombre: 'Primaria', etapas: 8 }), /entre 1 y 6/);
  });

  it('valida asignaturas: programa existente, etapa válida, sigla con formato y única', () => {
    const i = crear();
    assert.throws(() => i.agregarAsignatura({ id: 'a', programaId: 'nada', etapa: 1, nombre: 'Física' }), ErrorNoEncontrado);
    assert.throws(() => i.agregarAsignatura({ id: 'a', programaId: 'sis', etapa: 11, nombre: 'Física' }), (e) => e.campo === 'etapa');
    assert.throws(() => i.agregarAsignatura({ id: 'a', programaId: 'sis', etapa: 1, nombre: 'Física', sigla: 'fisica 1' }), (e) => e.campo === 'sigla');
    assert.throws(() => i.agregarAsignatura({ id: 'a', programaId: 'sis', etapa: 1, nombre: 'Física', sigla: 'inf-210' }), /ya está en uso/);
    assert.equal(i.agregarAsignatura({ id: 'a', programaId: 'sis', etapa: 1, nombre: 'Física I', sigla: 'fis-100' }).sigla, 'FIS-100');
  });

  it('valida periodos y la fecha de asistencia dentro del periodo', () => {
    const i = crear();
    assert.throws(() => i.agregarPeriodo({ id: 'p', nombre: 'Verano', inicio: '2027-02-01', fin: '2027-01-01' }), (e) => e.campo === 'fin');
    assert.throws(() => i.agregarPeriodo({ id: 'p', nombre: 'Eterno', inicio: '2026-01-01', fin: '2027-06-01' }), /400 días/);
    assert.throws(() => i.validarFechaEnPeriodo('sem2', '2026-12-20'), (e) => e.campo === 'fecha');
    assert.doesNotThrow(() => i.validarFechaEnPeriodo('sem2', '2026-11-20'));
    assert.equal(i.periodoVigente('2026-11-20').id, 'sem2');
  });

  it('valida aulas y protege programas con asignaturas al eliminar', () => {
    const i = crear();
    assert.throws(() => i.agregarAula({ id: 'x', nombre: 'aula 200', capacidad: 10 }), (e) => e.campo === 'nombre');
    assert.throws(() => i.agregarAula({ id: 'x', nombre: 'Auditorio', capacidad: 0 }), (e) => e.campo === 'capacidad');
    assert.throws(() => i.eliminar('programa', 'sis'), ErrorReglaNegocio);
    assert.equal(i.eliminar('aula', 'a200').nombre, 'Aula 200');
    assert.throws(() => i.eliminar('aula', 'a200'), ErrorNoEncontrado);
  });
});

describe('Curso: cupo y horario', () => {
  it('valida cupo y paralelo', () => {
    assert.throws(() => new Curso(datosCursoUniversitario({ cupo: 0 })), (e) => e.campo === 'cupo');
    assert.throws(() => new Curso(datosCursoUniversitario({ paralelo: 'grupo largo' })), (e) => e.campo === 'paralelo');
    assert.equal(new Curso(datosCursoUniversitario({ paralelo: 'sb' })).paralelo, 'SB');
  });

  it('no permite bloques propios superpuestos y ordena el horario', () => {
    const c = new Curso(datosCursoUniversitario());
    assert.throws(() => c.agregarBloque(new BloqueHorario({ dia: 1, inicio: '09:00', fin: '10:00' })), ErrorValidacion);
    c.agregarBloque(new BloqueHorario({ dia: 2, inicio: '07:00', fin: '08:00' }));
    assert.deepEqual(c.horario.map((b) => b.dia), [1, 2, 3]);
    assert.ok(c.tieneClaseEl(2) && !c.tieneClaseEl(5));
    c.quitarBloque({ dia: 2, inicio: '07:00' });
    assert.throws(() => c.quitarBloque({ dia: 2, inicio: '07:00' }), ErrorNoEncontrado);
    assert.ok(c.usaAula('lab') && !c.usaAula('a200'));
  });
});

describe('Servicio de dominio: DetectorChoques', () => {
  const otro = new Curso(datosCursoUniversitario({ id: 'bd', nombre: 'Base de Datos', docente: 'Lic. Carlos', aulaId: 'a200', horario: [{ dia: 1, inicio: '08:00', fin: '09:30', aulaId: 'a200' }] }));

  it('detecta choque de aula', () => {
    const nuevo = new BloqueHorario({ dia: 1, inicio: '09:00', fin: '10:00', aulaId: 'a200' });
    const [choque] = detectarChoques(nuevo, { cursoId: 'x', docente: 'Otra Persona' }, [otro]);
    assert.equal(choque.tipo, 'aula');
    assert.equal(describirChoque(choque, 'Aula 200'), 'Aula 200 ya está ocupada el Lunes 08:00–09:30 por "Base de Datos".');
  });

  it('detecta choque de docente aunque sea otra aula (ignora tildes y mayúsculas)', () => {
    const nuevo = new BloqueHorario({ dia: 1, inicio: '08:30', fin: '09:00', aulaId: 'lab' });
    const [choque] = detectarChoques(nuevo, { cursoId: 'x', docente: 'LIC. CARLOS' }, [otro]);
    assert.equal(choque.tipo, 'docente');
    assert.match(describirChoque(choque), /El docente ya dicta "Base de Datos"/);
  });

  it('no reporta el propio curso ni horarios contiguos', () => {
    assert.deepEqual(detectarChoques(new BloqueHorario({ dia: 1, inicio: '08:00', fin: '09:30', aulaId: 'a200' }), { cursoId: 'bd', docente: 'Lic. Carlos' }, [otro]), []);
    assert.deepEqual(detectarChoques(new BloqueHorario({ dia: 1, inicio: '09:30', fin: '11:00', aulaId: 'a200' }), { cursoId: 'x', docente: 'Lic. Carlos' }, [otro]), []);
  });
});
