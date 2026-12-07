import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  ObtenerUniversidad, ActualizarReglamento, ListarEstudiantes, RegistrarEstudiante, ListarDocentes, RegistrarDocente,
  ObtenerCurso, CrearCurso, AgregarBloqueHorario, QuitarBloqueHorario, InscribirEstudiante, RetirarInscripcion,
  ObtenerEstructura, AgregarElementoEstructura, EliminarElementoEstructura,
} from '../../src/application/casos-de-uso/administracion.js';
import { ErrorReglaNegocio, ErrorValidacion } from '../../src/domain/errores.js';
import { crearEntorno } from '../dobles/index.js';

describe('Administración: universidad, padrón y plantel', () => {
  let d;
  beforeEach(async () => { d = await crearEntorno(); });

  it('expone la universidad con su periodo vigente y reglamento', async () => {
    const u = await new ObtenerUniversidad(d).ejecutar();
    assert.equal(u.nombre, 'Universidad de Prueba');
    assert.equal(u.periodoVigente.id, 'sem');
    assert.equal(u.politica.umbralExamen, 80);
  });

  it('actualiza el reglamento y la firma de coordinación, y lo persiste', async () => {
    await new ActualizarReglamento(d).ejecutar({ umbralExamen: 75, umbralExcepcion: 60, coordinacion: 'MSc. Rosa Arteaga' });
    const u = await new ObtenerUniversidad(d).ejecutar();
    assert.equal(u.politica.umbralExamen, 75);
    assert.equal(u.coordinacion, 'MSc. Rosa Arteaga');
    await assert.rejects(new ActualizarReglamento(d).ejecutar({ umbralExcepcion: 90 }), (e) => e.campo === 'umbralExcepcion');
  });

  it('busca estudiantes sin importar tildes ni mayúsculas', async () => {
    const r = await new ListarEstudiantes(d).ejecutar({ busqueda: 'CHAVEZ' });
    assert.deepEqual(r.map((e) => [e.nombre, e.inscripcionesActivas, e.carrera]), [['Chávez Lino, José', 1, 'Ingeniería de Sistemas']]);
    assert.equal((await new ListarEstudiantes(d).ejecutar({ busqueda: '25004' })).length, 1);
  });

  it('registra estudiantes con código único', async () => {
    const nuevo = await new RegistrarEstudiante(d).ejecutar({ codigo: 'up-25010', apellidos: 'Áñez Soria', nombres: 'Diego', carreraId: 'sis' });
    assert.equal(nuevo.codigo, 'UP-25010');
    await assert.rejects(new RegistrarEstudiante(d).ejecutar({ codigo: 'UP-25001', apellidos: 'Otro Apellido', nombres: 'Otro' }), /ya pertenece/);
    await assert.rejects(new RegistrarEstudiante(d).ejecutar({ codigo: 'UP-25011', apellidos: 'Paz', nombres: 'Eva', carreraId: 'medicina' }), /No existe la carrera/);
  });

  it('registra docentes sin duplicar y lista sus cursos', async () => {
    await assert.rejects(new RegistrarDocente(d).ejecutar({ titulo: 'MSc.', nombres: 'juan', apellidos: 'VARGAS' }), /Ya existe/);
    await new RegistrarDocente(d).ejecutar({ titulo: 'Dr.', nombres: 'Raúl', apellidos: 'Aguilera' });
    const lista = await new ListarDocentes(d).ejecutar();
    assert.deepEqual(lista.map((x) => [x.apellidos, x.cursos]), [['Aguilera', []], ['Suárez', ['INF-310 SA']], ['Vargas', ['INF-210 SA']]]);
  });
});

describe('Administración: cursos, horarios e inscripciones', () => {
  let d;
  beforeEach(async () => { d = await crearEntorno(); });
  const crearIs = (cambios = {}) => new CrearCurso(d).ejecutar({ materiaId: 'inf320', periodoId: 'sem', grupo: 'sa', docenteId: 'doc2', aulaId: 'a200', ...cambios });

  it('crea un curso con el cupo del aula y sin grupos repetidos', async () => {
    const c = await crearIs({ cupo: '' });
    assert.deepEqual([c.sigla, c.grupo, c.cupo, c.aula.nombre, c.docente.nombre], ['INF-320', 'SA', 40, 'Aula 200', 'Ing. María Suárez']);
    await assert.rejects(crearIs(), /Ya existe INF-320 grupo SA/);
    await assert.rejects(crearIs({ grupo: 'SB', aulaId: 'lab', cupo: 10 }), /supera la capacidad de Laboratorio 1/);
    await assert.rejects(crearIs({ grupo: 'SC', docenteId: 'nadie' }), /No existe el docente/);
  });

  it('agrega bloques evitando choques de aula y de docente', async () => {
    const { id } = await crearIs();
    const agregar = (b) => new AgregarBloqueHorario(d).ejecutar({ cursoId: id, ...b });
    await assert.rejects(agregar({ dia: 2, inicio: '11:00', fin: '12:00' }), /Aula 200 ya está ocupada el Martes 10:00–11:30 por INF-310 SA/);
    await assert.rejects(agregar({ dia: 2, inicio: '10:30', fin: '12:00', aulaId: 'lab' }), /El docente ya dicta INF-310 SA/);
    const horario = await agregar({ dia: 4, inicio: '14:00', fin: '15:30', tipo: 'practica' });
    assert.deepEqual(horario.map((b) => [b.nombreDia, b.inicio, b.tipo, b.aula]), [['Jueves', '14:00', 'practica', 'Aula 200']]);
    assert.equal((await new QuitarBloqueHorario(d).ejecutar({ cursoId: id, dia: 4, inicio: '14:00' })).length, 0);
  });

  it('no agrega un bloque que cruce el horario de sus estudiantes ni exceda el aula', async () => {
    await assert.rejects(
      new AgregarBloqueHorario(d).ejecutar({ cursoId: 'bd', dia: 3, inicio: '08:00', fin: '09:00' }),
      /1 estudiante\(s\) inscrito\(s\) tendrían un cruce/,
    );
    await new InscribirEstudiante(d).ejecutar({ cursoId: 'bd', estudianteId: 'e2' });
    const box = await new AgregarElementoEstructura(d).ejecutar({ tipo: 'aula', datos: { nombre: 'Box 1', capacidad: 1 } });
    await assert.rejects(
      new AgregarBloqueHorario(d).ejecutar({ cursoId: 'bd', dia: 4, inicio: '08:00', fin: '09:00', aulaId: box.id }),
      /Box 1 tiene capacidad para 1 y el curso tiene 2 inscritos/,
    );
  });

  it('inscribe respetando cupo, duplicados, misma materia y cruces', async () => {
    const inscribir = (cursoId, estudianteId) => new InscribirEstudiante(d).ejecutar({ cursoId, estudianteId });
    await assert.rejects(inscribir('poo', 'e1'), /ya está inscrito/);
    await assert.rejects(inscribir('poo', 'e4'), /cupo de 3/);

    const otroGrupo = await crearIs({ materiaId: 'inf210', grupo: 'SB' });
    await assert.rejects(inscribir(otroGrupo.id, 'e1'), /Ya cursa INF-210 en el grupo SA/);

    const is = await crearIs();
    await new AgregarBloqueHorario(d).ejecutar({ cursoId: is.id, dia: 1, inicio: '09:00', fin: '10:00' });
    await assert.rejects(inscribir(is.id, 'e1'), /Cruce de horario con INF-210 SA \(Lunes 08:00–09:30\)/);
    assert.equal((await inscribir(is.id, 'e4')).estudiante.codigo, 'UP-25004');
  });

  it('retirar libera el cupo y queda en el historial del curso', async () => {
    const curso = await new ObtenerCurso(d).ejecutar({ cursoId: 'poo' });
    const jose = curso.inscritos.find((i) => i.id === 'e3');
    assert.deepEqual(await new RetirarInscripcion(d).ejecutar({ inscripcionId: jose.inscripcionId }), { id: 'poo:e3', retiradaEn: '2026-11-20' });
    await assert.rejects(new RetirarInscripcion(d).ejecutar({ inscripcionId: jose.inscripcionId }), ErrorReglaNegocio);
    await new InscribirEstudiante(d).ejecutar({ cursoId: 'poo', estudianteId: 'e4' });
    const despues = await new ObtenerCurso(d).ejecutar({ cursoId: 'poo' });
    assert.equal(despues.activos, 3);
    assert.equal(despues.inscritos.length, 4);
  });
});

describe('Administración: estructura académica', () => {
  let d;
  beforeEach(async () => { d = await crearEntorno(); });

  it('resume carreras, materias, periodos y aulas con su uso', async () => {
    const e = await new ObtenerEstructura(d).ejecutar();
    assert.deepEqual(e.carreras.map((c) => [c.nombre, c.materias, c.estudiantes]), [['Ingeniería de Sistemas', 3, 4]]);
    assert.deepEqual(e.aulas.map((a) => [a.nombre, a.cursos]), [['Laboratorio 1', 1], ['Aula 200', 1]]);
    assert.equal(e.periodos[0].vigente, true);
  });

  it('agrega elementos validados por el dominio', async () => {
    const m = await new AgregarElementoEstructura(d).ejecutar({ tipo: 'materia', datos: { carreraId: 'sis', semestre: 1, sigla: 'MAT-101', nombre: 'Cálculo I' } });
    assert.equal(m.id, 'nuevo-1');
    await assert.rejects(new AgregarElementoEstructura(d).ejecutar({ tipo: 'materia', datos: { semestre: 1, sigla: 'MAT-102', nombre: 'X' } }), /Selecciona la carrera/);
    await assert.rejects(new AgregarElementoEstructura(d).ejecutar({ tipo: 'sede', datos: {} }), ErrorValidacion);
  });

  it('no elimina lo que está en uso', async () => {
    const eliminar = (tipo, id) => new EliminarElementoEstructura(d).ejecutar({ tipo, id });
    await assert.rejects(eliminar('aula', 'lab'), /lo usan 1 curso/);
    await assert.rejects(eliminar('materia', 'inf210'), /lo usan 1 curso/);
    await assert.rejects(eliminar('carrera', 'sis'), /hay estudiantes registrados/);
    assert.equal((await eliminar('materia', 'inf320')).sigla, 'INF-320');
  });
});
