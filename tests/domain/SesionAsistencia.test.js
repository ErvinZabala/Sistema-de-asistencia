import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SesionAsistencia, LARGO_MAXIMO_JUSTIFICACION } from '../../src/domain/entidades/SesionAsistencia.js';
import { Curso } from '../../src/domain/entidades/Curso.js';
import { Estudiante } from '../../src/domain/entidades/Estudiante.js';
import { ErrorNoEncontrado, ErrorReglaNegocio, ErrorValidacion } from '../../src/domain/errores.js';
import { datosCurso } from '../dobles/index.js';

const HOY = '2026-11-20';
const nuevaSesion = (fecha = HOY) => SesionAsistencia.iniciar(new Curso(datosCurso()), fecha, HOY);

describe('Aggregate SesionAsistencia', () => {
  describe('iniciar', () => {
    it('marca a todos los estudiantes como presentes por defecto', () => {
      const s = nuevaSesion();
      assert.equal(s.registros.length, 3);
      assert.ok(s.registros.every((r) => r.estado === 'presente'));
      assert.equal(s.id, `poo:${HOY}`);
      assert.equal(s.cerrada, false);
    });

    it('permite fechas pasadas', () => {
      assert.equal(nuevaSesion('2026-11-02').fecha, '2026-11-02');
    });

    it('rechaza fechas futuras', () => {
      assert.throws(() => nuevaSesion('2026-11-21'), (e) => e instanceof ErrorValidacion && /futura/.test(e.message));
    });

    it('rechaza fechas inexistentes o mal formadas', () => {
      for (const fecha of ['2026-02-30', '20-11-2026', 'hoy', '']) {
        assert.throws(() => nuevaSesion(fecha), ErrorValidacion, fecha);
      }
    });
  });

  describe('marcar', () => {
    it('cambia el estado de un estudiante', () => {
      const s = nuevaSesion();
      s.marcar('e2', 'ausente');
      assert.equal(s.registroDe('e2').estado, 'ausente');
    });

    it('rechaza estados desconocidos', () => {
      assert.throws(() => nuevaSesion().marcar('e1', 'dormido'), (e) => e.campo === 'estado');
    });

    it('rechaza estudiantes que no están en la sesión', () => {
      assert.throws(() => nuevaSesion().marcar('zzz', 'ausente'), ErrorNoEncontrado);
    });

    it('guarda la justificación solo para licencias', () => {
      const s = nuevaSesion();
      s.marcar('e1', 'licencia', '  Cita médica  ');
      s.marcar('e2', 'ausente', 'esto se ignora');
      assert.equal(s.registroDe('e1').justificacion, 'Cita médica');
      assert.equal(s.registroDe('e2').justificacion, '');
    });

    it(`limita la justificación a ${LARGO_MAXIMO_JUSTIFICACION} caracteres`, () => {
      assert.throws(() => nuevaSesion().marcar('e1', 'licencia', 'x'.repeat(LARGO_MAXIMO_JUSTIFICACION + 1)), ErrorValidacion);
    });

    it('marcarTodos aplica el mismo estado a todos', () => {
      const s = nuevaSesion();
      s.marcarTodos('ausente');
      assert.ok(s.registros.every((r) => r.estado === 'ausente'));
    });
  });

  describe('cerrar y reabrir', () => {
    it('no permite guardar una licencia sin justificación y dice quién falta', () => {
      const s = nuevaSesion();
      s.marcar('e1', 'licencia', 'ok');
      s.marcar('e3', 'licencia', '');
      assert.throws(() => s.cerrar(), (e) => e instanceof ErrorValidacion
        && e.campo === 'justificacion'
        && JSON.stringify(e.detalles.estudiantes) === '["e1","e3"]');
      assert.equal(s.cerrada, false);
    });

    it('cerrar registra el momento y bloquea la edición', () => {
      const s = nuevaSesion();
      s.cerrar('2026-11-20T15:00:00Z');
      assert.equal(s.cerrada, true);
      assert.equal(s.cerradaEn, '2026-11-20T15:00:00Z');
      assert.throws(() => s.marcar('e1', 'ausente'), ErrorReglaNegocio);
      assert.throws(() => s.marcarTodos('ausente'), ErrorReglaNegocio);
      assert.throws(() => s.cerrar(), ErrorReglaNegocio);
    });

    it('reabrir permite volver a editar', () => {
      const s = nuevaSesion();
      s.cerrar();
      s.reabrir();
      s.marcar('e1', 'tardanza');
      assert.equal(s.registroDe('e1').estado, 'tardanza');
      assert.throws(() => s.reabrir(), ErrorReglaNegocio);
    });

    it('no se puede cerrar una sesión sin estudiantes', () => {
      const vacio = new Curso({ ...datosCurso(), estudiantes: [] });
      assert.throws(() => SesionAsistencia.iniciar(vacio, HOY, HOY).cerrar(), ErrorReglaNegocio);
    });
  });

  describe('sincronizarCon', () => {
    it('agrega a los nuevos inscritos y quita a los dados de baja mientras está abierta', () => {
      const curso = new Curso(datosCurso());
      const s = SesionAsistencia.iniciar(curso, HOY, HOY);
      curso.agregarEstudiante(new Estudiante({ id: 'e4', nombre: 'Nueva Alumna', edad: 18 }));
      curso.eliminarEstudiante('e1');
      s.sincronizarCon(curso);
      assert.deepEqual(s.registros.map((r) => r.estudianteId).sort(), ['e2', 'e3', 'e4']);
    });

    it('no modifica una sesión cerrada (historial inmutable)', () => {
      const curso = new Curso(datosCurso());
      const s = SesionAsistencia.iniciar(curso, HOY, HOY);
      s.cerrar();
      curso.eliminarEstudiante('e1');
      s.sincronizarCon(curso);
      assert.equal(s.registros.length, 3);
    });
  });

  describe('resumen', () => {
    it('cuenta estados y calcula el porcentaje sin penalizar licencias', () => {
      const s = nuevaSesion();
      s.marcar('e1', 'tardanza');
      s.marcar('e2', 'ausente');
      s.marcar('e3', 'licencia', 'Viaje autorizado');
      // asistieron 1 (tardanza) de 2 computables (la licencia no cuenta)
      assert.deepEqual(s.resumen(), { total: 3, presente: 0, tardanza: 1, ausente: 1, licencia: 1, porcentaje: 50 });
    });

    it('devuelve porcentaje null si todos tienen licencia', () => {
      const s = nuevaSesion();
      ['e1', 'e2', 'e3'].forEach((id) => s.marcar(id, 'licencia', 'Feriado'));
      assert.equal(s.resumen().porcentaje, null);
    });

    it('puede filtrar solo a los estudiantes vigentes', () => {
      const s = nuevaSesion();
      s.marcar('e1', 'ausente');
      assert.equal(s.resumen(new Set(['e2', 'e3'])).porcentaje, 100);
    });
  });
});
