// Genera capturas WebP (laptop 1440×900 y celular 390×844) con Chrome/Edge headless,
// usando el DevTools Protocol directamente (sin dependencias).
// Uso: node scripts/capturas.mjs <urlBase> <carpetaSalida> [prefijo]
import { spawn } from 'node:child_process';
import { mkdir, writeFile, rm, mkdtemp } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const [base = 'http://localhost:5173', salida = 'docs/capturas', prefijo = ''] = process.argv.slice(2);

const navegadores = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);
const ejecutable = navegadores.find((p) => existsSync(p));
if (!ejecutable) throw new Error('No se encontró Chrome/Edge. Define CHROME_PATH.');

const dispositivos = {
  laptop: { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false },
  celular: { width: 390, height: 844, deviceScaleFactor: 2, mobile: true },
};

// Cada vista: ruta (hash) y acciones opcionales a ejecutar antes de capturar.
// Se puede sobrescribir con VISTAS="nombre=ruta,nombre2=ruta2".
const vistas = process.env.VISTAS
  ? process.env.VISTAS.split(',').map((p) => { const i = p.indexOf('='); return { nombre: p.slice(0, i), ruta: p.slice(i + 1) }; })
  : [
    { nombre: 'inicio', ruta: '#/inicio', prefs: { rol: 'maestro' } },
    { nombre: 'hoy', ruta: '#/hoy', prefs: { rol: 'regencia' } },
    {
      nombre: 'lista',
      ruta: '#/lista',
      prefs: { rol: 'maestro', maestroId: 'm-justiniano' },
      // Marca algunas excepciones para mostrar la interacción real.
      accion: `(async () => {
        const filas = () => [...document.querySelectorAll('.alumno')];
        filas()[1]?.querySelector('[data-estado="falta"]')?.click();
        filas()[4]?.querySelector('[data-estado="atraso"]')?.click();
        const nota = filas()[4]?.querySelector('.nota');
        if (nota) { nota.value = 'Llegó 08:15'; nota.dispatchEvent(new Event('input', { bubbles: true })); nota.blur(); }
        window.scrollTo(0, 0);
      })()`,
    },
    { nombre: 'seguimiento', ruta: '#/seguimiento', prefs: { rol: 'regencia' } },
    { nombre: 'caso', ruta: '#/seguimiento/seg-1', prefs: { rol: 'regencia' } },
    { nombre: 'registro', ruta: '#/registro/pri3a', prefs: { rol: 'regencia' } },
    { nombre: 'resumen', ruta: '#/resumen', prefs: { rol: 'direccion' } },
    { nombre: 'centralizador', ruta: '#/centralizador?paralelo=sec6a&trimestre=2', prefs: { rol: 'direccion' } },
    { nombre: 'estudiante', ruta: '#/estudiante/pri3a-16', prefs: { rol: 'direccion' } },
  ];

const CLAVE_PREFERENCIAS = 'asistencia-escolar:v5:preferencias';

// Tema: TEMA=claro (por defecto) o TEMA=oscuro.
const tema = process.env.TEMA ?? 'claro';

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

async function abrirNavegador() {
  const perfil = await mkdtemp(join(tmpdir(), 'capturas-'));
  const puerto = 9300 + Math.floor(Math.random() * 500);
  const proceso = spawn(ejecutable, [
    '--headless=new', `--remote-debugging-port=${puerto}`, `--user-data-dir=${perfil}`,
    '--no-first-run', '--hide-scrollbars', 'about:blank',
  ], { stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    try {
      const lista = await (await fetch(`http://127.0.0.1:${puerto}/json/list`)).json();
      const pagina = lista.find((t) => t.type === 'page');
      if (pagina) return { proceso, perfil, ws: pagina.webSocketDebuggerUrl };
    } catch { /* aún arrancando */ }
    await esperar(200);
  }
  proceso.kill();
  throw new Error('El navegador no respondió');
}

function conectar(url) {
  const ws = new WebSocket(url);
  let id = 0;
  const pendientes = new Map();
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    // Acepta el aviso "¿salir sin guardar?" al pasar de una vista a otra.
    if (msg.method === 'Page.javascriptDialogOpening') {
      ws.send(JSON.stringify({ id: ++id, method: 'Page.handleJavaScriptDialog', params: { accept: true } }));
      return;
    }
    if (msg.id && pendientes.has(msg.id)) {
      const { resolve, reject } = pendientes.get(msg.id);
      pendientes.delete(msg.id);
      msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
    }
  };
  const enviar = (method, params = {}) => new Promise((resolve, reject) => {
    const n = ++id;
    pendientes.set(n, { resolve, reject });
    ws.send(JSON.stringify({ id: n, method, params }));
  });
  return new Promise((ok) => { ws.onopen = () => ok({ enviar, cerrar: () => ws.close() }); });
}

const { proceso, perfil, ws } = await abrirNavegador();
const cdp = await conectar(ws);
await mkdir(salida, { recursive: true });
try {
  await cdp.enviar('Page.enable');
  for (const [disp, metricas] of Object.entries(dispositivos)) {
    await cdp.enviar('Emulation.setDeviceMetricsOverride', metricas);
    for (const vista of vistas) {
      // Elige el rol (y la maestra) guardando la preferencia antes de cargar la vista.
      if (vista.prefs) {
        await cdp.enviar('Page.navigate', { url: `${base}/` });
        await esperar(800);
        await cdp.enviar('Runtime.evaluate', {
          expression: `localStorage.setItem('${CLAVE_PREFERENCIAS}', JSON.stringify(${JSON.stringify({ ...vista.prefs, tema })}))`,
        });
      }
      // Carga completa en cada vista (evita arrastrar estado de la anterior).
      await cdp.enviar('Page.navigate', { url: 'about:blank' });
      await esperar(300);
      await cdp.enviar('Page.navigate', { url: `${base}/${vista.ruta}` });
      await esperar(1200);
      if (vista.accion) {
        await cdp.enviar('Runtime.evaluate', { expression: vista.accion, awaitPromise: true });
        await esperar(500);
      }
      const { data } = await cdp.enviar('Page.captureScreenshot', { format: 'webp', quality: 90 });
      const archivo = join(salida, `${prefijo}${vista.nombre}-${disp}.webp`);
      await writeFile(archivo, Buffer.from(data, 'base64'));
      console.log('✔', archivo);
    }
  }
} finally {
  cdp.cerrar();
  proceso.kill();
  await esperar(300);
  await rm(perfil, { recursive: true, force: true }).catch(() => {});
}
