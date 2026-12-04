/* API propia de consulta. El mismo modulo responde en el navegador
 * (interceptado por el Service Worker) y en Node para las pruebas.
 * Endpoints de solo lectura, sin claves ni cuentas.
 */
import { LECCIONES, RETOS, FUENTE, VERSION_CONTENIDO } from './contenido.js';

export const RUTAS = ['/api/health', '/api/lessons', '/api/puzzles'];

export async function manejarAPI(url) {
  const ruta = '/' + String(url).split('?')[0].replace(/^https?:\/\/[^/]+/, '').replace(/^\/+/, '');
  const consultadoEn = new Date().toISOString();
  switch (ruta) {
    case '/api/health':
      return { estado: 'ok', servicio: 'Nexo Ajedrez API', version: VERSION_CONTENIDO, consultadoEn };
    case '/api/lessons':
      return { total: LECCIONES.length, fuente: FUENTE, consultadoEn, lecciones: LECCIONES };
    case '/api/puzzles':
      return { total: RETOS.length, fuente: FUENTE, consultadoEn, retos: RETOS };
    default:
      return null;
  }
}

/** Respuesta HTTP lista para el Service Worker. */
export async function respuestaAPI(url) {
  const datos = await manejarAPI(url);
  const cuerpo = JSON.stringify(datos ?? { error: 'Recurso no encontrado', rutas: RUTAS }, null, 2);
  return new Response(cuerpo, {
    status: datos ? 200 : 404,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-store',
      'X-Origen': 'service-worker',
    },
  });
}
