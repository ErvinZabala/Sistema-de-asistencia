import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ListaDiaria } from '../../src/domain/entidades/ListaDiaria.js';
import { ReglasSeguimiento, TipoAlerta } from '../../src/domain/valores/ReglasSeguimiento.js';
import { historialDe, contar, faltasSeguidas, alertasDe, resumenDe } from '../../src/domain/servicios/Asistencia.js';
import { fechasEntre, diaDeSemana } from '../../src/domain/valores/Fecha.js';

/** Historial a partir de letras: 'PPAF' → presente, presente, atraso, falta en días hábiles desde `desde`. */
const ESTADO = { P: 'presente', A: 'atraso', F: 'falta', L: 'licencia' };
function historial(letras, desde = '2026-11-02') {
  const dias = fechasEntre(desde, '2026-12-31').filter((f) => diaDeSemana(f) <= 5);
  return [...letras].map((l, i) => ({ fecha: dias[i], estado: ESTADO[l], nota: '' }));
}
const reglas = new ReglasSeguimiento();

describe('Servicio de asistencia', () => {
  it('arma el historial de un estudiante solo con listas registradas, en orden', () => {
    const l1 = ListaDiaria.iniciar({ paraleloId: 'p', fecha: '2026-12-04' }, ['a']);
    l1.marcar('a', 'falta');
    l1.registrar({ actor: 'X', momento: 't' });
    const l2 = ListaDiaria.iniciar({ paraleloId: 'p', fecha: '2026-12-03' }, ['a']);
    l2.registrar({ actor: 'X', momento: 't' });
    const borrador = ListaDiaria.iniciar({ paraleloId: 'p', fecha: '2026-12-07' }, ['a']);
    assert.deepEqual(historialDe('a', [l1, borrador, l2]).map((h) => [h.fecha, h.estado]), [['2026-12-03', 'presente'], ['2026-12-04', 'falta']]);
    assert.deepEqual(historialDe('otro', [l1]), []);
  });

  it('cuenta por estado y por rango', () => {
    const h = historial('PPAFL');
    assert.deepEqual(contar(h), { presente: 2, atraso: 1, falta: 1, licencia: 1 });
    assert.deepEqual(contar(h, '2026-11-05'), { presente: 0, atraso: 0, falta: 1, licencia: 1 });
  });

  it('las faltas seguidas cuentan desde la última lista; la licencia no corta ni suma', () => {
    assert.equal(faltasSeguidas(historial('PFFF')), 3);
    assert.equal(faltasSeguidas(historial('PFFLF')), 3);
    assert.equal(faltasSeguidas(historial('FFFP')), 0);
    assert.equal(faltasSeguidas(historial('FAF')), 1);
    assert.equal(faltasSeguidas([]), 0);
  });

  it('alerta por faltas seguidas con prioridad máxima', () => {
    const a = alertasDe(historial('PPFFF'), reglas, { hoy: '2026-11-08' });
    assert.equal(a[0].tipo, TipoAlerta.FALTAS_SEGUIDAS);
    assert.equal(a[0].texto, '3 faltas seguidas');
  });

  it('alerta por faltas y atrasos acumulados en los últimos 30 días', () => {
    const h = historial('FPFPFPFPFAAAAAA');
    const tipos = alertasDe(h, reglas, { hoy: '2026-11-20' }).map((x) => x.tipo);
    assert.deepEqual(tipos, [TipoAlerta.FALTAS_MES, TipoAlerta.ATRASOS_MES]);
    // Un mes después las mismas marcas ya salieron de la ventana.
    assert.deepEqual(alertasDe(h, reglas, { hoy: '2026-12-31' }), []);
  });

  it('la alerta de atrasos se puede desactivar con 0', () => {
    const h = historial('AAAAAAAA');
    assert.equal(alertasDe(h, new ReglasSeguimiento({ atrasosMes: 0 }), { hoy: '2026-11-15' }).length, 0);
  });

  it('alerta por asistencia del trimestre bajo el mínimo', () => {
    const h = historial('PPPPPPPPFPFP'); // 10 de 12 = 83,3 %
    const [alerta] = alertasDe(h, reglas, { hoy: '2026-11-17', trimestre: { inicio: '2026-08-31', fin: '2026-12-11' } });
    assert.equal(alerta.tipo, TipoAlerta.ASISTENCIA_BAJA);
    assert.equal(alerta.texto, '83,3 % de asistencia en el trimestre');
  });

  it('resume días y porcentaje de un rango', () => {
    assert.deepEqual(resumenDe(historial('PAFL'), reglas, null, null), { presente: 1, atraso: 1, falta: 1, licencia: 1, dias: 4, porcentaje: 66.7 });
  });
});
