/* Nexo Ajedrez - controlador de la interfaz web.
 * Vistas renderizadas en el cliente sobre el HTML pre-generado en el servidor.
 */
import {
  nuevaPartida, movimientosLegales, buscarMovimiento, mover, estadoPartida,
  aFEN, aAlgebraica, aIndice, enJaque, aPGN, mejorMovimiento, pista,
  casillaRey, file, rank,
} from './engine.js';
import { crearAlmacen } from './almacen.js';
import { LECCIONES as LEC_LOCAL, RETOS as RET_LOCAL, FUENTE as FUENTE_LOCAL } from './contenido.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));
// Blancas con glifo de contorno, negras con glifo solido: se distinguen a simple vista
const GLIFOS_B = { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙' };
const GLIFOS_N = { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', P: '♟' };

const almacen = crearAlmacen(window.localStorage);
const prefs = almacen.preferencias();

let partida = nuevaPartida();
let seleccion = null;
let legalesSel = [];
let girado = !!prefs.tableroGirado;
let modo = prefs.modo || 'ia';
let nivel = Number(prefs.nivel) || 2;
let pensando = false;
let vibrar = prefs.vibrar !== false;
let promoPendiente = null;
let flujoCamara = null;
let contenido = null;
let retoActivo = null;

/* ==================== navegacion ==================== */
function ir(vista) {
  $$('.vista').forEach((v) => v.classList.toggle('activa', v.id === 'vista-' + vista));
  $$('.nav button').forEach((b) => {
    if (b.dataset.ir === vista) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
  if (vista === 'partidas') pintarPartidas();
  if (vista === 'inicio') pintarResumen();
}
document.addEventListener('click', (ev) => {
  const btn = ev.target.closest('[data-ir]');
  if (btn) { ir(btn.dataset.ir); return; }
  const acc = ev.target.closest('[data-accion]');
  if (acc) acciones[acc.dataset.accion]?.(acc);
});

/* ==================== tablero ==================== */
function construirTablero() {
  const t = $('#tablero');
  t.innerHTML = '';
  for (let v = 0; v < 64; v++) {
    const i = girado ? 63 - v : v;
    const b = document.createElement('button');
    b.className = 'casilla' + ((file(i) + rank(i)) % 2 ? ' oscura' : '');
    b.dataset.i = String(i);
    b.setAttribute('role', 'gridcell');
    t.appendChild(b);
  }
}

function pintarTablero() {
  const r = estadoPartida(partida);
  const reyJaque = enJaque(partida) ? casillaRey(partida.tablero, partida.turno) : -1;
  const ultima = partida.historial.at(-1);
  $$('#tablero .casilla').forEach((c) => {
    const i = Number(c.dataset.i);
    const p = partida.tablero[i];
    const mov = legalesSel.find((m) => m.hasta === i);
    c.className = 'casilla' + ((file(i) + rank(i)) % 2 ? ' oscura' : '')
      + (i === seleccion ? ' sel' : '')
      + (i === reyJaque ? ' jaque' : '')
      + (mov && mov.captura ? ' captura' : '')
      + (ultima && (i === ultima.desde || i === ultima.hasta) ? ' ultima' : '');
    let html = '';
    if (p) {
      const blanca = p === p.toUpperCase();
      const glifo = blanca ? GLIFOS_B[p.toUpperCase()] : GLIFOS_N[p.toUpperCase()];
      html += `<span class="${blanca ? 'pieza-b' : 'pieza-n'}">${glifo}</span>`;
    }
    if (mov && !mov.captura) html += '<span class="punto"></span>';
    if (rank(i) === 7) html += `<span class="coord">${aAlgebraica(i)[0]}</span>`;
    c.innerHTML = html;
    c.setAttribute('aria-label', aAlgebraica(i) + (p ? ', ' + (p === p.toUpperCase() ? 'blanca' : 'negra') : ', vacia'));
  });

  $('#bolitaTurno').className = 'bolita' + (partida.turno === 'b' ? ' negras' : '');
  $('#textoTurno').textContent = r.fin ? 'Partida terminada' : `Turno de las ${partida.turno === 'w' ? 'blancas' : 'negras'}`;
  $('#pildoraModo').textContent = modo === 'ia' ? `Rival automatico (${['', 'principiante', 'intermedio', 'avanzado'][nivel]})` : 'Dos jugadores';
  pintarHistorial();
  anunciarEstado(r);
}

function pintarHistorial() {
  const h = partida.historial;
  if (!h.length) { $('#historial').textContent = 'Sin jugadas.'; return; }
  let txt = '';
  let n = 1;
  for (let i = 0; i < h.length; i += 2) {
    txt += `<b>${n}.</b> ${h[i].san} ${h[i + 1] ? h[i + 1].san : ''}  `;
    n++;
  }
  const el = $('#historial');
  el.innerHTML = txt;
  el.scrollTop = el.scrollHeight;
}

function anunciarEstado(r) {
  const a = $('#aviso');
  if (r.fin) {
    const textos = {
      mate: `Jaque mate. Ganan las ${r.ganador === 'w' ? 'blancas' : 'negras'}.`,
      ahogado: 'Tablas por rey ahogado.',
      repeticion: 'Tablas por triple repeticion.',
      '50-movimientos': 'Tablas por la regla de 50 movimientos.',
      'material-insuficiente': 'Tablas por material insuficiente.',
    };
    a.textContent = textos[r.tipo] || 'Partida terminada.';
    a.className = '';
  } else if (r.tipo === 'jaque') {
    a.textContent = 'Jaque.';
    a.className = '';
  } else if (!a.dataset.sostener) {
    a.textContent = '';
  }
  delete a.dataset.sostener;
}

function mensaje(txt, ok = false) {
  const a = $('#aviso');
  a.textContent = txt;
  a.className = ok ? 'ok' : '';
  a.dataset.sostener = '1';
}

function zumbar(ms) {
  if (vibrar && navigator.vibrate) { try { navigator.vibrate(ms); } catch {} }
}

/* ==================== interaccion con el tablero ==================== */
$('#tablero')?.addEventListener('click', (ev) => {
  const c = ev.target.closest('.casilla');
  if (!c) return;
  const i = Number(c.dataset.i);
  if (pensando || estadoPartida(partida).fin) return;
  if (modo === 'ia' && partida.turno !== 'w') return;

  const destino = legalesSel.find((m) => m.hasta === i);
  if (destino) {
    if (destino.promo) { promoPendiente = { desde: seleccion, hasta: i }; $('#dlgPromo').showModal(); return; }
    ejecutar(destino);
    return;
  }
  const p = partida.tablero[i];
  if (p && (p === p.toUpperCase() ? 'w' : 'b') === partida.turno) {
    seleccion = i;
    legalesSel = movimientosLegales(partida, i);
    if (!legalesSel.length) mensaje('Esa pieza no tiene jugadas legales.');
  } else {
    seleccion = null; legalesSel = [];
  }
  pintarTablero();
});

$('#dlgPromo')?.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-promo]');
  if (!b || !promoPendiente) return;
  const m = buscarMovimiento(partida, promoPendiente.desde, promoPendiente.hasta, b.dataset.promo);
  $('#dlgPromo').close();
  promoPendiente = null;
  if (m) ejecutar(m);
});

function ejecutar(m) {
  const eraCaptura = !!m.captura;
  partida = mover(partida, m);
  seleccion = null; legalesSel = [];
  zumbar(eraCaptura ? 40 : 15);
  guardarCurso();
  pintarTablero();

  if (retoActivo) { verificarReto(); return; }

  const r = estadoPartida(partida);
  if (r.fin) { zumbar([60, 50, 120]); return; }
  if (modo === 'ia' && partida.turno === 'b') responderIA();
}

function responderIA() {
  pensando = true;
  mensaje('El rival esta pensando…');
  setTimeout(() => {
    const m = mejorMovimiento(partida, nivel);
    pensando = false;
    if (!m) { pintarTablero(); return; }
    partida = mover(partida, m);
    guardarCurso();
    const a = document.querySelector('#aviso');
    a.textContent = ''; delete a.dataset.sostener;
    pintarTablero();
    const r = estadoPartida(partida);
    if (r.tipo === 'jaque') zumbar([30, 40, 30]);
    if (r.fin) zumbar([60, 50, 120]);
  }, 180);
}

/* ==================== acciones ==================== */
const acciones = {
  'nueva-ia'() { modo = 'ia'; $('#selModo').value = 'ia'; reiniciar(); ir('jugar'); },
  'nueva-2j'() { modo = '2j'; $('#selModo').value = '2j'; reiniciar(); ir('jugar'); },
  reiniciar() { reiniciar(); },
  girar() { girado = !girado; almacen.guardarPreferencias({ tableroGirado: girado }); construirTablero(); pintarTablero(); },
  deshacer() {
    const pasos = modo === 'ia' && partida.historial.length > 1 ? 2 : 1;
    const jugadas = partida.historial.slice(0, Math.max(0, partida.historial.length - pasos));
    let e = nuevaPartida(partida.fenInicial);
    for (const j of jugadas) {
      const m = buscarMovimiento(e, j.desde, j.hasta, j.promo || 'Q');
      if (m) e = mover(e, m);
    }
    partida = e; seleccion = null; legalesSel = [];
    guardarCurso(); pintarTablero();
    mensaje('Jugada deshecha.', true);
  },
  pista() {
    if (estadoPartida(partida).fin) return;
    const m = pista(partida);
    if (!m) return;
    seleccion = m.desde;
    legalesSel = [m];
    pintarTablero();
    mensaje(`Sugerencia: ${aAlgebraica(m.desde)} a ${aAlgebraica(m.hasta)}.`, true);
  },
  guardar() {
    if (!partida.historial.length) { mensaje('Realiza al menos una jugada antes de guardar.'); ir('jugar'); return; }
    const nombre = ($('#nombrePartida')?.value || '').trim() || `Partida del ${new Date().toLocaleDateString('es-MX')}`;
    const r = estadoPartida(partida);
    almacen.guardarPartida({
      nombre, fen: aFEN(partida), pgn: aPGN(partida, { blancas: 'Jugador', negras: modo === 'ia' ? 'Rival automatico' : 'Jugador 2' }),
      jugadas: partida.historial.length, modo, nivel, resultado: r.fin ? r.tipo : 'en curso',
    });
    if ($('#nombrePartida')) $('#nombrePartida').value = '';
    zumbar(30);
    pintarPartidas(); pintarResumen();
    mensaje('Partida guardada en el dispositivo.', true);
    ir('partidas');
  },
  pgn() {
    const texto = aPGN(partida, { blancas: 'Jugador', negras: modo === 'ia' ? 'Rival automatico' : 'Jugador 2' });
    descargar('nexo-ajedrez.pgn', texto);
    mensaje('Archivo PGN generado.', true);
  },
  continuar() { ir('jugar'); },
  'recargar-api'() { cargarContenido(true); },
  async 'ver-salud'() {
    const d = await consultar('api/health.json');
    $('#estadoConsulta').innerHTML = d
      ? `Servicio <strong>${d.datos.servicio}</strong>, version ${d.datos.version}.<br><span class="etiqueta">Origen: ${d.origen} · ${new Date(d.datos.consultadoEn).toLocaleString('es-MX')}</span>`
      : 'No fue posible consultar el estado de la API.';
  },
};

function reiniciar() {
  partida = nuevaPartida();
  seleccion = null; legalesSel = []; retoActivo = null; pensando = false;
  localStorage.removeItem('nexo.curso');
  pintarTablero(); pintarResumen();
  mensaje('Partida nueva.', true);
}

function guardarCurso() {
  try {
    localStorage.setItem('nexo.curso', JSON.stringify({
      fenInicial: partida.fenInicial,
      jugadas: partida.historial.map((j) => ({ d: j.desde, h: j.hasta, p: j.promo || null })),
      modo, nivel, actualizado: Date.now(),
    }));
  } catch {}
}

function restaurarCurso() {
  try {
    const d = JSON.parse(localStorage.getItem('nexo.curso') || 'null');
    if (!d || !d.jugadas?.length) return false;
    let e = nuevaPartida(d.fenInicial);
    for (const j of d.jugadas) {
      const m = buscarMovimiento(e, j.d, j.h, j.p || 'Q');
      if (!m) return false;
      e = mover(e, m);
    }
    partida = e; modo = d.modo || modo; nivel = d.nivel || nivel;
    return true;
  } catch { return false; }
}

function descargar(nombre, texto) {
  const url = URL.createObjectURL(new Blob([texto], { type: 'text/plain;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = nombre; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/* ==================== datos remotos + locales + offline ==================== */
async function consultar(ruta) {
  try {
    const res = await fetch(ruta, { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return { datos: await res.json(), origen: res.headers.get('X-Origen') === 'cache' ? 'cache del Service Worker' : 'red (API propia)' };
  } catch {
    return null;
  }
}

async function cargarContenido(forzar = false) {
  const est = $('#estadoConsulta');
  if (est) est.textContent = 'Consultando la API…';
  const lec = await consultar('api/lessons.json');
  const ret = await consultar('api/puzzles.json');

  if (lec && ret) {
    contenido = { lecciones: lec.datos.lecciones, retos: ret.datos.retos, fuente: lec.datos.fuente, origen: lec.origen, consultadoEn: lec.datos.consultadoEn };
    almacen.guardarContenidoCache(contenido);
  } else {
    const cache = almacen.contenidoCache();
    contenido = cache
      ? { ...cache, origen: 'datos locales guardados el ' + new Date(cache.cacheadoEn).toLocaleString('es-MX') }
      : { lecciones: LEC_LOCAL, retos: RET_LOCAL, fuente: FUENTE_LOCAL, origen: 'copia incluida en la aplicacion', consultadoEn: new Date().toISOString() };
  }
  pintarContenido();
  pintarResumen();
}

function pintarContenido() {
  const c = contenido;
  if ($('#estadoConsulta')) {
    $('#estadoConsulta').innerHTML =
      `${c.lecciones.length} lecciones y ${c.retos.length} retos.<br><span class="etiqueta">Origen: ${c.origen}</span>`;
  }
  $('#lecciones').innerHTML = c.lecciones.map((l) => `
    <details class="leccion">
      <summary>${escapar(l.titulo)}<span class="pildora">${escapar(l.nivel)}</span></summary>
      <div class="cuerpo">
        <p>${escapar(l.resumen)}</p>
        <ul>${l.puntos.map((p) => `<li>${escapar(p)}</li>`).join('')}</ul>
        <p><strong>Practica:</strong> ${escapar(l.practica)}</p>
      </div>
    </details>`).join('');

  $('#retos').innerHTML = c.retos.map((r) => `
    <div class="item">
      <div class="crece">
        <div class="titulo">${escapar(r.titulo)}<span class="pildora">${escapar(r.nivel)}</span></div>
        <div class="meta">Mate en una jugada</div>
        <div class="fen">${escapar(r.fen)}</div>
      </div>
      <button class="btn pequeno primario" data-reto="${escapar(r.id)}">Resolver</button>
    </div>`).join('');
}

const escapar = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-reto]');
  if (!b) return;
  const r = contenido.retos.find((x) => x.id === b.dataset.reto);
  if (!r) return;
  partida = nuevaPartida(r.fen);
  retoActivo = r; modo = '2j'; seleccion = null; legalesSel = [];
  construirTablero(); pintarTablero();
  mensaje(`${r.titulo}: encuentra el mate en una. Pista: ${r.pista}`);
  ir('jugar');
});

function verificarReto() {
  const r = estadoPartida(partida);
  const ultima = partida.historial.at(-1);
  if (r.tipo === 'mate') {
    mensaje(`Correcto: ${ultima.san} es jaque mate.`, true);
    zumbar([40, 40, 40]);
    retoActivo = null;
  } else {
    mensaje(`${ultima.san} no da mate. La solucion es ${retoActivo.solucionSan}. Intenta de nuevo.`);
    const r0 = retoActivo;
    setTimeout(() => { partida = nuevaPartida(r0.fen); seleccion = null; legalesSel = []; pintarTablero(); mensaje(`Pista: ${r0.pista}`); }, 1600);
  }
}

/* ==================== listado de partidas ==================== */
function pintarPartidas() {
  const lista = almacen.listarPartidas();
  const cont = $('#listaPartidas');
  if (!lista.length) {
    cont.innerHTML = '<div class="vacio"><span class="ico">&#128190;</span>Todavia no hay partidas guardadas. Juega y pulsa Guardar.</div>';
    return;
  }
  cont.innerHTML = lista.map((p) => `
    <div class="item">
      <div class="crece">
        <div class="titulo">${escapar(p.nombre)}</div>
        <div class="meta">
          <span>${p.jugadas} jugadas</span> ·
          <span>${escapar(p.resultado || 'en curso')}</span> ·
          <span>${new Date(p.guardadaEn).toLocaleString('es-MX')}</span>
        </div>
      </div>
      <button class="btn pequeno" data-cargar="${p.id}">Abrir</button>
      <button class="btn pequeno" data-pgn="${p.id}">PGN</button>
      <button class="btn pequeno peligro" data-borrar="${p.id}">&#10005;</button>
    </div>`).join('');
}

document.addEventListener('click', (ev) => {
  const cargar = ev.target.closest('[data-cargar]');
  const borrar = ev.target.closest('[data-borrar]');
  const pgn = ev.target.closest('[data-pgn]');
  if (cargar) {
    const p = almacen.obtenerPartida(cargar.dataset.cargar);
    if (!p) return;
    partida = nuevaPartida(p.fen);
    modo = p.modo || 'ia'; nivel = p.nivel || nivel; retoActivo = null;
    $('#selModo').value = modo; $('#selNivel').value = String(nivel);
    seleccion = null; legalesSel = [];
    construirTablero(); pintarTablero(); guardarCurso();
    mensaje(`Posicion de "${p.nombre}" cargada.`, true);
    ir('jugar');
  }
  if (pgn) {
    const p = almacen.obtenerPartida(pgn.dataset.pgn);
    if (p) descargar(`${p.nombre.replace(/[^\w\-]+/g, '-')}.pgn`, p.pgn);
  }
  if (borrar) {
    almacen.borrarPartida(borrar.dataset.borrar);
    pintarPartidas(); pintarResumen();
  }
});

function pintarResumen() {
  const lista = almacen.listarPartidas();
  $('#resPartidas').textContent = String(lista.length);
  $('#resCurso').textContent = partida.historial.length ? `${partida.historial.length} jugadas` : 'ninguna';
  $('#btnContinuar').disabled = !partida.historial.length;
  if (contenido) {
    $('#resLecciones').textContent = `${contenido.lecciones.length} lecciones, ${contenido.retos.length} retos`;
    $('#resOrigen').textContent = contenido.origen;
  }
}

/* ==================== elementos fisicos del dispositivo ==================== */
$('#btnVibrar')?.addEventListener('click', (ev) => {
  vibrar = !vibrar;
  almacen.guardarPreferencias({ vibrar });
  ev.currentTarget.textContent = vibrar ? 'Activada' : 'Desactivada';
  ev.currentTarget.setAttribute('aria-pressed', String(!vibrar));
  if (vibrar) zumbar(40);
});

$('#btnNotif')?.addEventListener('click', async () => {
  const btn = $('#btnNotif');
  if (!('Notification' in window)) { btn.textContent = 'No disponible'; btn.disabled = true; return; }
  let permiso = Notification.permission;
  if (permiso !== 'granted') permiso = await Notification.requestPermission();
  if (permiso !== 'granted') { btn.textContent = 'Permiso denegado'; return; }
  almacen.guardarPreferencias({ notificaciones: true });
  btn.textContent = 'Activadas';
  const reg = await navigator.serviceWorker?.ready;
  const cuerpo = 'Tu recordatorio para practicar ajedrez esta activo.';
  if (reg) reg.showNotification('Nexo Ajedrez', { body: cuerpo, icon: 'assets/icono-192.png', badge: 'assets/icono-192.png', tag: 'nexo-aviso' });
  else new Notification('Nexo Ajedrez', { body: cuerpo });
  setTimeout(() => {
    const r2 = navigator.serviceWorker?.controller;
    const texto = 'Han pasado unos segundos: retoma tu partida o resuelve un reto de mate en una.';
    if (reg) reg.showNotification('Vuelve a practicar', { body: texto, icon: 'assets/icono-192.png', tag: 'nexo-practica' });
    else if (Notification.permission === 'granted') new Notification('Vuelve a practicar', { body: texto });
  }, 15000);
  zumbar(30);
});

$('#btnCamara')?.addEventListener('click', async () => {
  const zona = $('#zonaCamara');
  if (!navigator.mediaDevices?.getUserMedia) { $('#archivoFoto').click(); return; }
  try {
    flujoCamara = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    $('#video').srcObject = flujoCamara;
    await $('#video').play();
    zona.hidden = false;
  } catch {
    $('#archivoFoto').click();
  }
});
$('#btnCerrarCamara')?.addEventListener('click', cerrarCamara);
function cerrarCamara() {
  flujoCamara?.getTracks().forEach((t) => t.stop());
  flujoCamara = null;
  $('#zonaCamara').hidden = true;
}
$('#btnDisparar')?.addEventListener('click', () => {
  const v = $('#video');
  const lienzo = document.createElement('canvas');
  lienzo.width = v.videoWidth || 640;
  lienzo.height = v.videoHeight || 480;
  lienzo.getContext('2d').drawImage(v, 0, 0, lienzo.width, lienzo.height);
  agregarFoto(lienzo.toDataURL('image/jpeg', 0.7));
  zumbar(25);
  cerrarCamara();
});
$('#archivoFoto')?.addEventListener('change', (ev) => {
  const f = ev.target.files?.[0];
  if (!f) return;
  const lector = new FileReader();
  lector.onload = () => agregarFoto(lector.result);
  lector.readAsDataURL(f);
});
function agregarFoto(dataUrl) {
  const img = document.createElement('img');
  img.src = dataUrl;
  img.alt = 'Fotografia del tablero tomada con la camara del dispositivo';
  $('#capturas').prepend(img);
}

/* ==================== instalacion PWA ==================== */
let eventoInstalar = null;
window.addEventListener('beforeinstallprompt', (ev) => {
  ev.preventDefault();
  eventoInstalar = ev;
  $('#avisoInstalar').classList.add('visible');
});
$('#btnInstalar')?.addEventListener('click', async () => {
  if (!eventoInstalar) return;
  eventoInstalar.prompt();
  await eventoInstalar.userChoice;
  eventoInstalar = null;
  $('#avisoInstalar').classList.remove('visible');
});
window.addEventListener('appinstalled', () => $('#avisoInstalar').classList.remove('visible'));

/* ==================== estado de red ==================== */
function pintarRed() {
  const el = $('#estadoRed');
  const enLinea = navigator.onLine;
  el.textContent = enLinea ? 'En linea' : 'Sin conexion';
  el.classList.toggle('sin-conexion', !enLinea);
}
window.addEventListener('online', () => { pintarRed(); cargarContenido(); });
window.addEventListener('offline', pintarRed);

/* ==================== ajustes ==================== */
$('#selNivel')?.addEventListener('change', (ev) => {
  nivel = Number(ev.target.value); almacen.guardarPreferencias({ nivel }); pintarTablero();
});
$('#selModo')?.addEventListener('change', (ev) => {
  modo = ev.target.value; almacen.guardarPreferencias({ modo }); retoActivo = null; pintarTablero();
});

/* ==================== arranque ==================== */
async function iniciar() {
  construirTablero();
  const habia = restaurarCurso();
  $('#selNivel').value = String(nivel);
  $('#selModo').value = modo;
  $('#btnVibrar').textContent = vibrar ? 'Activada' : 'Desactivada';
  if (Notification?.permission === 'granted') $('#btnNotif').textContent = 'Activadas';
  pintarRed();
  pintarTablero();
  await cargarContenido();
  pintarResumen();
  if (habia) mensaje('Se restauro la partida en curso.', true);

  if ('serviceWorker' in navigator) {
    try { await navigator.serviceWorker.register('sw.js', { scope: './' }); }
    catch (e) { console.warn('Service Worker no registrado', e); }
  }
  const quitar = () => $('#splash').classList.add('oculto');
  setTimeout(quitar, 1200);
}

iniciar();
