/* Generacion del lado del servidor.
 * 1. Escribe las respuestas de la API propia como recursos estaticos.
 * 2. Pre-renderiza el HTML de las lecciones dentro de index.html, de modo que
 *    la vista Aprender exista antes de que el navegador ejecute JavaScript.
 * Ejecutar: npm run build
 */
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { manejarAPI, RUTAS } from '../js/api.js';
import { LECCIONES } from '../js/contenido.js';

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const escapar = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

mkdirSync(resolve(raiz, 'api'), { recursive: true });
for (const ruta of RUTAS) {
  const datos = await manejarAPI(ruta);
  const archivo = resolve(raiz, ruta.replace(/^\//, '') + '.json');
  writeFileSync(archivo, JSON.stringify(datos, null, 2) + '\n', 'utf8');
  console.log('API generada:', ruta + '.json');
}

const html = LECCIONES.map((l) => `      <details class="leccion">
        <summary>${escapar(l.titulo)}<span class="pildora">${escapar(l.nivel)}</span></summary>
        <div class="cuerpo">
          <p>${escapar(l.resumen)}</p>
          <ul>${l.puntos.map((p) => `<li>${escapar(p)}</li>`).join('')}</ul>
          <p><strong>Practica:</strong> ${escapar(l.practica)}</p>
        </div>
      </details>`).join('\n');

const indice = resolve(raiz, 'index.html');
let texto = readFileSync(indice, 'utf8');
const ini = '<!-- CONTENIDO-PRERENDERIZADO-INICIO -->';
const fin = '<!-- CONTENIDO-PRERENDERIZADO-FIN -->';
const bloque = `${ini}
    <div id="lecciones" data-generado="${new Date().toISOString()}">
${html}
    </div>
    ${fin}`;
const esc = (s) => s.replace(/[-[\]{}()*+?.,\\^$|#]/g, '\\$&');
const re = new RegExp(esc(ini) + '[\\s\\S]*?' + esc(fin));
if (!re.test(texto)) { console.error('No se encontraron las marcas de pre-renderizado'); process.exit(1); }
texto = texto.replace(re, bloque);
writeFileSync(indice, texto, 'utf8');
console.log('Vista Aprender pre-renderizada en index.html:', LECCIONES.length, 'lecciones');
