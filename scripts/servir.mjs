/* Servidor local de pruebas con las cabeceras necesarias para una PWA.
 * Ejecutar: npm start  ->  http://localhost:4173
 */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PUERTO = Number(process.env.PORT || 4173);
const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.pgn': 'text/plain; charset=utf-8',
};

createServer(async (req, res) => {
  try {
    let ruta = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (ruta.endsWith('/')) ruta += 'index.html';
    const archivo = join(raiz, normalize(ruta).replace(/^(\.\.[/\\])+/, ''));
    if (!archivo.startsWith(raiz)) { res.writeHead(403).end('Prohibido'); return; }
    const info = await stat(archivo).catch(() => null);
    const destino = info?.isDirectory() ? join(archivo, 'index.html') : archivo;
    const datos = await readFile(destino);
    const cab = { 'Content-Type': TIPOS[extname(destino)] || 'application/octet-stream' };
    if (destino.endsWith('sw.js')) cab['Service-Worker-Allowed'] = '/';
    if (destino.includes('api')) { cab['Access-Control-Allow-Origin'] = '*'; cab['Cache-Control'] = 'no-store'; cab['X-Origen'] = 'red'; }
    res.writeHead(200, cab).end(datos);
  } catch {
    const respaldo = await readFile(join(raiz, 'index.html')).catch(() => null);
    if (respaldo) res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(respaldo);
    else res.writeHead(404).end('No encontrado');
  }
}).listen(PUERTO, () => console.log(`Nexo Ajedrez en http://localhost:${PUERTO}`));
