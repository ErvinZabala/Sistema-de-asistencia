import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ErrorReglaNegocio, ErrorValidacion } from '../../src/domain/errores.js';
import { crearContenedor } from '../../src/contenedor.js';
import { demo, HOY, RelojFijo } from '../dobles/index.js';

const DIRECCION = 'Lic. Gladys Rocha Paz';

describe('Centralizador trimestral (dirección)', () => {
  it('resume la asistencia por mes y estudiante, con observaciones de retiro', async () => {
    const { cu } = await demo();
    const c = await cu.centralizador.ejecutar({ paraleloId: 'sec6a', trimestre: 3 });
    assert.equal(c.trimestre.nombre, 'Tercer trimestre');
    assert.ok(!c.trimestre.cerrado);
    assert.deepEqual(c.meses.map((m) => m.mes), ['2026-08', '2026-09', '2026-10', '2026-11', '2026-12']);
    assert.equal(c.resumen.inscritos, 22);
    assert.ok(c.filas.some((f) => f.observacion?.startsWith('Retiro 26/10')));
    assert.match(c.codigoVerificacion, /^CT3-2026-SEC6A-/);
  });

  it('marca el ingreso a mitad de trimestre', async () => {
    const { cu } = await demo();
    const c = await cu.centralizador.ejecutar({ paraleloId: 'sec1a', trimestre: 3 });
    assert.ok(c.filas.some((f) => f.observacion?.startsWith('Ingreso')));
  });

  it('el código de verificación cambia si cambian las listas', async () => {
    const { cu } = await demo();
    const antes = (await cu.centralizador.ejecutar({ paraleloId: 'pri3a', trimestre: 3 })).codigoVerificacion;
    const l = await cu.obtenerLista.ejecutar({ paraleloId: 'pri3a' });
    await cu.guardarLista.ejecutar({ paraleloId: 'pri3a', fecha: HOY, actor: 'X', registros: l.estudiantes.map((e) => ({ estudianteId: e.id, estado: 'presente' })) });
    assert.notEqual((await cu.centralizador.ejecutar({ paraleloId: 'pri3a', trimestre: 3 })).codigoVerificacion, antes);
  });

  it('exporta el centralizador y el registro a CSV para Excel', async () => {
    const { cu, descargas } = await demo();
    const a = await cu.exportarCsv.ejecutar({ reporte: 'centralizador', paraleloId: 'ini2a', trimestre: 2 });
    assert.equal(a.nombreArchivo, 'centralizador-2secciona-inicial-T2-2026.csv');
    const b = await cu.exportarCsv.ejecutar({ reporte: 'registro', paraleloId: 'pri1a', mes: '2026-11' });
    assert.equal(b.nombreArchivo, 'registro-1a-primaria-2026-11.csv');
    assert.equal(descargas.archivos.length, 2);
    assert.match(descargas.archivos[0].tipoMime, /^text\/csv/);
    assert.match(descargas.archivos[0].contenido, /Código de verificación/);
    await assert.rejects(cu.exportarCsv.ejecutar({ reporte: 'boletin', paraleloId: 'pri1a' }), ErrorValidacion);
  });
});

describe('Resumen, ficha y cierre de trimestre', () => {
  it('resume la unidad por nivel', async () => {
    const { cu } = await demo();
    const r = await cu.resumenUnidad.ejecutar();
    assert.equal(r.totales.inscritos, 162);
    assert.equal(r.totales.retirados, 1);
    assert.equal(r.totales.listasPendientes, 4);
    assert.deepEqual(r.niveles.map((n) => n.corto), ['Inicial', 'Primaria', 'Secundaria']);
    assert.equal(r.niveles.reduce((s, n) => s + n.inscritos, 0), 162);
  });

  it('la ficha del estudiante trae los tres trimestres y la gestión', async () => {
    const { cu } = await demo();
    const f = await cu.fichaEstudiante.ejecutar({ id: 'pri3a-01' });
    assert.equal(f.trimestres.length, 3);
    assert.equal(f.edad, 8);
    assert.equal(f.gestion.dias, f.gestion.presente + f.gestion.atraso + f.gestion.falta + f.gestion.licencia);
  });

  it('no cierra el trimestre en curso; los cerrados bloquean sus listas', async () => {
    const { cu } = await demo();
    await assert.rejects(cu.cerrarTrimestre.ejecutar({ numero: 3, actor: DIRECCION }), /cuando terminan sus clases/);
    await assert.rejects(cu.cerrarTrimestre.ejecutar({ numero: 2, actor: DIRECCION }), /ya está cerrado/);
    const l = await cu.obtenerLista.ejecutar({ paraleloId: 'pri3a', fecha: '2026-06-01' });
    assert.ok(!l.editable);
  });

  it('cierra el tercer trimestre cuando terminan las clases y no faltan listas', async () => {
    const { storage } = await demo();
    // La misma unidad una semana después: el trimestre terminó el viernes 11.
    const { casosDeUso: cu } = crearContenedor({ storage, reloj: new RelojFijo('2026-12-14') });
    await assert.rejects(cu.cerrarTrimestre.ejecutar({ numero: 3, actor: DIRECCION }), /Faltan 3\d lista/);
    for (const p of ['ini2a', 'pri1a', 'pri3a', 'pri6a', 'sec1a', 'sec4a', 'sec6a']) {
      for (const fecha of ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11']) {
        const l = await cu.obtenerLista.ejecutar({ paraleloId: p, fecha });
        if (l.estado !== 'registrada') {
          await cu.guardarLista.ejecutar({ paraleloId: p, fecha, actor: 'X', registros: l.estudiantes.map((e) => ({ estudianteId: e.id, estado: e.estado, nota: e.nota })) });
        }
      }
    }
    const r = await cu.cerrarTrimestre.ejecutar({ numero: 3, actor: DIRECCION });
    assert.ok(r.cerrado);
    assert.equal(r.cerradoPor, DIRECCION);
    assert.ok((await cu.centralizador.ejecutar({ paraleloId: 'pri3a', trimestre: 3 })).trimestre.cerrado);
  });
});

describe('Administración de la gestión', () => {
  it('la unidad informa qué falta hacer hoy', async () => {
    const { cu } = await demo();
    const u = await cu.obtenerUnidad.ejecutar();
    assert.deepEqual(u.pendientes, { listasHoy: 4, alertasSinAtender: 4 });
    assert.equal(u.trimestreVigente.numero, 3);
    assert.equal(u.paralelos.length, 7);
  });

  it('cambiar las reglas cambia las alertas', async () => {
    const { cu } = await demo();
    await cu.actualizarReglas.ejecutar({ faltasSeguidas: 5 });
    const s = await cu.listarSeguimiento.ejecutar();
    assert.ok(!s.sinAtender.some((x) => x.estudiante.id === 'sec4a-20'), '4 faltas seguidas ya no alcanzan');
  });

  it('agrega y quita días sin clases, salvo en trimestres cerrados', async () => {
    const { cu } = await demo();
    await cu.agregarNoLectivo.ejecutar({ desde: '2026-12-10', hasta: '2026-12-11', motivo: 'Clausura anticipada' });
    let u = await cu.obtenerUnidad.ejecutar();
    assert.ok(u.noLectivos.some((n) => n.id === '2026-12-10:2026-12-11'));
    await cu.quitarNoLectivo.ejecutar({ id: '2026-12-10:2026-12-11' });
    u = await cu.obtenerUnidad.ejecutar();
    assert.ok(!u.noLectivos.some((n) => n.id === '2026-12-10:2026-12-11'));
    await assert.rejects(cu.agregarNoLectivo.ejecutar({ desde: '2026-03-02', motivo: 'Tarde' }), ErrorReglaNegocio);
  });

  it('inscribe estudiantes sin repetir el RUDE y los retira', async () => {
    const { cu } = await demo();
    const datos = {
      rude: '80900000202699999', apellidos: 'Vaca Rojas', nombres: 'Tomás', fechaNacimiento: '2019-05-10', paraleloId: 'pri1a',
      tutorNombre: 'Elena Rojas', tutorParentesco: 'Madre', tutorTelefono: '76543210',
    };
    const e = await cu.registrarEstudiante.ejecutar(datos);
    assert.equal(e.ingreso, HOY);
    await assert.rejects(cu.registrarEstudiante.ejecutar(datos), /ya está registrado/);
    await assert.rejects(cu.registrarEstudiante.ejecutar({ ...datos, rude: '809000002026AAAA', ingreso: '2027-02-01' }), /dentro de la gestión/);
    const lista = await cu.obtenerLista.ejecutar({ paraleloId: 'pri1a' });
    assert.ok(lista.estudiantes.some((x) => x.id === e.id), 'figura en la lista de hoy');
    await assert.rejects(cu.retirarEstudiante.ejecutar({ id: e.id, fecha: '2026-12-20', motivo: 'Traslado' }), /futura/);
    const filas = (await cu.listarEstudiantes.ejecutar({ busqueda: 'vaca rojas' })).filas;
    assert.deepEqual(filas.map((f) => f.id), [e.id]);
    assert.notEqual(filas[0].paralelo.maestro.nombre, 'Sin asignar');
    const retirado = await cu.retirarEstudiante.ejecutar({ id: 'pri1a-02', fecha: HOY, motivo: 'Traslado a otra ciudad' });
    assert.equal(retirado.activo, false);
    const activos = (await cu.listarEstudiantes.ejecutar({ paraleloId: 'pri1a' })).filas.map((f) => f.id);
    assert.ok(activos.includes(e.id) && !activos.includes('pri1a-02'));
    assert.equal((await cu.listarEstudiantes.ejecutar({ paraleloId: 'pri1a', incluirRetirados: true })).total, activos.length + 1);
  });

  it('lista los paralelos con su responsable, inscritos y retirados', async () => {
    const { cu } = await demo();
    const { paralelos } = await cu.listarParalelos.ejecutar();
    assert.deepEqual(paralelos.map((p) => p.id), ['ini2a', 'pri1a', 'pri3a', 'pri6a', 'sec1a', 'sec4a', 'sec6a']);
    const sec6 = paralelos.find((p) => p.id === 'sec6a');
    assert.equal(sec6.retirados, 1);
    assert.equal(sec6.inscritos, 22);
    assert.ok(paralelos.every((p) => p.maestro.id));
  });

  it('registra maestros, abre paralelos y asigna responsables', async () => {
    const { cu } = await demo();
    const m = await cu.registrarMaestro.ejecutar({ nombres: 'Ruth', apellidos: 'Saavedra Cuéllar', especialidad: 'Primaria', telefono: '70011223' });
    await assert.rejects(cu.registrarMaestro.ejecutar({ nombres: 'ruth', apellidos: 'Saavedra Cuellar' }), /ya está registrado/);
    const p = await cu.crearParalelo.ejecutar({ nivel: 'primaria', grado: 2, letra: 'B', turno: 'manana', aula: 'Aula 12' });
    await assert.rejects(cu.crearParalelo.ejecutar({ nivel: 'primaria', grado: 2, letra: 'B', turno: 'tarde' }), /Ya existe 2.° B de Primaria/);
    const asignado = await cu.asignarMaestro.ejecutar({ paraleloId: p.id, maestroId: m.id });
    assert.equal(asignado.maestro.id, m.id);
    const maestros = await cu.listarMaestros.ejecutar();
    assert.deepEqual(maestros.find((x) => x.id === m.id).paralelos.map((x) => x.id), [p.id]);
  });
});
