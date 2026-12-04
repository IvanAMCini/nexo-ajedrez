/* Pruebas del motor y de la API. Ejecutar: node tests/motor.test.mjs */
import {
  nuevaPartida, movimientosLegales, buscarMovimiento, mover, estadoPartida,
  aFEN, desdeFEN, aIndice, aAlgebraica, enJaque, aPGN, mejorMovimiento, FEN_INICIAL,
} from '../js/engine.js';
import { LECCIONES, RETOS } from '../js/contenido.js';

let ok = 0, fallos = 0;
const casos = [];
function prueba(nombre, fn) { casos.push([nombre, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'aserción falsa'); }
function eq(a, b, msg) { if (a !== b) throw new Error(`${msg || 'esperado'}: ${b}, obtenido: ${a}`); }

const jugar = (e, ...jugadas) => {
  for (const j of jugadas) {
    const [d, h, p] = [j.slice(0, 2), j.slice(2, 4), j[4]];
    const m = buscarMovimiento(e, aIndice(d), aIndice(h), p ? p.toUpperCase() : 'Q');
    if (!m) throw new Error(`movimiento ilegal en la prueba: ${j} (FEN ${aFEN(e)})`);
    e = mover(e, m);
  }
  return e;
};

/* 1 */ prueba('posición inicial con 20 movimientos legales', () => {
  eq(movimientosLegales(nuevaPartida()).length, 20);
});

/* 2 */ prueba('FEN de ida y vuelta sin pérdida', () => {
  eq(aFEN(desdeFEN(FEN_INICIAL)), FEN_INICIAL);
});

/* 3 */ prueba('conteo de nodos a profundidad 3 = 8902 (perft)', () => {
  const perft = (e, d) => {
    if (d === 0) return 1;
    let n = 0;
    for (const m of movimientosLegales(e)) n += perft(mover(e, m), d - 1);
    return n;
  };
  eq(perft(nuevaPartida(), 3), 8902);
});

/* 4 */ prueba('peón no avanza dos casillas fuera de su fila inicial', () => {
  let e = jugar(nuevaPartida(), 'e2e4');
  assert(!buscarMovimiento(e, aIndice('e4'), aIndice('e6')), 'avance doble indebido permitido');
});

/* 5 */ prueba('enroque corto blanco coloca rey en g1 y torre en f1', () => {
  let e = jugar(nuevaPartida(), 'e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'e1g1');
  eq(e.tablero[aIndice('g1')], 'K');
  eq(e.tablero[aIndice('f1')], 'R');
  eq(e.enroque.wK, false);
});

/* 6 */ prueba('enroque prohibido cruzando casilla atacada', () => {
  const e = nuevaPartida('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
  const conAmenaza = nuevaPartida('r3k2r/8/8/8/8/8/5q2/R3K2R w KQkq - 0 1');
  assert(buscarMovimiento(e, aIndice('e1'), aIndice('g1')), 'enroque válido rechazado');
  assert(!buscarMovimiento(conAmenaza, aIndice('e1'), aIndice('g1')), 'enroque por casilla atacada permitido');
});

/* 7 */ prueba('captura al paso retira el peón correcto', () => {
  let e = jugar(nuevaPartida(), 'e2e4', 'a7a6', 'e4e5', 'd7d5', 'e5d6');
  eq(e.tablero[aIndice('d5')], null);
  eq(e.tablero[aIndice('d6')], 'P');
});

/* 8 */ prueba('promoción a caballo produce caballo blanco', () => {
  let e = nuevaPartida('8/P7/8/8/8/8/8/K6k w - - 0 1');
  e = jugar(e, 'a7a8n');
  eq(e.tablero[aIndice('a8')], 'N');
});

/* 9 */ prueba('pieza clavada no puede abandonar la columna', () => {
  const e = nuevaPartida('4k3/8/8/8/8/8/4R3/4K2r b - - 0 1');
  const e2 = nuevaPartida('4k3/4r3/8/8/8/8/4R3/4K3 w - - 0 1');
  eq(movimientosLegales(e2, aIndice('e2')).every((m) => 'e'.includes(aAlgebraica(m.hasta)[0])), true);
});

/* 10 */ prueba('mate del pastor es jaque mate', () => {
  const e = jugar(nuevaPartida(), 'e2e4', 'e7e5', 'f1c4', 'b8c6', 'd1h5', 'g8f6', 'h5f7');
  const r = estadoPartida(e);
  eq(r.fin, true); eq(r.tipo, 'mate'); eq(r.ganador, 'w');
});

/* 11 */ prueba('jaque detectado y movimientos restringidos', () => {
  const e = nuevaPartida('4k3/8/8/8/8/8/4r3/4K3 w - - 0 1');
  assert(enJaque(e, 'w'), 'no se detectó el jaque');
  const salidas = movimientosLegales(e);
  assert(salidas.length > 0, 'no se encontró defensa legal al jaque');
  assert(salidas.every((m) => !enJaque(mover(e, m), 'w')), 'se permitió seguir en jaque');
  // el mate del tonto si debe quedar sin jugadas legales
  const mate = nuevaPartida('rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3');
  eq(movimientosLegales(mate).length, 0, 'jugadas legales en posición de mate');
});

/* 12 */ prueba('rey ahogado se reporta como tablas', () => {
  const e = nuevaPartida('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
  const r = estadoPartida(e);
  eq(r.fin, true); eq(r.tipo, 'ahogado'); eq(r.ganador, null);
});

/* 13 */ prueba('material insuficiente (rey contra rey) son tablas', () => {
  eq(estadoPartida(nuevaPartida('8/8/4k3/8/8/4K3/8/8 w - - 0 1')).tipo, 'material-insuficiente');
});

/* 14 */ prueba('regla de 50 movimientos corta la partida', () => {
  const e = nuevaPartida('4k3/8/8/8/8/8/8/R3K2R w - - 100 60');
  eq(estadoPartida(e).tipo, '50-movimientos');
});

/* 15 */ prueba('exportación PGN con encabezados y resultado', () => {
  const e = jugar(nuevaPartida(), 'e2e4', 'e7e5', 'f1c4', 'b8c6', 'd1h5', 'g8f6', 'h5f7');
  const pgn = aPGN(e, { blancas: 'Alumno', negras: 'Rival' });
  assert(pgn.includes('[Event "Nexo Ajedrez"]'), 'falta encabezado Event');
  assert(pgn.includes('1. e4 e5'), 'falta la notación de las jugadas');
  assert(pgn.trim().endsWith('1-0'), 'falta el resultado');
});

/* 16 */ prueba('notación SAN de enroque y captura', () => {
  let e = jugar(nuevaPartida(), 'e2e4', 'd7d5', 'e4d5');
  eq(e.historial[2].san, 'exd5');
  e = jugar(e, 'd8d5', 'g1f3', 'b8c6', 'f1e2', 'c8f5', 'e1g1');
  eq(e.historial.at(-1).san, 'O-O');
});

/* 17 */ prueba('el rival automático encuentra el mate en una', () => {
  const e = nuevaPartida('6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1');
  const m = mejorMovimiento(e, 3);
  const t = mover(e, m);
  eq(estadoPartida(t).tipo, 'mate');
});

/* 18 */ prueba('el rival automático captura material libre', () => {
  const e = nuevaPartida('4k3/8/8/3q4/4P3/8/8/4K3 w - - 0 1');
  const m = mejorMovimiento(e, 2);
  eq(aAlgebraica(m.hasta), 'd5');
});

/* 19 */ prueba('el rival automático devuelve movimiento legal en 30 posiciones', () => {
  let e = nuevaPartida();
  for (let i = 0; i < 30 && !estadoPartida(e).fin; i++) {
    const m = mejorMovimiento(e, i % 2 ? 1 : 2);
    assert(m, 'no devolvió movimiento');
    assert(movimientosLegales(e).some((l) => l.desde === m.desde && l.hasta === m.hasta), 'movimiento ilegal');
    e = mover(e, m);
  }
});

/* 20 */ prueba('triple repetición se declara tablas', () => {
  let e = nuevaPartida('4k3/8/8/8/8/8/8/R3K2R w - - 0 1');
  e = jugar(e, 'a1b1', 'e8d8', 'b1a1', 'd8e8', 'a1b1', 'e8d8', 'b1a1', 'd8e8');
  eq(estadoPartida(e).tipo, 'repeticion');
});

/* 21 */ prueba('contenido: 4 lecciones con campos completos', () => {
  eq(LECCIONES.length, 4);
  for (const l of LECCIONES) {
    assert(l.id && l.titulo && l.nivel && l.resumen && Array.isArray(l.puntos) && l.puntos.length >= 3,
      `lección incompleta: ${l.id}`);
  }
});

/* 22 */ prueba('contenido: los 3 retos son mate en una jugada verificable', () => {
  eq(RETOS.length, 3);
  for (const r of RETOS) {
    const e = nuevaPartida(r.fen);
    const m = buscarMovimiento(e, aIndice(r.solucion.slice(0, 2)), aIndice(r.solucion.slice(2, 4)));
    assert(m, `solución ilegal en el reto ${r.id}`);
    eq(estadoPartida(mover(e, m)).tipo, 'mate', `el reto ${r.id} no termina en mate`);
  }
});

/* 23 */ prueba('respuestas de API con estructura esperada', async () => {
  const { manejarAPI } = await import('../js/api.js');
  const salud = await manejarAPI('/api/health');
  eq(salud.estado, 'ok');
  assert(salud.version, 'falta versión');
  const lec = await manejarAPI('/api/lessons');
  eq(lec.total, 4);
  assert(lec.consultadoEn, 'falta marca de tiempo');
  const ret = await manejarAPI('/api/puzzles');
  eq(ret.total, 3);
  eq(await manejarAPI('/api/no-existe'), null);
});

/* 24 */ prueba('guardado y lectura de partidas en almacenamiento simulado', async () => {
  const { crearAlmacen } = await import('../js/almacen.js');
  const mem = new Map();
  const almacen = crearAlmacen({
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, v),
    removeItem: (k) => mem.delete(k),
  });
  const e = jugar(nuevaPartida(), 'e2e4', 'e7e5');
  almacen.guardarPartida({ nombre: 'Prueba', fen: aFEN(e), pgn: aPGN(e), jugadas: 2 });
  const lista = almacen.listarPartidas();
  eq(lista.length, 1);
  eq(lista[0].nombre, 'Prueba');
  almacen.borrarPartida(lista[0].id);
  eq(almacen.listarPartidas().length, 0);
});

(async () => {
  for (const [nombre, fn] of casos) {
    try { await fn(); ok++; console.log(`  PASA  ${nombre}`); }
    catch (err) { fallos++; console.log(`  FALLA ${nombre}\n        ${err.message}`); }
  }
  console.log(`\n${ok} pruebas correctas, ${fallos} fallidas, ${casos.length} totales`);
  process.exit(fallos ? 1 : 0);
})();
