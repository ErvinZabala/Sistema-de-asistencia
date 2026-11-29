import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ListarInstituciones, CrearInstitucion, ActualizarPolitica } from '../../src/application/casos-de-uso/GestionInstituciones.js';
import { ObtenerEstructura, AgregarElementoEstructura, EliminarElementoEstructura } from '../../src/application/casos-de-uso/GestionEstructura.js';
import { CrearCurso, EliminarCurso } from '../../src/application/casos-de-uso/GestionCursos.js';
import { AgregarBloqueHorario, QuitarBloqueHorario, ObtenerHorario } from '../../src/application/casos-de-uso/GestionHorarios.js';
import { ListarCursosConResumen } from '../../src/application/casos-de-uso/ListarCursosConResumen.js';
import { ObtenerSesionAsistencia } from '../../src/application/casos-de-uso/ObtenerSesionAsistencia.js';
import { GuardarAsistencia } from '../../src/application/casos-de-uso/GuardarAsistencia.js';
import { GenerarReporteCurso } from '../../src/application/casos-de-uso/GenerarReporteCurso.js';
import { ErrorNoEncontrado, ErrorReglaNegocio, ErrorValidacion } from '../../src/domain/errores.js';
import { crearEntorno, crearEntornoUniversitario, sesionCerrada } from '../dobles/index.js';

describe('Casos de uso: instituciones', () => {
  it('crea instituciones a partir de la plantilla y las lista con su vocabulario', async () => {
    const entorno = crearEntorno({ cursos: [] });
    const colegio = await new CrearInstitucion(entorno).ejecutar({ nombre: 'Colegio Nuevo Horizonte', tipo: 'colegio' });
    assert.equal(colegio.etiquetas.curso, 'Paralelo');
    assert.equal(colegio.requiereAsignatura, false);
    await assert.rejects(new CrearInstitucion(entorno).ejecutar({ nombre: 'colegio nuevo horizonte', tipo: 'colegio' }), (e) => e.campo === 'nombre');
    await assert.rejects(new CrearInstitucion(entorno).ejecutar({ nombre: 'Instituto', tipo: 'academia' }), (e) => e.campo === 'tipo');
    const lista = await new ListarInstituciones(entorno).ejecutar();
    assert.deepEqual(lista.map((i) => [i.nombre, i.totalCursos]), [['Colegio Nuevo Horizonte', 0]]);
  });

  it('actualiza la política y las estadísticas la respetan', async () => {
    const entorno = crearEntornoUniversitario();
    await entorno.sesionRepositorio.guardar(sesionCerrada('2026-11-16', ['tardanza', 'presente', 'presente']));
    await entorno.sesionRepositorio.guardar(sesionCerrada('2026-11-18', ['tardanza', 'presente', 'presente']));
    const antes = await new GenerarReporteCurso(entorno).ejecutar({ cursoId: 'poo' });
    assert.equal(antes.estudiantes.find((e) => e.id === 'e1').porcentaje, 100);

    await new ActualizarPolitica(entorno).ejecutar({ institucionId: 'uni', tardanzaCuentaComoAsistencia: false, umbralRiesgo: 90 });
    const despues = await new GenerarReporteCurso(entorno).ejecutar({ cursoId: 'poo' });
    const e1 = despues.estudiantes.find((e) => e.id === 'e1');
    assert.deepEqual([e1.porcentaje, e1.enRiesgo, despues.umbralRiesgo], [0, true, 90]);
    await assert.rejects(new ActualizarPolitica(entorno).ejecutar({ institucionId: 'uni', umbralRiesgo: 20 }), (e) => e.campo === 'umbralRiesgo');
  });
});

describe('Casos de uso: estructura académica', () => {
  it('describe la estructura con conteos de uso', async () => {
    const e = await new ObtenerEstructura(crearEntornoUniversitario()).ejecutar({ institucionId: 'uni' });
    assert.equal(e.institucion.etiquetas.programas, 'Carreras');
    assert.equal(e.programas[0].asignaturas, 2);
    assert.equal(e.asignaturas.find((a) => a.id === 'inf-210').cursos, 1);
    assert.equal(e.aulas.find((a) => a.id === 'lab').cursos, 1);
    assert.equal(e.periodoVigenteId, 'sem2');
    assert.equal(e.cursos[0].etapa, 'Semestre 3');
  });

  it('agrega elementos con id generado y propaga validaciones', async () => {
    const entorno = crearEntornoUniversitario();
    const agregar = new AgregarElementoEstructura(entorno);
    const aula = await agregar.ejecutar({ institucionId: 'uni', tipo: 'aula', datos: { nombre: 'Auditorio', capacidad: '120' } });
    assert.deepEqual([aula.id, aula.capacidad], ['nuevo-1', 120]);
    await assert.rejects(agregar.ejecutar({ institucionId: 'uni', tipo: 'asignatura', datos: { etapa: 1, nombre: 'Física' } }), (e) => e.campo === 'programaId');
    await assert.rejects(agregar.ejecutar({ institucionId: 'uni', tipo: 'edificio', datos: {} }), (e) => e.campo === 'tipo');
    await assert.rejects(agregar.ejecutar({ institucionId: 'nada', tipo: 'aula', datos: {} }), ErrorNoEncontrado);
  });

  it('no elimina lo que está en uso por un curso', async () => {
    const entorno = crearEntornoUniversitario();
    const eliminar = new EliminarElementoEstructura(entorno);
    await assert.rejects(eliminar.ejecutar({ institucionId: 'uni', tipo: 'aula', id: 'lab' }), /lo usan 1 grupos/);
    await assert.rejects(eliminar.ejecutar({ institucionId: 'uni', tipo: 'periodo', id: 'sem2' }), ErrorReglaNegocio);
    assert.equal((await eliminar.ejecutar({ institucionId: 'uni', tipo: 'asignatura', id: 'inf-310' })).nombre, 'Base de Datos');
  });
});

describe('Casos de uso: cursos', () => {
  it('universidad: crea un grupo deduciendo carrera y semestre desde la materia', async () => {
    const entorno = crearEntornoUniversitario();
    const dto = await new CrearCurso(entorno).ejecutar({
      institucionId: 'uni', asignaturaId: 'inf-310', periodoId: 'sem2', paralelo: 'sb', docente: 'Ing. Rosa Ibáñez', aulaId: 'a200',
    });
    assert.deepEqual([dto.nombre, dto.paralelo, dto.etapa, dto.cupo, dto.asignatura.sigla], ['Base de Datos', 'SB', 'Semestre 5', 40, 'INF-310']);
  });

  it('valida coherencia: materia obligatoria, cupo vs aula y duplicados', async () => {
    const entorno = crearEntornoUniversitario();
    const crear = new CrearCurso(entorno);
    const base = { institucionId: 'uni', periodoId: 'sem2', paralelo: 'SA', docente: 'Ing. Rosa Ibáñez' };
    await assert.rejects(crear.ejecutar({ ...base, programaId: 'sis', etapa: 3 }), (e) => e.campo === 'asignaturaId');
    await assert.rejects(crear.ejecutar({ ...base, asignaturaId: 'inf-310', aulaId: 'lab', cupo: 10 }), /supera la capacidad de Laboratorio 1/);
    await assert.rejects(crear.ejecutar({ ...base, asignaturaId: 'inf-210' }), (e) => e.campo === 'paralelo' && /Ya existe/.test(e.message));
    await assert.rejects(crear.ejecutar({ ...base, asignaturaId: 'inf-210', programaId: 'sis', etapa: 4 }), (e) => e.campo === 'asignaturaId');
    await assert.rejects(crear.ejecutar({ ...base, asignaturaId: 'inf-310', periodoId: null }), (e) => e.campo === 'periodoId');
  });

  it('colegio: crea un paralelo por año de escolaridad sin materia', async () => {
    const entorno = crearEntorno({ cursos: [] });
    const { id } = await new CrearInstitucion(entorno).ejecutar({ nombre: 'Colegio Demo', tipo: 'colegio' });
    const agregar = new AgregarElementoEstructura(entorno);
    const nivel = await agregar.ejecutar({ institucionId: id, tipo: 'programa', datos: { nombre: 'Secundaria', etapas: 6 } });
    const gestion = await agregar.ejecutar({ institucionId: id, tipo: 'periodo', datos: { nombre: 'Gestión 2026', inicio: '2026-02-02', fin: '2026-12-04' } });
    const dto = await new CrearCurso(entorno).ejecutar({ institucionId: id, programaId: nivel.id, etapa: '3', periodoId: gestion.id, paralelo: 'b', docente: 'Prof. Luis Ortiz' });
    assert.equal(dto.nombre, '3.º de Secundaria "B"');
    assert.equal(dto.etiquetaCurso, 'Paralelo');
    await assert.rejects(
      new CrearCurso(entorno).ejecutar({ institucionId: id, programaId: nivel.id, etapa: 7, periodoId: gestion.id, paralelo: 'A', docente: 'Prof. Luis Ortiz' }),
      (e) => e.campo === 'etapa',
    );
  });

  it('no elimina un curso con asistencia registrada', async () => {
    const entorno = crearEntornoUniversitario();
    await entorno.sesionRepositorio.guardar(sesionCerrada('2026-11-16', ['presente', 'presente', 'presente']));
    await assert.rejects(new EliminarCurso(entorno).ejecutar({ cursoId: 'poo' }), /1 clase\(s\)/);
    const vacio = await new CrearCurso(entorno).ejecutar({ institucionId: 'uni', asignaturaId: 'inf-310', periodoId: 'sem2', paralelo: 'X', docente: 'Ing. Rosa Ibáñez' });
    await new EliminarCurso(entorno).ejecutar({ cursoId: vacio.id });
    assert.equal(await entorno.cursoRepositorio.obtenerPorId(vacio.id), null);
  });
});

describe('Casos de uso: horarios', () => {
  async function conSegundoCurso() {
    const entorno = crearEntornoUniversitario();
    await new CrearCurso(entorno).ejecutar({ institucionId: 'uni', asignaturaId: 'inf-310', periodoId: 'sem2', paralelo: 'SA', docente: 'Lic. Juan', aulaId: 'a200' });
    return entorno; // el nuevo curso tiene id 'nuevo-1'
  }

  it('agrega un bloque libre y lo devuelve con el nombre del aula', async () => {
    const entorno = await conSegundoCurso();
    const horario = await new AgregarBloqueHorario(entorno).ejecutar({ cursoId: 'nuevo-1', dia: 2, inicio: '10:00', fin: '11:30' });
    assert.deepEqual(horario.map((b) => [b.nombreDia, b.inicio, b.aula]), [['Martes', '10:00', 'Aula 200']]);
  });

  it('rechaza choques de aula y de docente con el detalle', async () => {
    const entorno = await conSegundoCurso();
    const agregar = new AgregarBloqueHorario(entorno);
    await assert.rejects(
      agregar.ejecutar({ cursoId: 'nuevo-1', dia: 1, inicio: '09:00', fin: '10:00', aulaId: 'lab' }),
      (e) => e instanceof ErrorReglaNegocio && e.detalles.choques.map((c) => c.tipo).join() === 'aula,docente',
    );
    // mismo docente (Lic. Juan) a la misma hora en otra aula
    await assert.rejects(agregar.ejecutar({ cursoId: 'nuevo-1', dia: 3, inicio: '08:30', fin: '09:00' }), /El docente ya dicta/);
  });

  it('rechaza un aula sin capacidad para los inscritos y quita bloques', async () => {
    const entorno = crearEntornoUniversitario();
    await new AgregarElementoEstructura(entorno).ejecutar({ institucionId: 'uni', tipo: 'aula', datos: { nombre: 'Box', capacidad: 2 } });
    await assert.rejects(new AgregarBloqueHorario(entorno).ejecutar({ cursoId: 'poo', dia: 5, inicio: '08:00', fin: '09:00', aulaId: 'nuevo-1' }), /capacidad para 2/);
    const restante = await new QuitarBloqueHorario(entorno).ejecutar({ cursoId: 'poo', dia: 1, inicio: '08:00' });
    assert.equal(restante.length, 1);
  });

  it('arma el horario semanal del periodo vigente', async () => {
    const h = await new ObtenerHorario(await conSegundoCurso()).ejecutar({ institucionId: 'uni' });
    assert.equal(h.periodo.id, 'sem2');
    assert.equal(h.bloques.length, 2);
    assert.deepEqual([h.desde, h.hasta, h.dias.length, h.hoyDia], ['08:00', '10:00', 5, 5]);
    assert.deepEqual(h.cursosSinHorario.map((c) => c.id), ['nuevo-1']);
  });
});

describe('Asistencia dentro de la estructura', () => {
  it('el panel muestra solo los cursos de la institución y las clases de hoy', async () => {
    const entorno = crearEntornoUniversitario({ hoy: '2026-11-18' }); // miércoles
    const panel = await new ListarCursosConResumen(entorno).ejecutar({ institucionId: 'uni' });
    assert.deepEqual(panel.clasesDeHoy.map((c) => [c.curso, c.inicio, c.aula, c.registrada]), [['Programación Orientada a Objetos', '08:00', 'Laboratorio 1', false]]);
    assert.equal(panel.cursos[0].programa, 'Ingeniería de Sistemas');
  });

  it('sin fecha abre el último día con clase según el horario', async () => {
    const vista = await new ObtenerSesionAsistencia(crearEntornoUniversitario()).ejecutar({ cursoId: 'poo' }); // hoy viernes
    assert.equal(vista.fecha, '2026-11-18'); // miércoles
    assert.equal(vista.hayClase, true);
    assert.deepEqual([vista.fechaMinima, vista.fechaMaxima], ['2026-08-03', '2026-11-20']);
  });

  it('no registra asistencia fuera del periodo académico', async () => {
    const entorno = crearEntornoUniversitario();
    await assert.rejects(new ObtenerSesionAsistencia(entorno).ejecutar({ cursoId: 'poo', fecha: '2026-07-01' }), (e) => e.campo === 'fecha');
    await assert.rejects(
      new GuardarAsistencia(entorno).ejecutar({ cursoId: 'poo', fecha: '2026-07-01', registros: [{ estudianteId: 'e1', estado: 'presente' }] }),
      (e) => e instanceof ErrorValidacion && /fuera del periodo/.test(e.message),
    );
  });
});
