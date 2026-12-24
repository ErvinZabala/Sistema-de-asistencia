import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ErrorNoEncontrado, ErrorReglaNegocio, ErrorValidacion } from '../../src/domain/errores.js';
import { UnidadEducativa } from '../../src/domain/entidades/UnidadEducativa.js';
import { Paralelo } from '../../src/domain/entidades/Paralelo.js';
import { Maestro } from '../../src/domain/entidades/Maestro.js';
import { Estudiante } from '../../src/domain/entidades/Estudiante.js';
import { ListaDiaria } from '../../src/domain/entidades/ListaDiaria.js';
import { Licencia } from '../../src/domain/entidades/Licencia.js';
import { Seguimiento } from '../../src/domain/entidades/Seguimiento.js';
import { datosUnidad, unidadDePrueba } from '../dobles/index.js';

const estudiante = (cambios = {}) => new Estudiante({
  id: 'e1',
  rude: '8090000020261234',
  apellidos: 'Mamani Quispe',
  nombres: 'Ana Belén',
  fechaNacimiento: '2018-03-14',
  paraleloId: 'pri3a',
  ingreso: '2026-02-02',
  tutor: { nombre: 'Rosa Quispe', parentesco: 'Madre', telefono: '71234567' },
  ...cambios,
});

describe('UnidadEducativa', () => {
  it('valida el código SIE y el orden de los trimestres', () => {
    assert.throws(() => unidadDePrueba({ codigoSie: '1234' }), ErrorValidacion);
    const [t1, t2, t3] = datosUnidad().trimestres;
    assert.throws(() => unidadDePrueba({ trimestres: [t1, t3, t2] }), ErrorValidacion);
    assert.throws(() => unidadDePrueba({ trimestres: [t1, { ...t2, inicio: '2026-05-01' }] }), /después de que termina/);
    assert.throws(() => unidadDePrueba({ trimestres: [{ ...t1, inicio: '2025-02-03' }] }), /dentro de la gestión 2026/);
  });

  it('sabe qué días hay clases: lunes a viernes, en trimestre y sin feriado', () => {
    const u = unidadDePrueba();
    assert.ok(u.esDiaLectivo('2026-12-07'));
    assert.ok(!u.esDiaLectivo('2026-12-05'), 'sábado');
    assert.ok(!u.esDiaLectivo('2026-11-02'), 'Todos Santos');
    assert.ok(!u.esDiaLectivo('2026-05-09'), 'receso entre trimestres');
    assert.equal(u.motivoNoLectivo('2026-11-02'), 'Todos Santos');
    assert.deepEqual(u.diasLectivos('2026-10-30', '2026-11-03'), ['2026-10-30', '2026-11-03']);
  });

  it('ubica el trimestre vigente, también entre trimestres', () => {
    const u = unidadDePrueba();
    assert.equal(u.trimestreDe('2026-06-01').numero, 2);
    assert.equal(u.trimestreDe('2026-05-09'), null);
    assert.equal(u.trimestreVigente('2026-05-09').numero, 1);
    assert.equal(u.trimestreVigente('2026-01-10').numero, 1);
    assert.throws(() => u.trimestre(4), ErrorNoEncontrado);
  });

  it('no deja marcar dos veces las mismas fechas como no lectivas', () => {
    const u = unidadDePrueba();
    const n = u.agregarNoLectivo({ desde: '2026-07-06', hasta: '2026-07-17', motivo: 'Descanso pedagógico' });
    assert.equal(n.id, '2026-07-06:2026-07-17');
    assert.throws(() => u.agregarNoLectivo({ desde: '2026-07-10', motivo: 'Otro' }), /ya están marcadas/);
    assert.throws(() => u.agregarNoLectivo({ desde: '2026-07-20', hasta: '2026-07-19', motivo: 'Mal' }), ErrorValidacion);
    u.quitarNoLectivo(n.id);
    assert.ok(u.esDiaLectivo('2026-07-08'));
  });

  it('valida el día de registro: no futuro, lectivo y con trimestre abierto', () => {
    const u = unidadDePrueba();
    const hoy = '2026-12-07';
    assert.doesNotThrow(() => u.validarDiaDeRegistro('2026-12-04', hoy));
    assert.throws(() => u.validarDiaDeRegistro('2026-12-08', hoy), /futuro/);
    assert.throws(() => u.validarDiaDeRegistro('2026-11-02', hoy), /Todos Santos/);
    assert.throws(() => u.validarDiaDeRegistro('2026-12-06', hoy), /fin de semana/);
    assert.throws(() => u.validarDiaDeRegistro('2026-05-09', hoy), /fuera de los trimestres/);
    u.cerrarTrimestre(1, { actor: 'Dirección', momento: 'x', hoy });
    assert.throws(() => u.validarDiaDeRegistro('2026-03-02', hoy), ErrorReglaNegocio);
  });

  it('cierra un trimestre solo al terminar y sin listas pendientes', () => {
    const u = unidadDePrueba();
    assert.throws(() => u.cerrarTrimestre(3, { actor: 'D', momento: 'x', hoy: '2026-12-07' }), /cuando terminan sus clases/);
    assert.throws(() => u.cerrarTrimestre(2, { actor: 'D', momento: 'x', hoy: '2026-12-07', listasPendientes: 2 }), /Faltan 2 lista/);
    u.cerrarTrimestre(2, { actor: 'D', momento: 'x', hoy: '2026-12-07' });
    assert.equal(u.trimestre(2).cerradoPor, 'D');
    assert.throws(() => u.cerrarTrimestre(2, { actor: 'D', momento: 'x', hoy: '2026-12-07' }), /ya está cerrado/);
  });

  it('no deja quitar un feriado de un trimestre cerrado', () => {
    const u = unidadDePrueba({ noLectivos: [{ desde: '2026-03-23', motivo: 'Día del Mar' }] });
    u.cerrarTrimestre(1, { actor: 'D', momento: 'x', hoy: '2026-12-07' });
    assert.throws(() => u.quitarNoLectivo('2026-03-23:2026-03-23'), ErrorReglaNegocio);
  });

  it('actualiza las reglas de seguimiento conservando las demás', () => {
    const u = unidadDePrueba();
    u.actualizarReglas({ faltasSeguidas: 4 });
    assert.deepEqual(u.reglas.aPlano(), { faltasSeguidas: 4, faltasMes: 5, atrasosMes: 6, asistenciaMinima: 85 });
  });

  it('no acepta una gestión con datos institucionales vacíos', () => {
    assert.throws(() => new UnidadEducativa({ ...datosUnidad(), director: '' }), ErrorValidacion);
  });
});

describe('Paralelo y Maestro', () => {
  it('nombra el paralelo según el nivel y lo ordena inicial → secundaria', () => {
    const ini = new Paralelo({ id: 'a', nivel: 'inicial', grado: 2, letra: 'a' });
    const sec = new Paralelo({ id: 'b', nivel: 'secundaria', grado: 1, letra: 'B', turno: 'tarde' });
    assert.equal(ini.nombreCompleto, '2.ª sección A de Inicial');
    assert.equal(sec.nombre, '1.° B');
    assert.ok(ini.orden < sec.orden);
  });

  it('respeta los grados de cada nivel, las letras y los turnos', () => {
    assert.throws(() => new Paralelo({ id: 'x', nivel: 'inicial', grado: 3, letra: 'A' }), ErrorValidacion);
    assert.throws(() => new Paralelo({ id: 'x', nivel: 'primaria', grado: 1, letra: 'G' }), ErrorValidacion);
    assert.throws(() => new Paralelo({ id: 'x', nivel: 'primaria', grado: 1, letra: 'A', turno: 'noche' }), ErrorValidacion);
  });

  it('asigna la maestra responsable de pasar lista', () => {
    const p = new Paralelo({ id: 'a', nivel: 'primaria', grado: 3, letra: 'A' });
    assert.throws(() => p.asignarMaestro(null), ErrorValidacion);
    p.asignarMaestro('m1');
    assert.equal(p.maestroId, 'm1');
  });

  it('el teléfono de la maestra es opcional', () => {
    const m = new Maestro({ id: 'm1', nombres: 'Wilma', apellidos: 'Justiniano Rojas' });
    assert.equal(m.telefono, null);
    assert.equal(m.nombreCompleto, 'Wilma Justiniano Rojas');
    assert.equal(m.iniciales, 'WJ');
  });
});

describe('Estudiante', () => {
  it('normaliza el RUDE y exige la persona de contacto', () => {
    assert.equal(estudiante({ rude: '80900000ab12' }).rude, '80900000AB12');
    assert.throws(() => estudiante({ rude: '12-34' }), ErrorValidacion);
    assert.throws(() => estudiante({ tutor: null }), ErrorValidacion);
    assert.throws(() => estudiante({ tutor: { nombre: 'Rosa', parentesco: 'Vecina', telefono: '71234567' } }), /parentesco/);
    assert.throws(() => estudiante({ fechaNacimiento: '2026-03-01' }), /anterior a la inscripción/);
  });

  it('figura en las listas desde su inscripción y hasta antes de su retiro', () => {
    const e = estudiante({ ingreso: '2026-04-06' });
    assert.ok(!e.vigenteEn('2026-04-03'));
    assert.ok(e.vigenteEn('2026-04-06'));
    e.retirar({ fecha: '2026-10-26', motivo: 'Traslado a otra unidad' });
    assert.ok(e.vigenteEn('2026-10-23'));
    assert.ok(!e.vigenteEn('2026-10-26'));
    assert.ok(!e.activo);
    assert.throws(() => e.retirar({ fecha: '2026-11-01', motivo: 'Otra vez' }), ErrorReglaNegocio);
  });

  it('calcula la edad a una fecha', () => {
    const e = estudiante();
    assert.equal(e.edadEn('2026-03-13'), 7);
    assert.equal(e.edadEn('2026-03-14'), 8);
    assert.equal(e.nombreCompleto, 'Mamani Quispe, Ana Belén');
  });
});

describe('ListaDiaria', () => {
  it('empieza con todos presentes, salvo quienes tienen licencia', () => {
    const l = ListaDiaria.iniciar({ paraleloId: 'p', fecha: '2026-12-07' }, ['a', 'b', 'c'], new Map([['c', 'Cita médica']]));
    assert.equal(l.id, 'p:2026-12-07');
    assert.deepEqual(l.conteo(), { presente: 2, atraso: 0, falta: 0, licencia: 1 });
    assert.equal(l.registroDe('c').nota, 'Cita médica');
    assert.ok(!l.registrada);
  });

  it('marca excepciones y descarta la nota de los presentes', () => {
    const l = ListaDiaria.iniciar({ paraleloId: 'p', fecha: '2026-12-07' }, ['a', 'b']);
    l.marcar('a', 'atraso', 'Llegó 08:20');
    l.marcar('b', 'presente', 'ignorada');
    assert.equal(l.registroDe('a').nota, 'Llegó 08:20');
    assert.equal(l.registroDe('b').nota, '');
    assert.throws(() => l.marcar('z', 'falta'), ErrorNoEncontrado);
    assert.throws(() => l.marcar('a', 'tardanza'), ErrorValidacion);
    assert.throws(() => l.marcar('a', 'falta', 'x'.repeat(121)), /120 caracteres/);
  });

  it('no se registra con licencias sin motivo', () => {
    const l = ListaDiaria.iniciar({ paraleloId: 'p', fecha: '2026-12-07' }, ['a', 'b']);
    l.marcar('b', 'licencia', '');
    assert.throws(() => l.registrar({ actor: 'Prof. X', momento: 't' }), (e) => e.detalles.estudiantes[0] === 'b');
    l.marcar('b', 'licencia', 'Viaje familiar');
    assert.throws(() => l.registrar({ actor: '', momento: 't' }), /quién pasa lista/);
    l.registrar({ actor: 'Prof. X', momento: 't' });
    assert.ok(l.registrada);
  });

  it('se sincroniza con altas y retiros sin perder lo marcado', () => {
    const l = ListaDiaria.iniciar({ paraleloId: 'p', fecha: '2026-12-07' }, ['a', 'b']);
    l.marcar('a', 'falta');
    l.sincronizar(['a', 'c']);
    assert.deepEqual(l.registros.map((r) => [r.estudianteId, r.estado]), [['a', 'falta'], ['c', 'presente']]);
  });

  it('una lista vacía no se registra', () => {
    const l = new ListaDiaria({ paraleloId: 'p', fecha: '2026-12-07' });
    assert.throws(() => l.registrar({ actor: 'X', momento: 't' }), /no tiene estudiantes/);
    assert.throws(() => new ListaDiaria({ paraleloId: 'p', fecha: '2026-13-01' }), ErrorValidacion);
  });
});

describe('Licencia', () => {
  const datos = { id: 'l1', estudianteId: 'e1', desde: '2026-12-03', hasta: '2026-12-10', motivo: 'Reposo médico', solicitante: 'Rosa Quispe (madre)' };

  it('cubre sus días y dura como máximo 30', () => {
    const l = new Licencia(datos);
    assert.ok(l.cubre('2026-12-03') && l.cubre('2026-12-10'));
    assert.ok(!l.cubre('2026-12-11'));
    assert.throws(() => new Licencia({ ...datos, hasta: '2027-01-05' }), /máximo 30/);
    assert.throws(() => new Licencia({ ...datos, hasta: '2026-12-01' }), ErrorValidacion);
    assert.throws(() => new Licencia({ ...datos, motivo: '' }), ErrorValidacion);
  });

  it('de un solo día si no se indica el final', () => {
    assert.equal(new Licencia({ ...datos, hasta: undefined }).hasta, '2026-12-03');
  });
});

describe('Seguimiento', () => {
  const nuevo = () => new Seguimiento({ id: 's1', estudianteId: 'e1', abiertoEn: '2026-11-27', motivo: 'Faltas frecuentes', abiertoPor: 'Regencia' });
  const hoy = '2026-12-07';

  it('registra contactos con la familia dentro de las fechas del caso', () => {
    const s = nuevo();
    assert.ok(s.abierto);
    s.registrarAccion({ tipo: 'citacion', fecha: '2026-12-04', detalle: 'Citación para el viernes', actor: 'R' }, hoy);
    s.registrarAccion({ tipo: 'llamada', fecha: '2026-11-27', detalle: 'No contestó, mensaje de voz', actor: 'R' }, hoy);
    assert.deepEqual(s.acciones.map((a) => a.tipo), ['llamada', 'citacion']);
    assert.equal(s.ultimaAccion.tipo, 'citacion');
    assert.throws(() => s.registrarAccion({ tipo: 'llamada', fecha: '2026-11-20', detalle: 'Antes del caso', actor: 'R' }, hoy), /entre la apertura/);
    assert.throws(() => s.registrarAccion({ tipo: 'llamada', fecha: '2026-12-08', detalle: 'Mañana', actor: 'R' }, hoy), /entre la apertura/);
    assert.throws(() => s.registrarAccion({ tipo: 'fax', fecha: hoy, detalle: 'Tipo inválido', actor: 'R' }, hoy), ErrorValidacion);
  });

  it('se cierra con un resultado después de al menos un contacto', () => {
    const s = nuevo();
    assert.throws(() => s.cerrar({ resultado: 'retorno', fecha: hoy, actor: 'R' }, hoy), /al menos un contacto/);
    s.registrarAccion({ tipo: 'entrevista', fecha: '2026-12-01', detalle: 'Entrevista con la madre', actor: 'R' }, hoy);
    assert.throws(() => s.cerrar({ resultado: 'perdido', fecha: hoy, actor: 'R' }, hoy), ErrorValidacion);
    s.cerrar({ resultado: 'retorno', fecha: hoy, actor: 'R' }, hoy);
    assert.ok(!s.abierto);
    assert.equal(s.cierre.nota, null);
    assert.throws(() => s.registrarAccion({ tipo: 'llamada', fecha: hoy, detalle: 'Tarde', actor: 'R' }, hoy), ErrorReglaNegocio);
    assert.throws(() => s.cerrar({ resultado: 'retorno', fecha: hoy, actor: 'R' }, hoy), /ya está cerrado/);
  });

  it('exige un motivo claro para abrirse', () => {
    assert.throws(() => new Seguimiento({ id: 's', estudianteId: 'e', abiertoEn: hoy, motivo: 'x' }), ErrorValidacion);
  });
});
