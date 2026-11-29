import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { ListarCursosConResumen } from '../../src/application/casos-de-uso/ListarCursosConResumen.js';
import { AgregarEstudiante } from '../../src/application/casos-de-uso/AgregarEstudiante.js';
import { EliminarEstudiante } from '../../src/application/casos-de-uso/EliminarEstudiante.js';
import { GenerarReporteCurso } from '../../src/application/casos-de-uso/GenerarReporteCurso.js';
import { ExportarReporteCsv, aCsv } from '../../src/application/casos-de-uso/ExportarReporteCsv.js';
import { Curso } from '../../src/domain/entidades/Curso.js';
import { ErrorNoEncontrado, ErrorValidacion } from '../../src/domain/errores.js';
import { Institucion } from '../../src/domain/entidades/Institucion.js';
import { crearEntorno, crearEntornoUniversitario, datosCurso, datosUniversidad, sesionCerrada } from '../dobles/index.js';

async function entornoConHistorial() {
  const entorno = crearEntorno({
    instituciones: [new Institucion(datosUniversidad())],
    cursos: [
      new Curso({ ...datosCurso(), institucionId: 'uni' }),
      new Curso({ id: 'bd', institucionId: 'uni', nombre: 'Base de Datos', docente: 'Lic. Carlos', estudiantes: [{ id: 'b1', nombre: 'Juan Roca', edad: 23 }] }),
    ],
  });
  const s = entorno.sesionRepositorio;
  await s.guardar(sesionCerrada('2026-11-18', ['presente', 'ausente', 'presente']));
  await s.guardar(sesionCerrada('2026-11-19', ['presente', 'ausente', 'licencia']));
  await s.guardar(sesionCerrada('2026-11-20', ['tardanza', 'presente', 'presente']));
  return entorno;
}

describe('Caso de uso: ListarCursosConResumen', () => {
  it('calcula KPIs globales y alertas ordenadas por criticidad', async () => {
    const r = await new ListarCursosConResumen(await entornoConHistorial()).ejecutar({ institucionId: 'uni' });
    assert.equal(r.global.totalCursos, 2);
    assert.equal(r.global.totalEstudiantes, 4);
    assert.equal(r.global.sesionesRegistradas, 3);
    assert.equal(r.global.estudiantesEnRiesgo, 1);
    assert.equal(r.alertas[0].nombre, 'Luis Canaviri');
    assert.equal(r.alertas[0].porcentaje, 33.3);
    const poo = r.cursos.find((c) => c.id === 'poo');
    assert.equal(poo.ultimaSesion, '2026-11-20');
    // promedio global = promedio de cursos con datos (bd no tiene sesiones)
    assert.equal(r.global.porcentajePromedio, poo.porcentajePromedio);
  });

  it('funciona sin cursos ni sesiones', async () => {
    const r = await new ListarCursosConResumen(crearEntorno({ cursos: [], instituciones: [new Institucion(datosUniversidad())] })).ejecutar({ institucionId: 'uni' });
    assert.equal(r.global.totalCursos, 0);
    assert.equal(r.global.porcentajePromedio, null);
    assert.deepEqual(r.alertas, []);
  });
});

describe('Casos de uso: AgregarEstudiante / EliminarEstudiante', () => {
  let entorno;
  beforeEach(() => { entorno = crearEntorno(); });

  it('inscribe con un id generado por el puerto GeneradorId y persiste', async () => {
    const dto = await new AgregarEstudiante(entorno).ejecutar({ cursoId: 'poo', nombre: ' Valeria  Méndez ', edad: '21' });
    assert.deepEqual(dto, { id: 'nuevo-1', nombre: 'Valeria Méndez', edad: 21, avatar: null });
    assert.equal((await entorno.cursoRepositorio.obtenerPorId('poo')).totalEstudiantes, 4);
  });

  it('propaga errores de validación sin persistir', async () => {
    const agregar = new AgregarEstudiante(entorno);
    await assert.rejects(agregar.ejecutar({ cursoId: 'poo', nombre: 'Ana Rivera', edad: 20 }), (e) => e.campo === 'nombre');
    await assert.rejects(agregar.ejecutar({ cursoId: 'poo', nombre: 'Nombre Valido', edad: 2 }), (e) => e.campo === 'edad');
    await assert.rejects(agregar.ejecutar({ cursoId: 'x', nombre: 'Nombre Valido', edad: 20 }), ErrorNoEncontrado);
    assert.equal(entorno.cursoRepositorio.guardados, 0);
  });

  it('aplica el rango de edad según el tipo de institución', async () => {
    const uni = crearEntornoUniversitario();
    await new EliminarEstudiante(uni).ejecutar({ cursoId: 'poo', estudianteId: 'e3' });
    await assert.rejects(
      new AgregarEstudiante(uni).ejecutar({ cursoId: 'poo', nombre: 'Niño Pequeño', edad: 9 }),
      (e) => e.campo === 'edad' && /universidad/.test(e.message),
    );
    const dto = await new AgregarEstudiante(uni).ejecutar({ cursoId: 'poo', nombre: 'Adulta Mayor', edad: 45 });
    assert.equal(dto.edad, 45);
  });

  it('respeta el cupo del curso', async () => {
    const uni = crearEntornoUniversitario(); // cupo 3, ya tiene 3
    await assert.rejects(new AgregarEstudiante(uni).ejecutar({ cursoId: 'poo', nombre: 'Cuarto Alumno', edad: 20 }), /cupo máximo de 3/);
  });

  it('da de baja a un estudiante', async () => {
    const dto = await new EliminarEstudiante(entorno).ejecutar({ cursoId: 'poo', estudianteId: 'e2' });
    assert.equal(dto.nombre, 'Luis Canaviri');
    assert.equal((await entorno.cursoRepositorio.obtenerPorId('poo')).tieneEstudiante('e2'), false);
    await assert.rejects(new EliminarEstudiante(entorno).ejecutar({ cursoId: 'poo', estudianteId: 'e2' }), ErrorNoEncontrado);
  });
});

describe('Caso de uso: GenerarReporteCurso', () => {
  it('ordena a los estudiantes del más crítico al mejor y lista sesiones recientes primero', async () => {
    const r = await new GenerarReporteCurso(await entornoConHistorial()).ejecutar({ cursoId: 'poo' });
    assert.deepEqual(r.estudiantes.map((e) => [e.nombre, e.porcentaje]), [
      ['Luis Canaviri', 33.3],
      ['Ana Rivera', 100],
      ['José Chávez', 100],
    ]);
    assert.equal(r.resumen.estudiantesEnRiesgo, 1);
    assert.equal(r.resumen.mejorAsistencia.nombre, 'José Chávez');
    assert.deepEqual(r.sesiones.map((s) => s.fecha), ['2026-11-20', '2026-11-19', '2026-11-18']);
    assert.equal(r.sesiones[1].porcentaje, 50);
  });

  it('pone al final a quienes no tienen datos', async () => {
    const entorno = await entornoConHistorial();
    await new AgregarEstudiante(entorno).ejecutar({ cursoId: 'poo', nombre: 'Recien Llegado', edad: 20 });
    const r = await new GenerarReporteCurso(entorno).ejecutar({ cursoId: 'poo' });
    assert.equal(r.estudiantes.at(-1).nombre, 'Recien Llegado');
    assert.equal(r.estudiantes.at(-1).porcentaje, null);
  });
});

describe('Caso de uso: ExportarReporteCsv', () => {
  it('genera un CSV compatible con Excel y lo entrega por el puerto de descarga', async () => {
    const entorno = await entornoConHistorial();
    const exportar = new ExportarReporteCsv({ ...entorno, generarReporteCurso: new GenerarReporteCurso(entorno) });
    const r = await exportar.ejecutar({ cursoId: 'poo' });
    assert.deepEqual(r, { nombreArchivo: 'asistencia-poo-2026-11-20.csv', totalFilas: 3 });
    const [archivo] = entorno.servicioDescarga.archivos;
    assert.equal(archivo.tipoMime, 'text/csv;charset=utf-8');
    assert.ok(archivo.contenido.startsWith('﻿Estudiante;Edad;'));
    assert.match(archivo.contenido, /Luis Canaviri;21;3;1;0;2;0;33,3;En riesgo/);
  });

  it('aCsv escapa comillas, separadores y saltos de línea', () => {
    assert.equal(aCsv([['a;b', 'di "hola"', 'x\ny', null, 5]]), '"a;b";"di ""hola""";"x\ny";;5');
  });

  it('falla si el curso no existe', async () => {
    const entorno = crearEntorno();
    const exportar = new ExportarReporteCsv({ ...entorno, generarReporteCurso: new GenerarReporteCurso(entorno) });
    await assert.rejects(exportar.ejecutar({ cursoId: 'nada' }), ErrorNoEncontrado);
    assert.equal(entorno.servicioDescarga.archivos.length, 0);
  });
});

describe('Errores de dominio', () => {
  it('ErrorValidacion conserva campo y detalles', () => {
    const e = new ErrorValidacion('mal', 'edad', { x: 1 });
    assert.equal(e.name, 'ErrorValidacion');
    assert.equal(e.campo, 'edad');
    assert.deepEqual(e.detalles, { x: 1 });
    assert.ok(e instanceof Error);
  });
});
