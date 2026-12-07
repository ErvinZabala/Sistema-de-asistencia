import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AlmacenamientoJson, ErrorPersistencia } from '../../src/infrastructure/persistencia/AlmacenamientoJson.js';
import { PreferenciasLocales } from '../../src/infrastructure/servicios/adaptadores.js';
import { crearContenedor } from '../../src/contenedor.js';
import { Planilla } from '../../src/domain/entidades/Planilla.js';
import { Curso } from '../../src/domain/entidades/Curso.js';
import { SolicitudExcepcion } from '../../src/domain/entidades/SolicitudExcepcion.js';
import { Reloj, GeneradorId, ServicioDescarga, Preferencias } from '../../src/application/puertos/index.js';
import {
  StorageEnMemoria, RelojFijo, GeneradorSecuencial, DescargaEspia, repositorios, crearEntorno, registrarClase, datosPoo,
} from '../dobles/index.js';

describe('AlmacenamientoJson', () => {
  it('guarda JSON bajo un prefijo', () => {
    const storage = new StorageEnMemoria();
    const alm = new AlmacenamientoJson(storage, 'x:');
    alm.escribir('a', { n: 1 });
    assert.equal(storage.getItem('x:a'), '{"n":1}');
    assert.deepEqual(alm.leer('a', null), { n: 1 });
    assert.equal(alm.leer('nada', 'defecto'), 'defecto');
    alm.eliminar('a');
    assert.equal(storage.getItem('x:a'), null);
  });

  it('convierte fallos técnicos en ErrorPersistencia', () => {
    const storage = new StorageEnMemoria();
    storage.setItem('x:a', '{roto');
    assert.throws(() => new AlmacenamientoJson(storage, 'x:').leer('a'), (e) => e instanceof ErrorPersistencia && /dañados/.test(e.message));
    const lleno = { getItem: () => null, setItem: () => { throw new Error('QuotaExceededError'); } };
    assert.throws(() => new AlmacenamientoJson(lleno).escribir('a', 1), /lleno o bloqueado/);
    assert.throws(() => new AlmacenamientoJson(null), ErrorPersistencia);
  });

  it('las preferencias se guardan junto a los datos', () => {
    const prefs = new PreferenciasLocales(new AlmacenamientoJson(new StorageEnMemoria()));
    prefs.guardar('rol', 'coordinacion');
    assert.equal(prefs.obtener('rol'), 'coordinacion');
    assert.equal(prefs.obtener('docenteId', 'd-1'), 'd-1');
  });
});

describe('Repositorios sobre Web Storage', () => {
  it('reconstruyen los aggregates con su estado completo', async () => {
    const storage = new StorageEnMemoria();
    const d = { ...repositorios(storage) };
    const p = new Planilla({ cursoId: 'poo', mes: '2026-11' });
    p.enviar({ actor: 'Docente', momento: 'm1' });
    p.observar({ actor: 'Coordinación', momento: 'm2', motivo: 'Revisar la clase del 13' });
    await d.planillas.guardar(p);
    await d.cursos.guardar(new Curso(datosPoo()));
    const s = new SolicitudExcepcion({ id: 's', estudianteId: 'e', cursoId: 'poo', motivo: 'Internación médica', respaldo: 'Certificado', creadaEn: 'm' });
    s.aprobar({ actor: 'Coordinación', momento: 'm3' });
    await d.excepciones.guardar(s);
    await registrarClase(d, 'poo', '2026-11-20', '08:00', { e1: 'licencia', e2: 'ausente' }, 'practica');

    // Otra instancia sobre el mismo storage (como al recargar la página).
    const otra = repositorios(storage);
    const planilla = await otra.planillas.obtenerPorId('poo:2026-11');
    assert.equal(planilla.estado, 'observada');
    assert.deepEqual(planilla.eventos.map((e) => e.tipo), ['enviada', 'observada']);
    assert.deepEqual((await otra.cursos.obtenerPorId('poo')).horario.map((b) => [b.dia, b.tipo]), [[1, 'teoria'], [3, 'teoria'], [5, 'practica']]);
    assert.equal((await otra.excepciones.obtenerPorId('s')).resolucion.actor, 'Coordinación');
    const sesion = await otra.sesiones.obtenerPorId('poo:2026-11-20:08:00');
    assert.equal(sesion.tipo, 'practica');
    assert.equal(sesion.registroDe('e1').justificacion, 'Cita médica');
    assert.ok(sesion.registrada);
  });

  it('filtran por criterio y eliminan', async () => {
    const d = await crearEntorno();
    assert.deepEqual((await d.inscripciones.listar({ estudianteId: 'e1' })).map((i) => i.cursoId).sort(), ['bd', 'poo']);
    assert.equal((await d.cursos.listar({ docenteId: 'doc2', periodoId: 'sem' })).length, 1);
    assert.equal((await d.cursos.listar({ docenteId: undefined })).length, 2);
    await d.cursos.eliminar('bd');
    assert.equal(await d.cursos.obtenerPorId('bd'), null);
  });
});

describe('Puertos de la aplicación', () => {
  it('las interfaces fallan si no se implementan', () => {
    assert.throws(() => new Reloj().hoy(), /no implementado/);
    assert.throws(() => new Reloj().ahora(), /no implementado/);
    assert.throws(() => new GeneradorId().generar(), /no implementado/);
    assert.throws(() => new ServicioDescarga().descargar(), /no implementado/);
    assert.throws(() => new Preferencias().obtener(), /no implementado/);
    assert.throws(() => new Preferencias().guardar(), /no implementado/);
  });
});

describe('Contenedor y datos de demostración', () => {
  const contenedor = (storage = new StorageEnMemoria(), hoy = '2026-11-20') => crearContenedor({
    storage, reloj: new RelojFijo(hoy), generadorId: new GeneradorSecuencial(), servicioDescarga: new DescargaEspia(),
  });

  it('siembra una sola vez y es determinista para el mismo día', async () => {
    const a = new StorageEnMemoria();
    const b = new StorageEnMemoria();
    assert.equal(await contenedor(a).sembrarSiVacio(), true);
    assert.equal(await contenedor(a).sembrarSiVacio(), false);
    await contenedor(b).sembrarSiVacio();
    assert.deepEqual([...a.mapa.entries()], [...b.mapa.entries()]);
  });

  it('la demo deja trabajo realista para cada rol', async () => {
    const { casosDeUso: cu, sembrarSiVacio } = contenedor();
    await sembrarSiVacio();
    const uni = await cu.obtenerUniversidad.ejecutar();
    assert.equal(uni.nombre, 'Universidad Horizonte (demo)');
    assert.ok(uni.planillasPorValidar >= 2);
    assert.ok(uni.excepcionesPendientes >= 1);

    const bandeja = await cu.listarPlanillas.ejecutar();
    assert.deepEqual(['enviada', 'observada', 'borrador'].map((e) => bandeja.conteo[e] > 0), [true, true, true]);

    const { cursos } = await cu.listarCursos.ejecutar();
    assert.equal(cursos.length, 8);
    assert.ok(cursos.some((c) => c.clasesSinRegistrar > 0));
    assert.ok(cursos.some((c) => c.inhabilitados > 0 || c.requierenExcepcion > 0));

    const habilitados = await cu.reporteHabilitados.ejecutar({ cursoId: 'inf110-sa' });
    assert.ok(habilitados.totales.porExcepcion >= 1);
  });

  it('una acción de un caso de uso persiste para otra instancia', async () => {
    const storage = new StorageEnMemoria();
    const c1 = contenedor(storage);
    await c1.sembrarSiVacio();
    const { filas } = await c1.casosDeUso.listarPlanillas.ejecutar({ estado: 'enviada' });
    const { curso } = filas[0];
    const { mes } = await c1.casosDeUso.listarPlanillas.ejecutar();
    await c1.casosDeUso.resolverPlanilla.ejecutar({ cursoId: curso.id, mes, accion: 'validar', actor: 'Coordinación' });
    const p = await contenedor(storage).casosDeUso.obtenerPlanilla.ejecutar({ cursoId: curso.id, mes });
    assert.equal(p.planilla.estado, 'validada');
  });

  it('reiniciar la demo descarta lo creado por el usuario', async () => {
    const c = contenedor();
    await c.sembrarSiVacio();
    await c.casosDeUso.registrarEstudiante.ejecutar({ codigo: 'UH-99999', apellidos: 'Nueva Persona', nombres: 'Ana' });
    assert.equal((await c.casosDeUso.listarEstudiantes.ejecutar({ busqueda: '99999' })).length, 1);
    await c.reiniciarDemo();
    assert.equal((await c.casosDeUso.listarEstudiantes.ejecutar({ busqueda: '99999' })).length, 0);
  });
});
