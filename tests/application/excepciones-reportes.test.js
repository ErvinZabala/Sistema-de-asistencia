import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { RegistrarExcepcion, ResolverExcepcion, ListarExcepciones } from '../../src/application/casos-de-uso/excepciones.js';
import { ReporteHabilitados, ReporteConsolidado, ConstanciaEstudiante, ExportarReporte, aCsv } from '../../src/application/casos-de-uso/reportes.js';
import { EnviarPlanilla } from '../../src/application/casos-de-uso/planillas.js';
import { ObtenerUniversidad } from '../../src/application/casos-de-uso/administracion.js';
import { crearEntorno, registrarClase, CLASES_POO_NOV, esViernes } from '../dobles/index.js';

const COORDINACION = 'Lic. Ana Pérez';

/** e1 100 %, e2 77,8 % (requiere excepción), e3 66,7 % (inhabilitada). */
async function registrarNoviembre(d) {
  for (const [i, f] of CLASES_POO_NOV.entries()) {
    await registrarClase(d, 'poo', f, '08:00', {
      e1: 'presente',
      e2: i === 1 || i === 4 ? 'ausente' : 'presente',
      e3: i < 3 ? 'ausente' : 'presente',
    }, esViernes(f) ? 'practica' : 'teoria');
  }
}

const solicitar = (d, estudianteId, cambios = {}) => new RegistrarExcepcion(d).ejecutar({
  cursoId: 'poo', estudianteId, motivo: 'Internación por apendicitis', respaldo: 'Certificado médico', ...cambios,
});

describe('Excepciones para el examen final', () => {
  let d;
  beforeEach(async () => { d = await crearEntorno(); await registrarNoviembre(d); });

  it('solo se admite entre el mínimo con excepción y el mínimo para el examen', async () => {
    assert.deepEqual(await solicitar(d, 'e2'), { id: 'nuevo-1', estado: 'pendiente' });
    await assert.rejects(solicitar(d, 'e1'), /entre 70 % y 80 % \(tiene 100 %\)/);
    await assert.rejects(solicitar(d, 'e3'), /tiene 66.7 %/);
    await assert.rejects(solicitar(d, 'e4'), /no está inscrito/);
  });

  it('no duplica una solicitud pendiente, pero sí permite volver a pedir tras un rechazo', async () => {
    const { id } = await solicitar(d, 'e2');
    await assert.rejects(solicitar(d, 'e2'), /Ya existe una solicitud/);
    await new ResolverExcepcion(d).ejecutar({ id, decision: 'rechazar', actor: COORDINACION, observacion: 'Certificado ilegible' });
    assert.equal((await solicitar(d, 'e2', { respaldo: 'Certificado legalizado' })).estado, 'pendiente');
  });

  it('al aprobarla, el estudiante queda habilitado por excepción en el reporte oficial', async () => {
    const { id } = await solicitar(d, 'e2');
    const antes = await new ReporteHabilitados(d).ejecutar({ cursoId: 'poo' });
    assert.equal(antes.filas.find((f) => f.estudiante.id === 'e2').puedeSolicitar, false); // ya tiene una pendiente
    await new ResolverExcepcion(d).ejecutar({ id, decision: 'aprobar', actor: COORDINACION });

    const r = await new ReporteHabilitados(d).ejecutar({ cursoId: 'poo' });
    assert.deepEqual(r.filas.map((f) => [f.estudiante.id, f.etiquetaSituacion]), [
      ['e2', 'Habilitado por excepción'], ['e3', 'Inhabilitado'], ['e1', 'Habilitado'],
    ]);
    assert.deepEqual(r.totales, { inscritos: 3, habilitados: 1, porExcepcion: 1, requierenExcepcion: 0, inhabilitados: 1 });
    assert.equal(r.clasesRegistradas, 9);
    assert.match(r.codigoVerificacion, /^HE-INF210SA-/);
  });

  it('la bandeja muestra primero las pendientes, con el % del estudiante', async () => {
    await solicitar(d, 'e2');
    const [fila] = await new ListarExcepciones(d).ejecutar();
    assert.equal(fila.estado, 'pendiente');
    assert.equal(fila.porcentaje, 77.8);
    assert.equal(fila.curso.sigla, 'INF-210');
    assert.equal((await new ListarExcepciones(d).ejecutar({ estado: 'aprobada' })).length, 0);
    assert.equal((await new ObtenerUniversidad(d).ejecutar()).excepcionesPendientes, 1);
  });
});

describe('Reportes oficiales', () => {
  let d;
  beforeEach(async () => { d = await crearEntorno(); await registrarNoviembre(d); });

  it('consolidado por carrera con planillas y alertas', async () => {
    await new EnviarPlanilla(d).ejecutar({ cursoId: 'poo', mes: '2026-11', actor: 'Lic. Juan Vargas' });
    const r = await new ReporteConsolidado(d).ejecutar();
    assert.deepEqual(r.meses, ['2026-08', '2026-09', '2026-10', '2026-11']);
    assert.equal(r.carreras.length, 1);
    assert.equal(r.carreras[0].inscripciones, 4);
    assert.equal(r.totales.cursos, 2);
    assert.equal(r.totales.inhabilitados, 1);
    assert.equal(r.totales.requierenExcepcion, 1);
    assert.equal(r.totales.planillasPorValidar, 1);
    assert.equal((await new ObtenerUniversidad(d).ejecutar()).planillasPorValidar, 1);
  });

  it('constancia del estudiante con todas sus materias del periodo', async () => {
    const r = await new ConstanciaEstudiante(d).ejecutar({ estudianteId: 'e1' });
    assert.equal(r.estudiante.nombre, 'Rivera Paz, Ana');
    assert.equal(r.carrera.nombre, 'Ingeniería de Sistemas');
    assert.deepEqual(r.cursos.map((c) => [c.curso.sigla, c.porcentaje, c.etiquetaSituacion]), [
      ['INF-210', 100, 'Habilitado'], ['INF-310', null, 'Sin datos'],
    ]);
    assert.match(r.codigoVerificacion, /^CA-UP25001-/);
    await assert.rejects(new ConstanciaEstudiante(d).ejecutar({ estudianteId: 'zz' }), /No existe el estudiante/);
  });

  it('exporta la planilla a CSV para Excel (BOM, ";" y comas decimales)', async () => {
    const r = await new ExportarReporte(d).ejecutar({ reporte: 'planilla', cursoId: 'poo', mes: '2026-11' });
    assert.deepEqual(r, { nombreArchivo: 'planilla-inf-210-sa-2026-11.csv', totalFilas: 3 });
    const [archivo] = d.servicioDescarga.archivos;
    assert.equal(archivo.tipoMime, 'text/csv;charset=utf-8');
    assert.ok(archivo.contenido.startsWith('﻿N.º;Código;Apellidos y nombres;2026-11-02 08:00'));
    assert.match(archivo.contenido, /\r\n1;UP-25002;Canaviri Roca, Luis;P;A;P;P;A;P;P;P;P;;;;;7;0;2;0;77,8;77,8;Requiere excepción/);
  });

  it('exporta habilitados, consolidado y constancia con la fecha en el nombre', async () => {
    const exportar = (datos) => new ExportarReporte(d).ejecutar(datos);
    assert.equal((await exportar({ reporte: 'habilitados', cursoId: 'poo' })).nombreArchivo, 'habilitados-inf-210-sa-2026-11-20.csv');
    assert.equal((await exportar({ reporte: 'consolidado' })).nombreArchivo, 'consolidado-semestre-2-2026-2026-11-20.csv');
    assert.equal((await exportar({ reporte: 'constancia', estudianteId: 'e1' })).totalFilas, 2);
    await assert.rejects(exportar({ reporte: 'boletin' }), /Reporte desconocido/);
  });

  it('aCsv escapa separadores, comillas y saltos de línea', () => {
    assert.equal(aCsv([['a;b', 'dijo "hola"', 'x\ny', null, 3]]), '"a;b";"dijo ""hola""";"x\ny";;3');
  });
});
