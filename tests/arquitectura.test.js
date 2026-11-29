/**
 * Prueba de arquitectura: verifica automáticamente la regla de dependencias
 * de la Arquitectura Cebolla. Si alguien importa infraestructura desde el
 * dominio (o UI desde la aplicación), esta prueba falla.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'src');

// Capa -> capas a las que SÍ puede depender (siempre hacia el centro).
const PERMITIDAS = {
  domain: ['domain'],
  application: ['application', 'domain'],
  infrastructure: ['infrastructure', 'application', 'domain'],
  presentation: ['presentation', 'application', 'domain'],
};

const archivos = (dir) => readdirSync(dir).flatMap((n) => {
  const ruta = join(dir, n);
  return statSync(ruta).isDirectory() ? archivos(ruta) : ruta.endsWith('.js') ? [ruta] : [];
});

const capaDe = (ruta) => relative(SRC, ruta).split(sep)[0];

const importsDe = (ruta) => [...readFileSync(ruta, 'utf8').matchAll(/^\s*import\s[^'"]*['"]([^'"]+)['"]/gm)].map((m) => m[1]);

describe('Arquitectura Cebolla: regla de dependencias', () => {
  for (const capa of Object.keys(PERMITIDAS)) {
    it(`"${capa}" solo depende de: ${PERMITIDAS[capa].join(', ')}`, () => {
      const violaciones = [];
      for (const archivo of archivos(join(SRC, capa))) {
        for (const imp of importsDe(archivo)) {
          assert.ok(imp.startsWith('.'), `${relative(SRC, archivo)} importa un paquete externo: ${imp}`);
          const destino = capaDe(resolve(dirname(archivo), imp));
          if (!PERMITIDAS[capa].includes(destino)) violaciones.push(`${relative(SRC, archivo)} -> ${imp}`);
        }
      }
      assert.deepEqual(violaciones, []);
    });
  }

  it('el dominio y la aplicación no usan APIs del navegador', () => {
    const prohibidas = /\b(window|document|localStorage|sessionStorage|fetch|HTMLElement)\b/;
    const culpables = [...archivos(join(SRC, 'domain')), ...archivos(join(SRC, 'application'))]
      .filter((a) => prohibidas.test(readFileSync(a, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')))
      .map((a) => relative(SRC, a));
    assert.deepEqual(culpables, []);
  });

  it('solo la raíz de composición conoce todas las capas', () => {
    const raiz = archivos(SRC).filter((a) => !Object.keys(PERMITIDAS).includes(capaDe(a))).map((a) => relative(SRC, a));
    assert.deepEqual(raiz.sort(), ['contenedor.js', 'main.js']);
  });
});
