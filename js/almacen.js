/* Datos locales: partidas guardadas, preferencias y cache de contenido remoto.
 * Recibe el almacen por parametro para poder probarlo sin navegador.
 */
const CLAVE_PARTIDAS = 'nexo.partidas';
const CLAVE_PREFS = 'nexo.preferencias';
const CLAVE_CONTENIDO = 'nexo.contenido';
const MAX_PARTIDAS = 100;

export function crearAlmacen(storage) {
  const leer = (k, def) => {
    try { const v = storage.getItem(k); return v ? JSON.parse(v) : def; }
    catch { return def; }
  };
  const escribir = (k, v) => { try { storage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

  return {
    listarPartidas: () => leer(CLAVE_PARTIDAS, []),
    guardarPartida(p) {
      const lista = leer(CLAVE_PARTIDAS, []);
      const registro = { id: 'p' + Date.now().toString(36), guardadaEn: new Date().toISOString(), ...p };
      lista.unshift(registro);
      escribir(CLAVE_PARTIDAS, lista.slice(0, MAX_PARTIDAS));
      return registro;
    },
    borrarPartida(id) {
      escribir(CLAVE_PARTIDAS, leer(CLAVE_PARTIDAS, []).filter((p) => p.id !== id));
    },
    obtenerPartida: (id) => leer(CLAVE_PARTIDAS, []).find((p) => p.id === id) || null,
    preferencias: () => leer(CLAVE_PREFS, { nivel: 2, modo: 'ia', tableroGirado: false, notificaciones: false }),
    guardarPreferencias(p) { escribir(CLAVE_PREFS, { ...this.preferencias(), ...p }); },
    contenidoCache: () => leer(CLAVE_CONTENIDO, null),
    guardarContenidoCache(c) { escribir(CLAVE_CONTENIDO, { ...c, cacheadoEn: new Date().toISOString() }); },
  };
}
