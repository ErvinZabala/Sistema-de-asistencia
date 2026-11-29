// Servidor estático mínimo, sin dependencias, para desarrollo local.
// Uso: node scripts/serve.mjs [puerto] [carpeta]
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = resolve(process.argv[3] ?? join(dirname(fileURLToPath(import.meta.url)), '..'));
const puerto = Number(process.argv[2] ?? process.env.PORT ?? 5173);

const tipos = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
};

const servidor = createServer(async (req, res) => {
  try {
    const ruta = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let archivo = normalize(join(raiz, ruta));
    if (!archivo.startsWith(raiz)) { res.writeHead(403).end(); return; }
    if ((await stat(archivo).catch(() => null))?.isDirectory()) archivo = join(archivo, 'index.html');
    const cuerpo = await readFile(archivo);
    res.writeHead(200, { 'Content-Type': tipos[extname(archivo).toLowerCase()] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(cuerpo);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('No encontrado');
  }
});

// Si el puerto está ocupado (p. ej. otra instancia ya corriendo), prueba el siguiente.
const MAX_INTENTOS = 10;
let intento = 0;
servidor.on('error', (error) => {
  if (error.code === 'EADDRINUSE' && intento < MAX_INTENTOS) {
    console.log(`El puerto ${puerto + intento} está ocupado, probando ${puerto + intento + 1}…`);
    intento += 1;
    servidor.listen(puerto + intento);
    return;
  }
  console.error(`No se pudo iniciar el servidor: ${error.message}`);
  process.exit(1);
});
servidor.on('listening', () => {
  console.log(`\n  Gestor de Asistencias listo en  http://localhost:${servidor.address().port}\n  (Ctrl + C para detener)\n`);
});
servidor.listen(puerto);
