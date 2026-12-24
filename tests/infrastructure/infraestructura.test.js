import { describe, it } from 'node:test';
import { RelojDemo, diaDeDemostracion } from '../../src/infrastructure/semilla/RelojDemo.js';
import assert from 'node:assert/strict';
import { AlmacenamientoJson, ErrorPersistencia } from '../../src/infrastructure/persistencia/AlmacenamientoJson.js';
import {
  RepositorioUnidades, RepositorioListas, RepositorioSeguimientos,
} from '../../src/infrastructure/persistencia/repositorios.js';
import { PreferenciasLocales, RelojSistema, GeneradorIdAleatorio } from '../../src/infrastructure/servicios/adaptadores.js';
import { ListaDiaria } from '../../src/domain/entidades/ListaDiaria.js';
import { Seguimiento } from '../../src/domain/entidades/Seguimiento.js';
import { CASOS_DE_USO, crearContenedor } from '../../src/contenedor.js';
import { demo, StorageEnMemoria, RelojFijo, unidadDePrueba } from '../dobles/index.js';

describe('AlmacenamientoJson', () => {
  it('guarda JSON con prefijo de versión y lleva la cuenta de cambios', () => {
    const storage = new StorageEnMemoria();
    const a = new AlmacenamientoJson(storage);
    assert.equal(a.leer('x', 'nada'), 'nada');
    a.escribir('x', { n: 1 });
    assert.equal(storage.getItem('asistencia-escolar:v5:x'), '{"n":1}');
    assert.deepEqual(a.leer('x'), { n: 1 });
    assert.equal(a.version('x'), 1);
    a.eliminar('x');
    assert.equal(a.version('x'), 2);
    assert.equal(a.leer('x', null), null);
  });

  it('traduce datos dañados, cuota llena y falta de almacenamiento a ErrorPersistencia', () => {
    const storage = new StorageEnMemoria();
    storage.setItem('asistencia-escolar:v5:roto', '{no es json');
    const a = new AlmacenamientoJson(storage);
    assert.throws(() => a.leer('roto'), ErrorPersistencia);
    const lleno = { getItem: () => null, setItem: () => { throw new Error('QuotaExceededError'); }, removeItem() {} };
    assert.throws(() => new AlmacenamientoJson(lleno).escribir('x', 1), /lleno o bloqueado/);
    const bloqueado = { getItem: () => { throw new Error('SecurityError'); } };
    assert.throws(() => new AlmacenamientoJson(bloqueado).leer('x'), ErrorPersistencia);
    assert.throws(() => new AlmacenamientoJson(null), ErrorPersistencia);
  });
});

describe('Repositorios', () => {
  const almacen = () => new AlmacenamientoJson(new StorageEnMemoria());

  it('reconstruyen la unidad educativa con sus trimestres, feriados y reglas', async () => {
    const repo = new RepositorioUnidades(almacen());
    const u = unidadDePrueba();
    u.actualizarReglas({ atrasosMes: 0 });
    u.cerrarTrimestre(1, { actor: 'D', momento: 't', hoy: '2026-12-07' });
    await repo.guardar(u);
    const leida = await repo.obtenerPorId('ue');
    assert.equal(leida.trimestre(1).cerradoPor, 'D');
    assert.equal(leida.reglas.atrasosMes, 0);
    assert.equal(leida.motivoNoLectivo('2026-11-02'), 'Todos Santos');
    assert.equal(await repo.obtenerPorId('otra'), null);
  });

  it('guardan las listas compactas (una letra por estudiante) sin perder notas', async () => {
    const a = almacen();
    const repo = new RepositorioListas(a);
    const l = ListaDiaria.iniciar({ paraleloId: 'p', fecha: '2026-12-07' }, ['e1', 'e2', 'e3', 'e4']);
    l.marcar('e2', 'atraso', '08:20');
    l.marcar('e3', 'falta');
    l.marcar('e4', 'licencia', 'Cita médica');
    l.registrar({ actor: 'Prof. X', momento: '2026-12-07T12:00:00Z' });
    await repo.guardar(l);
    const crudo = a.leer('listas')['p:2026-12-07'];
    assert.equal(crudo.marcas, 'PAFL');
    assert.deepEqual(crudo.notas, { e2: '08:20', e4: 'Cita médica' });
    const leida = await repo.obtenerPorId('p:2026-12-07');
    assert.deepEqual(leida.registros, l.registros);
    assert.ok(leida.registrada);
    assert.deepEqual((await repo.listar({ paraleloId: 'p' })).map((x) => x.id), ['p:2026-12-07']);
    assert.deepEqual(await repo.listar({ paraleloId: 'otro' }), []);
  });

  it('filtran seguimientos abiertos y borran', async () => {
    const repo = new RepositorioSeguimientos(almacen());
    const s = new Seguimiento({ id: 's1', estudianteId: 'e1', abiertoEn: '2026-12-01', motivo: 'Faltas seguidas', abiertoPor: 'R' });
    await repo.guardarVarios([s, new Seguimiento({ id: 's2', estudianteId: 'e1', abiertoEn: '2026-11-01', motivo: 'Caso anterior', abiertoPor: 'R', acciones: [{ tipo: 'llamada', fecha: '2026-11-02', detalle: 'Llamada', actor: 'R' }], cierre: { resultado: 'retorno', fecha: '2026-11-10', actor: 'R' } })]);
    assert.deepEqual((await repo.listar({ estudianteId: 'e1', abierto: true })).map((x) => x.id), ['s1']);
    await repo.eliminar('s1');
    assert.equal(await repo.obtenerPorId('s1'), null);
  });
});

describe('Adaptadores', () => {
  it('preferencias, reloj local e ids únicos', () => {
    const p = new PreferenciasLocales(new AlmacenamientoJson(new StorageEnMemoria()));
    assert.equal(p.obtener('rol', 'regencia'), 'regencia');
    p.guardar('rol', 'direccion');
    p.guardar('maestroId', 'm1');
    assert.equal(p.obtener('rol'), 'direccion');
    assert.match(new RelojSistema().hoy(), /^\d{4}-\d{2}-\d{2}$/);
    const g = new GeneradorIdAleatorio();
    assert.notEqual(g.generar(), g.generar());
  });
});

describe('Contenedor y datos de demostración', () => {
  it('construye todos los casos de uso con sus dependencias', () => {
    const c = crearContenedor({ storage: new StorageEnMemoria(), reloj: new RelojFijo() });
    assert.deepEqual(Object.keys(c.casosDeUso), Object.keys(CASOS_DE_USO));
    Object.values(c.casosDeUso).forEach((cu) => assert.equal(typeof cu.ejecutar, 'function'));
  });

  it('la semilla es determinista: dos navegadores ven la misma demo', async () => {
    const a = await demo();
    const b = await demo();
    assert.deepEqual([...a.storage.mapa.entries()], [...b.storage.mapa.entries()]);
  });

  it('siembra solo una vez y se puede restablecer', async () => {
    const { storage, sembrarSiVacio, reiniciarDemo, cu } = await demo();
    assert.equal(await sembrarSiVacio(), false);
    const l = await cu.obtenerLista.ejecutar({ paraleloId: 'pri3a' });
    await cu.guardarLista.ejecutar({ paraleloId: 'pri3a', fecha: l.fecha, actor: 'X', registros: [{ estudianteId: l.estudiantes[0].id, estado: 'falta' }] });
    const conCambio = storage.getItem('asistencia-escolar:v5:listas');
    await reiniciarDemo();
    assert.notEqual(storage.getItem('asistencia-escolar:v5:listas'), conCambio);
    assert.equal((await cu.panelDelDia.ejecutar()).totales.listasTomadas, 3);
  });

  it('en enero muestra la gestión anterior completa', async () => {
    const { cu } = await demo('2027-01-20');
    const u = await cu.obtenerUnidad.ejecutar();
    assert.equal(u.gestion, 2026);
    assert.ok(u.trimestres.every((t) => t.cerrado));
  });

  it('funciona cualquier día del año (la app usa el reloj real)', async () => {
    const fallos = [];
    for (let mes = 1; mes <= 12; mes += 1) {
      for (const dia of ['01', '15']) {
        const fecha = `2026-${String(mes).padStart(2, '0')}-${dia}`;
        try {
          const { cu } = await demo(fecha);
          await cu.panelDelDia.ejecutar();
          await cu.listarSeguimiento.ejecutar();
          await cu.obtenerLista.ejecutar({ paraleloId: 'pri3a' });
          await cu.centralizador.ejecutar({ paraleloId: 'sec6a' });
        } catch (e) { fallos.push(`${fecha}: ${e.message}`); }
      }
    }
    assert.deepEqual(fallos, []);
  });

  it('el reloj de la demo siempre cae en un día de clases', () => {
    assert.equal(diaDeDemostracion('2026-10-14'), '2026-10-14'); // miércoles de clases: el día real
    assert.equal(diaDeDemostracion('2026-10-18'), '2026-10-16'); // domingo: el viernes anterior
    assert.equal(diaDeDemostracion('2026-12-24'), '2026-12-07'); // vacaciones: la última semana
    assert.equal(diaDeDemostracion('2027-02-10'), '2026-12-07'); // sin historial todavía
    const reloj = new RelojDemo(new RelojFijo('2026-12-24'));
    assert.equal(reloj.hoy(), '2026-12-07');
    assert.equal(reloj.simulado, true);
    assert.equal(reloj.ahora().slice(0, 10), '2026-12-07');
    assert.equal(new RelojDemo(new RelojFijo('2026-10-14')).simulado, false);
  });

  it('en vacaciones la demo permite pasar lista', async () => {
    const c = crearContenedor({ storage: new StorageEnMemoria(), reloj: new RelojDemo(new RelojFijo('2026-12-24')) });
    await c.sembrarSiVacio();
    const l = await c.casosDeUso.obtenerLista.ejecutar({ paraleloId: 'pri3a' });
    assert.equal(l.fecha, l.hoy);
    assert.equal(l.editable, true);
    assert.equal(l.estado, 'nueva');
  });

  it('cabe con holgura en el almacenamiento del navegador (5 MB)', async () => {
    const { storage } = await demo();
    const bytes = [...storage.mapa.values()].reduce((n, v) => n + v.length * 2, 0); // UTF-16
    assert.ok(bytes < 2.5 * 1024 * 1024, `${Math.round(bytes / 1024)} KB`);
  });
});
