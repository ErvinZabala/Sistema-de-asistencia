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
  ? process.env.VISTAS.split(',').map((p) => { const [nombre, ruta] = p.split('='); return { nombre, ruta }; })
  : [
    { nombre: 'inicio', ruta: '#/', institucion: 'uni-horizonte' },
    {
      nombre: 'curso',
      ruta: '#/curso/poo',
      institucion: 'uni-horizonte',
      // Reabre la clase (si ya estaba guardada) y marca algunos estados para mostrar la interacción real.
      accion: `(async () => {
        document.querySelector('[data-accion="editar"]')?.click();
        await new Promise((r) => setTimeout(r, 700));
        const t = [...document.querySelectorAll('estudiante-asistencia')];
        t[0]?.querySelector('[data-estado="tardanza"]')?.click();
        t[2]?.querySelector('[data-estado="ausente"]')?.click();
        t[1]?.querySelector('[data-estado="licencia"]')?.click();
        const area = t[1]?.querySelector('textarea');
        if (area) { area.value = 'Cita médica con certificado'; area.dispatchEvent(new Event('input', { bubbles: true })); area.blur(); }
        document.querySelectorAll('.toast').forEach((t) => t.remove());
        window.scrollTo(0, 0);
      })()`,
    },
    { nombre: 'reporte', ruta: '#/curso/poo/reporte', institucion: 'uni-horizonte' },
    { nombre: 'horario', ruta: '#/horario', institucion: 'uni-horizonte' },
    { nombre: 'estructura', ruta: '#/estructura', institucion: 'uni-horizonte' },
    { nombre: 'colegio-inicio', ruta: '#/', institucion: 'ue-arcoiris' },
    { nombre: 'colegio-horario', ruta: '#/horario', institucion: 'ue-arcoiris' },
    { nombre: 'configuracion', ruta: '#/configuracion', institucion: 'ue-arcoiris' },
  ];

const CLAVE_PREFERENCIAS = 'gestor-asistencias:v3:preferencias';

// Tema: TEMA=light (por defecto) o TEMA=dark.
const tema = process.env.TEMA ?? 'light';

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
  await cdp.enviar('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: tema }] });
  for (const [disp, metricas] of Object.entries(dispositivos)) {
    await cdp.enviar('Emulation.setDeviceMetricsOverride', metricas);
    for (const vista of vistas) {
      // Elige la institución activa guardando la preferencia antes de cargar la vista.
      if (vista.institucion) {
        await cdp.enviar('Page.navigate', { url: `${base}/` });
        await esperar(800);
        await cdp.enviar('Runtime.evaluate', {
          expression: `localStorage.setItem('${CLAVE_PREFERENCIAS}', JSON.stringify({ institucionActiva: '${vista.institucion}' }))`,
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
