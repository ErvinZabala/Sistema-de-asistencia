import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Institucion } from '../../src/domain/entidades/Institucion.js';
import { Curso } from '../../src/domain/entidades/Curso.js';
import { Estudiante } from '../../src/domain/entidades/Estudiante.js';
import { Docente } from '../../src/domain/entidades/Docente.js';
import { Inscripcion } from '../../src/domain/entidades/Inscripcion.js';
import { SesionAsistencia } from '../../src/domain/entidades/SesionAsistencia.js';
import { Planilla, EstadoPlanilla } from '../../src/domain/entidades/Planilla.js';
import { SolicitudExcepcion, EstadoExcepcion } from '../../src/domain/entidades/SolicitudExcepcion.js';
import { BloqueHorario } from '../../src/domain/valores/BloqueHorario.js';
import { ErrorReglaNegocio, ErrorValidacion } from '../../src/domain/errores.js';
import { datosUniversidad, datosPoo } from '../dobles/index.js';

const actor = 'Lic. Juan Vargas';
const momento = '2026-11-20T15:00:00.000Z';

describe('Aggregate Universidad (Institucion)', () => {
  it('ordena los periodos y encuentra el vigente', () => {
    const u = new Institucion(datosUniversidad({
      periodos: [
        { id: 'p2', nombre: 'Semestre 2-2026', inicio: '2026-08-03', fin: '2026-12-12' },
        { id: 'p1', nombre: 'Semestre 1-2026', inicio: '2026-02-02', fin: '2026-07-04' },
      ],
    }));
    assert.deepEqual(u.periodos.map((p) => p.id), ['p1', 'p2']);
    assert.equal(u.periodoVigente('2026-09-01').id, 'p2');
    assert.equal(u.periodoVigente('2026-07-20').id, 'p1'); // vacaciones: el último que empezó
    assert.throws(() => u.validarFechaEnPeriodo('p2', '2026-12-20'), /fuera del periodo/);
  });

  it('rechaza periodos superpuestos, demasiado largos o con fin antes del inicio', () => {
    const u = new Institucion(datosUniversidad());
    assert.throws(() => u.agregarPeriodo({ id: 'x', nombre: 'Verano', inicio: '2026-12-01', fin: '2027-01-30' }), /superpone/);
    assert.throws(() => u.agregarPeriodo({ id: 'x', nombre: 'Anual', inicio: '2027-01-01', fin: '2027-12-01' }), /200 días/);
    assert.throws(() => u.agregarPeriodo({ id: 'x', nombre: 'Malo', inicio: '2027-03-01', fin: '2027-02-01' }), /posterior/);
  });

  it('valida siglas de materia únicas y el semestre dentro de la carrera', () => {
    const u = new Institucion(datosUniversidad());
    assert.equal(u.agregarMateria({ id: 'm', carreraId: 'sis', semestre: 2, sigla: ' mat-102 ', nombre: 'Cálculo II' }).sigla, 'MAT-102');
    assert.throws(() => u.agregarMateria({ id: 'm2', carreraId: 'sis', semestre: 2, sigla: 'INF-210', nombre: 'Repetida' }), /ya está en uso/);
    assert.throws(() => u.agregarMateria({ id: 'm3', carreraId: 'sis', semestre: 11, sigla: 'INF-999', nombre: 'Fuera' }), (e) => e.campo === 'semestre');
    assert.throws(() => u.agregarMateria({ id: 'm4', carreraId: 'sis', semestre: 1, sigla: 'Cálculo', nombre: 'Sin sigla' }), (e) => e.campo === 'sigla');
  });

  it('no elimina una carrera con materias y no repite aulas', () => {
    const u = new Institucion(datosUniversidad());
    assert.throws(() => u.eliminar('carrera', 'sis'), ErrorReglaNegocio);
    assert.throws(() => u.agregarAula({ id: 'x', nombre: 'laboratorio 1', capacidad: 20 }), /Ya existe/);
    assert.equal(u.eliminar('aula', 'a200').id, 'a200');
  });

  it('actualiza el reglamento conservando lo no modificado', () => {
    const u = new Institucion(datosUniversidad());
    u.actualizarPolitica({ umbralExamen: 75 });
    assert.equal(u.politica.umbralExamen, 75);
    assert.equal(u.politica.tardanzasPorFalta, 3);
  });
});

describe('Personas: Estudiante y Docente', () => {
  it('el estudiante necesita un código universitario y se lista "Apellidos, Nombres"', () => {
    const e = new Estudiante({ id: 'e', codigo: 'up-25001', apellidos: 'Rivera Paz', nombres: 'Ana Lucía' });
    assert.equal(e.codigo, 'UP-25001');
    assert.equal(e.nombreCompleto, 'Rivera Paz, Ana Lucía');
    assert.equal(e.nombreCorto, 'Ana Rivera');
    assert.throws(() => new Estudiante({ id: 'e', codigo: '123', apellidos: 'A b', nombres: 'C' }), (err) => err.campo === 'codigo');
    e.darDeBaja();
    assert.throws(() => e.darDeBaja(), ErrorReglaNegocio);
  });

  it('el docente lleva un título reconocido', () => {
    const d = new Docente({ id: 'd', titulo: 'Ing.', nombres: 'María', apellidos: 'Suárez' });
    assert.equal(d.nombreCompleto, 'Ing. María Suárez');
    assert.throws(() => new Docente({ id: 'd', titulo: 'Sr.', nombres: 'X', apellidos: 'Y' }), (err) => err.campo === 'titulo');
  });
});

describe('Aggregate Curso', () => {
  it('ordena su horario y no admite bloques propios superpuestos', () => {
    const c = new Curso(datosPoo());
    assert.deepEqual(c.horario.map((b) => b.dia), [1, 3, 5]);
    assert.throws(() => c.agregarBloque(new BloqueHorario({ dia: 1, inicio: '09:00', fin: '10:00' })), /Se superpone/);
    assert.ok(c.tieneClaseEl(5) && !c.tieneClaseEl(2));
    c.quitarBloque({ dia: '5', inicio: '08:00' });
    assert.equal(c.horario.length, 2);
  });

  it('valida grupo y cupo', () => {
    assert.equal(new Curso(datosPoo({ grupo: ' z1 ' })).grupo, 'Z1');
    assert.throws(() => new Curso(datosPoo({ grupo: 'GRUPO-A' })), (e) => e.campo === 'grupo');
    assert.throws(() => new Curso(datosPoo({ cupo: 0 })), (e) => e.campo === 'cupo');
  });
});

describe('Entidad Inscripcion', () => {
  it('está vigente desde su fecha hasta el retiro (sin incluirlo)', () => {
    const i = new Inscripcion({ id: 'i', estudianteId: 'e', cursoId: 'c', fecha: '2026-08-10' });
    assert.ok(!i.vigenteEn('2026-08-09') && i.vigenteEn('2026-08-10'));
    i.retirar('2026-10-01');
    assert.ok(i.vigenteEn('2026-09-30') && !i.vigenteEn('2026-10-01'));
    assert.throws(() => i.retirar('2026-10-02'), ErrorReglaNegocio);
  });
});

describe('Aggregate SesionAsistencia (clase)', () => {
  it('inicia a todos como presentes y se identifica por curso, fecha e inicio', () => {
    const s = SesionAsistencia.iniciar({ cursoId: 'poo', fecha: '2026-11-20', inicio: '08:00', tipo: 'practica' }, ['e1', 'e2']);
    assert.equal(s.id, 'poo:2026-11-20:08:00');
    assert.deepEqual(s.conteo(), { presente: 2, tardanza: 0, ausente: 0, licencia: 0 });
    assert.equal(s.registrada, false);
  });

  it('no registra licencias sin motivo e indica quiénes faltan', () => {
    const s = SesionAsistencia.iniciar({ cursoId: 'poo', fecha: '2026-11-20', inicio: '08:00' }, ['e1', 'e2']);
    s.marcar('e2', 'licencia', 'ok');
    assert.throws(() => s.registrar(momento), (e) => e instanceof ErrorValidacion && e.detalles.estudiantes[0] === 'e2');
    s.marcar('e2', 'licencia', 'Cita médica');
    s.registrar(momento);
    assert.equal(s.registradaEn, momento);
  });

  it('el motivo solo se guarda en licencias y no marca a quien no está en la clase', () => {
    const s = SesionAsistencia.iniciar({ cursoId: 'poo', fecha: '2026-11-20', inicio: '08:00' }, ['e1']);
    s.marcar('e1', 'ausente', 'no debería guardarse');
    assert.equal(s.registroDe('e1').justificacion, '');
    assert.throws(() => s.marcar('zz', 'presente'), /no figura/);
  });

  it('se sincroniza con los inscritos vigentes', () => {
    const s = SesionAsistencia.iniciar({ cursoId: 'poo', fecha: '2026-11-20', inicio: '08:00' }, ['e1', 'e2']);
    s.marcar('e1', 'tardanza');
    s.sincronizar(['e1', 'e3']);
    assert.deepEqual(s.registros.map((r) => [r.estudianteId, r.estado]), [['e1', 'tardanza'], ['e3', 'presente']]);
    assert.deepEqual(s.conteo(new Set(['e3'])), { presente: 1, tardanza: 0, ausente: 0, licencia: 0 });
  });
});

describe('Aggregate Planilla mensual (circuito oficial)', () => {
  it('borrador → enviada → validada, y queda bloqueada', () => {
    const p = new Planilla({ cursoId: 'poo', mes: '2026-11' });
    assert.equal(p.id, 'poo:2026-11');
    assert.equal(p.bloqueada, false);
    p.enviar({ actor, momento });
    assert.ok(p.bloqueada);
    p.validar({ actor: 'Coordinación', momento });
    assert.equal(p.estado, EstadoPlanilla.VALIDADA);
    assert.deepEqual(p.eventos.map((e) => e.tipo), ['enviada', 'validada']);
  });

  it('no se envía con clases sin registrar', () => {
    const p = new Planilla({ cursoId: 'poo', mes: '2026-11' });
    assert.throws(() => p.enviar({ actor, momento, clasesSinRegistrar: 2 }), /Faltan 2 clase/);
    assert.equal(p.estado, EstadoPlanilla.BORRADOR);
  });

  it('observar exige motivo y devuelve la planilla al docente, que puede reenviarla', () => {
    const p = new Planilla({ cursoId: 'poo', mes: '2026-11' });
    p.enviar({ actor, momento });
    assert.throws(() => p.observar({ actor: 'C', momento, motivo: 'mal' }), (e) => e.campo === 'motivo');
    p.observar({ actor: 'C', momento, motivo: 'Falta la clase del 13 de noviembre' });
    assert.equal(p.bloqueada, false);
    assert.equal(p.ultimoEvento.nota, 'Falta la clase del 13 de noviembre');
    p.enviar({ actor, momento });
    assert.equal(p.estado, EstadoPlanilla.ENVIADA);
  });

  it('respeta las transiciones permitidas', () => {
    const p = new Planilla({ cursoId: 'poo', mes: '2026-11' });
    assert.throws(() => p.validar({ actor, momento }), ErrorReglaNegocio);
    assert.throws(() => p.reabrir({ actor, momento, motivo: 'Corrección de un error' }), ErrorReglaNegocio);
    p.enviar({ actor, momento });
    assert.throws(() => p.enviar({ actor, momento }), ErrorReglaNegocio);
    p.validar({ actor, momento });
    p.reabrir({ actor, momento, motivo: 'Corrección por licencia tardía' });
    assert.equal(p.estado, EstadoPlanilla.OBSERVADA);
    assert.throws(() => new Planilla({ cursoId: 'poo', mes: '2026-13' }), (e) => e.campo === 'mes');
  });
});

describe('Entidad SolicitudExcepcion', () => {
  const nueva = () => new SolicitudExcepcion({
    id: 'x', estudianteId: 'e1', cursoId: 'poo', motivo: 'Internación por apendicitis', respaldo: 'Certificado médico', creadaEn: momento,
  });

  it('valida motivo y respaldo', () => {
    assert.throws(() => new SolicitudExcepcion({ id: 'x', estudianteId: 'e', cursoId: 'c', motivo: 'corto', respaldo: 'Cert' }), (e) => e.campo === 'motivo');
  });

  it('se aprueba una sola vez', () => {
    const s = nueva();
    s.aprobar({ actor: 'Coordinación', momento });
    assert.equal(s.estado, EstadoExcepcion.APROBADA);
    assert.throws(() => s.rechazar({ actor: 'C', momento, observacion: 'x' }), /ya fue resuelta/);
  });

  it('el rechazo exige una observación', () => {
    const s = nueva();
    assert.throws(() => s.rechazar({ actor: 'C', momento }), (e) => e.campo === 'observacion');
    s.rechazar({ actor: 'C', momento, observacion: 'El certificado no corresponde a las fechas' });
    assert.equal(s.resolucion.observacion, 'El certificado no corresponde a las fechas');
  });
});
