import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Curso, CAPACIDAD_MAXIMA } from '../../src/domain/entidades/Curso.js';
import { Estudiante } from '../../src/domain/entidades/Estudiante.js';
import { ErrorNoEncontrado, ErrorReglaNegocio, ErrorValidacion } from '../../src/domain/errores.js';
import { datosCurso } from '../dobles/index.js';

describe('Aggregate Curso', () => {
  it('reconstruye sus estudiantes como entidades', () => {
    const curso = new Curso(datosCurso());
    assert.equal(curso.totalEstudiantes, 3);
    assert.ok(curso.estudiantes.every((e) => e instanceof Estudiante));
  });

  it('valida nombre y docente obligatorios', () => {
    assert.throws(() => new Curso({ ...datosCurso(), nombre: ' ' }), ErrorValidacion);
    assert.throws(() => new Curso({ ...datosCurso(), docente: '' }), ErrorValidacion);
  });

  it('expone una copia de la lista (encapsulamiento)', () => {
    const curso = new Curso(datosCurso());
    curso.estudiantes.pop();
    assert.equal(curso.totalEstudiantes, 3);
  });

  it('agrega un estudiante nuevo', () => {
    const curso = new Curso(datosCurso());
    curso.agregarEstudiante(new Estudiante({ id: 'e4', nombre: 'Nuevo Alumno', edad: 22 }));
    assert.equal(curso.totalEstudiantes, 4);
    assert.ok(curso.tieneEstudiante('e4'));
  });

  it('no permite nombres duplicados aunque cambien tildes o mayúsculas', () => {
    const curso = new Curso(datosCurso());
    assert.throws(
      () => curso.agregarEstudiante(new Estudiante({ id: 'e9', nombre: 'JOSE CHAVEZ', edad: 22 })),
      (e) => e instanceof ErrorValidacion && e.campo === 'nombre',
    );
  });

  it('no permite ids duplicados', () => {
    const curso = new Curso(datosCurso());
    assert.throws(() => curso.agregarEstudiante(new Estudiante({ id: 'e1', nombre: 'Otro Nombre', edad: 22 })), ErrorReglaNegocio);
  });

  it(`respeta la capacidad máxima de ${CAPACIDAD_MAXIMA} estudiantes`, () => {
    const letras = 'abcdefghijklmnopqrstuvwxyz';
    const estudiantes = Array.from({ length: CAPACIDAD_MAXIMA }, (_, i) => ({
      id: `x${i}`, nombre: `Alumno ${letras[Math.floor(i / 26)]}${letras[i % 26]}`, edad: 20,
    }));
    const curso = new Curso({ ...datosCurso(), estudiantes });
    assert.throws(
      () => curso.agregarEstudiante(new Estudiante({ id: 'extra', nombre: 'Uno Mas', edad: 20 })),
      /cupo máximo de 40/,
    );
  });

  it('elimina un estudiante existente y falla si no existe', () => {
    const curso = new Curso(datosCurso());
    assert.equal(curso.eliminarEstudiante('e2').nombre, 'Luis Canaviri');
    assert.equal(curso.totalEstudiantes, 2);
    assert.throws(() => curso.eliminarEstudiante('e2'), ErrorNoEncontrado);
  });
});
