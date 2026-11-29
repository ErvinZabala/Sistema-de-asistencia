import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AlmacenamientoJson, ErrorPersistencia } from '../../src/infrastructure/persistencia/AlmacenamientoJson.js';
import { LocalStorageCursoRepositorio } from '../../src/infrastructure/persistencia/LocalStorageCursoRepositorio.js';
import { LocalStorageSesionRepositorio } from '../../src/infrastructure/persistencia/LocalStorageSesionRepositorio.js';
import { LocalStorageInstitucionRepositorio } from '../../src/infrastructure/persistencia/LocalStorageInstitucionRepositorio.js';
import { InstitucionRepositorio } from '../../src/domain/repositorios/InstitucionRepositorio.js';
import { Institucion } from '../../src/domain/entidades/Institucion.js';
import { SembradorDemo, diasHabilesAnteriores } from '../../src/infrastructure/semilla/SembradorDemo.js';
import { CursoRepositorio } from '../../src/domain/repositorios/CursoRepositorio.js';
import { SesionRepositorio } from '../../src/domain/repositorios/SesionRepositorio.js';
import { Curso } from '../../src/domain/entidades/Curso.js';
import { crearContenedor } from '../../src/contenedor.js';
import { StorageEnMemoria, RelojFijo, datosCurso, datosCursoUniversitario, datosUniversidad, sesionCerrada } from '../dobles/index.js';

describe('Infraestructura: AlmacenamientoJson', () => {
  it('serializa y deserializa JSON con prefijo', () => {
    const storage = new StorageEnMemoria();
    const a = new AlmacenamientoJson(storage, 'p:');
    a.escribir('x', { n: 1 });
    assert.equal(storage.getItem('p:x'), '{"n":1}');
    assert.deepEqual(a.leer('x'), { n: 1 });
    assert.equal(a.leer('nada', 'def'), 'def');
  });

  it('convierte datos corruptos y cuota llena en ErrorPersistencia', () => {
    const storage = new StorageEnMemoria();
    storage.setItem('p:x', '{roto');
    const a = new AlmacenamientoJson(storage, 'p:');
    assert.throws(() => a.leer('x'), ErrorPersistencia);
    const lleno = { getItem: () => null, setItem: () => { throw new Error('QuotaExceededError'); } };
    assert.throws(() => new AlmacenamientoJson(lleno).escribir('x', 1), /lleno o bloqueado/);
  });

  it('falla claramente si no hay almacenamiento', () => {
    assert.throws(() => new AlmacenamientoJson(undefined), ErrorPersistencia);
  });
});

describe('Infraestructura: repositorios sobre Web Storage', () => {
  const crear = () => {
    const almacenamiento = new AlmacenamientoJson(new StorageEnMemoria());
    return {
      cursos: new LocalStorageCursoRepositorio(almacenamiento),
      sesiones: new LocalStorageSesionRepositorio(almacenamiento),
    };
  };

  it('implementan los puertos definidos en el dominio', () => {
    const { cursos, sesiones } = crear();
    assert.ok(cursos instanceof CursoRepositorio);
    assert.ok(sesiones instanceof SesionRepositorio);
  });

  it('guardan y reconstruyen entidades (ida y vuelta)', async () => {
    const { cursos, sesiones } = crear();
    await cursos.guardar(new Curso(datosCurso()));
    const curso = await cursos.obtenerPorId('poo');
    assert.ok(curso instanceof Curso);
    assert.equal(curso.totalEstudiantes, 3);
    assert.equal(await cursos.obtenerPorId('nada'), null);

    curso.eliminarEstudiante('e1');
    await cursos.guardar(curso);
    assert.equal((await cursos.obtenerTodos()).length, 1);
    assert.equal((await cursos.obtenerPorId('poo')).totalEstudiantes, 2);

    await sesiones.guardar(sesionCerrada('2026-11-20', ['presente', 'ausente', 'licencia']));
    await sesiones.guardar(sesionCerrada('2026-11-18', ['presente', 'presente', 'presente']));
    const s = await sesiones.obtener('poo', '2026-11-20');
    assert.equal(s.cerrada, true);
    assert.equal(s.registroDe('e3').justificacion, 'Cita médica');
    assert.deepEqual((await sesiones.listarPorCurso('poo')).map((x) => x.fecha), ['2026-11-18', '2026-11-20']);
    assert.deepEqual(await sesiones.listarPorCurso('otro'), []);
  });
});

describe('Infraestructura: instituciones y cursos con estructura', () => {
  it('guarda y reconstruye una institución con su estructura, política y cursos con horario', async () => {
    const almacenamiento = new AlmacenamientoJson(new StorageEnMemoria());
    const instituciones = new LocalStorageInstitucionRepositorio(almacenamiento);
    const cursos = new LocalStorageCursoRepositorio(almacenamiento);
    assert.ok(instituciones instanceof InstitucionRepositorio);

    const inst = new Institucion(datosUniversidad());
    inst.actualizarPolitica({ umbralRiesgo: 75 });
    await instituciones.guardar(inst);
    const leida = await instituciones.obtenerPorId('uni');
    assert.ok(leida instanceof Institucion);
    assert.equal(leida.politica.umbralRiesgo, 75);
    assert.equal(leida.asignatura('inf-210').sigla, 'INF-210');
    assert.equal(leida.aulas.length, 2);
    assert.equal(await instituciones.obtenerPorId('otra'), null);

    await cursos.guardar(new Curso(datosCursoUniversitario()));
    await cursos.guardar(new Curso({ ...datosCurso(), id: 'suelto' }));
    const [poo] = await cursos.listarPorInstitucion('uni');
    assert.equal(poo.horario.length, 2);
    assert.equal(poo.horario[0].nombreDia, 'Lunes');
    assert.equal(poo.cupo, 3);
    await cursos.eliminar('suelto');
    assert.equal((await cursos.obtenerTodos()).length, 1);
  });
});

describe('Infraestructura: SembradorDemo', () => {
  it('calcula días hábiles anteriores saltando fines de semana', () => {
    // 2026-11-23 es lunes
    assert.deepEqual(diasHabilesAnteriores('2026-11-23', 3), ['2026-11-18', '2026-11-19', '2026-11-20']);
  });

  it('siembra solo si está vacío y el historial es determinista', async () => {
    const generar = async () => {
      const storage = new StorageEnMemoria();
      const almacenamiento = new AlmacenamientoJson(storage);
      const sembrador = new SembradorDemo({
        institucionRepositorio: new LocalStorageInstitucionRepositorio(almacenamiento),
        cursoRepositorio: new LocalStorageCursoRepositorio(almacenamiento),
        sesionRepositorio: new LocalStorageSesionRepositorio(almacenamiento),
        almacenamiento,
        reloj: new RelojFijo('2026-11-23'),
        semanasHistoricas: 1,
      });
      assert.equal(await sembrador.sembrarSiVacio(), true);
      assert.equal(await sembrador.sembrarSiVacio(), false);
      return storage;
    };
    const a = await generar();
    const b = await generar();
    assert.deepEqual([...a.mapa.entries()], [...b.mapa.entries()]);
    const sesiones = Object.values(JSON.parse(a.getItem('gestor-asistencias:v3:sesiones')));
    // Semana del 16 al 22/11: universidad 3 grupos × 2 días + colegio 3 paralelos × 5 días
    assert.equal(sesiones.length, 21);
    // Solo se generan sesiones en los días que marca el horario de cada curso
    assert.deepEqual(sesiones.filter((x) => x.cursoId === 'base-de-datos').map((x) => x.fecha), ['2026-11-20', '2026-11-21']);
    assert.equal(JSON.parse(a.getItem('gestor-asistencias:v3:instituciones')).length, 2);
  });
});

describe('Raíz de composición', () => {
  it('arma todos los casos de uso y la app funciona de punta a punta sin navegador', async () => {
    const c = crearContenedor({ storage: new StorageEnMemoria(), reloj: new RelojFijo('2026-11-20') });
    await c.sembrarSiVacio();
    const instituciones = await c.casosDeUso.listarInstituciones.ejecutar();
    assert.deepEqual(instituciones.map((i) => i.tipo).sort(), ['colegio', 'universidad']);
    const panel = await c.casosDeUso.listarCursosConResumen.ejecutar({ institucionId: 'uni-horizonte' });
    assert.equal(panel.global.totalCursos, 3);
    assert.equal(panel.global.totalEstudiantes, 30);
    assert.ok(panel.global.estudiantesEnRiesgo > 0);
    assert.deepEqual(panel.clasesDeHoy.map((x) => x.curso), ['Base de Datos I']); // viernes
    const vista = await c.casosDeUso.obtenerSesionAsistencia.ejecutar({ cursoId: 'base-de-datos' });
    assert.equal(vista.fecha, '2026-11-20');
    assert.equal(vista.estado, 'nueva');
    const colegio = await c.casosDeUso.listarCursosConResumen.ejecutar({ institucionId: 'ue-arcoiris' });
    assert.equal(colegio.institucion.etiquetas.curso, 'Paralelo');
    assert.equal(colegio.global.umbralRiesgo, 85);
    c.preferencias.guardar('institucionActiva', 'ue-arcoiris');
    assert.equal(c.preferencias.obtener('institucionActiva'), 'ue-arcoiris');
  });
});
