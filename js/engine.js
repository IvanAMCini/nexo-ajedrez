/* Nexo Ajedrez - Motor de ajedrez
 * Reglas completas: movimientos legales, jaque, jaque mate, enroque,
 * captura al paso, promocion, tablas por ahogado, material insuficiente,
 * regla de 50 movimientos y triple repeticion.
 * Modulo ES reutilizable en navegador y en Node (pruebas).
 */

export const PIECES = { P: 'peon', N: 'caballo', B: 'alfil', R: 'torre', Q: 'reina', K: 'rey' };
const VALUE = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 20000 };

export const FEN_INICIAL = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

/* ---------- utilidades de coordenadas (indice 0..63, 0 = a8) ---------- */
export const file = (i) => i % 8;
export const rank = (i) => (i - (i % 8)) / 8;
export const dentro = (i) => i >= 0 && i < 64;
export const aAlgebraica = (i) => 'abcdefgh'[file(i)] + (8 - rank(i));
export const aIndice = (s) => {
  const f = 'abcdefgh'.indexOf(s[0]);
  const r = 8 - parseInt(s[1], 10);
  return f < 0 || r < 0 || r > 7 ? -1 : r * 8 + f;
};

const esBlanca = (p) => !!p && p === p.toUpperCase();
const color = (p) => (p ? (esBlanca(p) ? 'w' : 'b') : null);
const rival = (c) => (c === 'w' ? 'b' : 'w');

/* ---------- FEN ---------- */
export function desdeFEN(fen = FEN_INICIAL) {
  const [pos, turno, enroques, alPaso, medios, plenos] = fen.trim().split(/\s+/);
  const tablero = new Array(64).fill(null);
  let i = 0;
  for (const ch of pos) {
    if (ch === '/') continue;
    if (/\d/.test(ch)) i += parseInt(ch, 10);
    else tablero[i++] = ch;
  }
  return {
    tablero,
    turno: turno === 'b' ? 'b' : 'w',
    enroque: {
      wK: enroques.includes('K'), wQ: enroques.includes('Q'),
      bK: enroques.includes('k'), bQ: enroques.includes('q'),
    },
    alPaso: alPaso && alPaso !== '-' ? aIndice(alPaso) : null,
    medios: parseInt(medios || '0', 10),
    plenos: parseInt(plenos || '1', 10),
  };
}

export function aFEN(e) {
  let pos = '';
  for (let r = 0; r < 8; r++) {
    let vacias = 0;
    for (let f = 0; f < 8; f++) {
      const p = e.tablero[r * 8 + f];
      if (!p) vacias++;
      else { if (vacias) { pos += vacias; vacias = 0; } pos += p; }
    }
    if (vacias) pos += vacias;
    if (r < 7) pos += '/';
  }
  let enr = (e.enroque.wK ? 'K' : '') + (e.enroque.wQ ? 'Q' : '') +
            (e.enroque.bK ? 'k' : '') + (e.enroque.bQ ? 'q' : '');
  if (!enr) enr = '-';
  return [pos, e.turno, enr, e.alPaso === null ? '-' : aAlgebraica(e.alPaso), e.medios, e.plenos].join(' ');
}

/* ---------- estado de partida ---------- */
export function nuevaPartida(fen = FEN_INICIAL) {
  const e = desdeFEN(fen);
  e.historial = [];           // jugadas realizadas
  e.posiciones = [clavePos(e)]; // para triple repeticion
  e.fenInicial = fen;
  return e;
}

const clavePos = (e) =>
  e.tablero.join('') + '|' + e.turno + '|' +
  [e.enroque.wK, e.enroque.wQ, e.enroque.bK, e.enroque.bQ].join('') + '|' + e.alPaso;

export function clonar(e) {
  return {
    tablero: e.tablero.slice(),
    turno: e.turno,
    enroque: { ...e.enroque },
    alPaso: e.alPaso,
    medios: e.medios,
    plenos: e.plenos,
    historial: e.historial ? e.historial.slice() : [],
    posiciones: e.posiciones ? e.posiciones.slice() : [],
    fenInicial: e.fenInicial,
  };
}

/* ---------- generacion de movimientos ---------- */
const SALTOS_N = [-17, -15, -10, -6, 6, 10, 15, 17];
const SALTOS_K = [-9, -8, -7, -1, 1, 7, 8, 9];
const DESLIZA = { B: [-9, -7, 7, 9], R: [-8, -1, 1, 8], Q: [-9, -8, -7, -1, 1, 7, 8, 9] };

function saltoValido(desde, hasta, maxDist) {
  if (!dentro(hasta)) return false;
  const df = Math.abs(file(desde) - file(hasta));
  const dr = Math.abs(rank(desde) - rank(hasta));
  return Math.max(df, dr) <= maxDist;
}

/** Movimientos pseudo-legales (sin validar jaque propio). */
function pseudoMovimientos(e, soloCapturas = false) {
  const mov = [];
  const yo = e.turno;
  for (let i = 0; i < 64; i++) {
    const p = e.tablero[i];
    if (!p || color(p) !== yo) continue;
    const tipo = p.toUpperCase();

    if (tipo === 'P') {
      const dir = yo === 'w' ? -8 : 8;
      const filaInicial = yo === 'w' ? 6 : 1;
      const filaPromo = yo === 'w' ? 0 : 7;
      const uno = i + dir;
      if (!soloCapturas && dentro(uno) && !e.tablero[uno]) {
        if (rank(uno) === filaPromo) for (const q of 'QRBN') mov.push({ desde: i, hasta: uno, promo: q });
        else mov.push({ desde: i, hasta: uno });
        const dos = i + dir * 2;
        if (rank(i) === filaInicial && !e.tablero[dos]) mov.push({ desde: i, hasta: dos, doble: true });
      }
      for (const dc of [-1, 1]) {
        const h = i + dir + dc;
        if (!dentro(h) || Math.abs(file(i) - file(h)) !== 1) continue;
        const obj = e.tablero[h];
        if (obj && color(obj) !== yo) {
          if (rank(h) === filaPromo) for (const q of 'QRBN') mov.push({ desde: i, hasta: h, promo: q, captura: obj });
          else mov.push({ desde: i, hasta: h, captura: obj });
        } else if (h === e.alPaso && !obj) {
          mov.push({ desde: i, hasta: h, alPaso: true, captura: yo === 'w' ? 'p' : 'P' });
        }
      }
      continue;
    }

    if (tipo === 'N' || tipo === 'K') {
      const saltos = tipo === 'N' ? SALTOS_N : SALTOS_K;
      const dist = tipo === 'N' ? 2 : 1;
      for (const d of saltos) {
        const h = i + d;
        if (!saltoValido(i, h, dist)) continue;
        const obj = e.tablero[h];
        if (obj && color(obj) === yo) continue;
        if (soloCapturas && !obj) continue;
        mov.push({ desde: i, hasta: h, captura: obj || undefined });
      }
      if (tipo === 'K' && !soloCapturas) {
        const base = yo === 'w' ? 60 : 4;
        if (i === base && !casillaAtacada(e.tablero, base, rival(yo))) {
          const corto = yo === 'w' ? e.enroque.wK : e.enroque.bK;
          const largo = yo === 'w' ? e.enroque.wQ : e.enroque.bQ;
          if (corto && !e.tablero[base + 1] && !e.tablero[base + 2] &&
              !casillaAtacada(e.tablero, base + 1, rival(yo)))
            mov.push({ desde: i, hasta: base + 2, enroque: 'K' });
          if (largo && !e.tablero[base - 1] && !e.tablero[base - 2] && !e.tablero[base - 3] &&
              !casillaAtacada(e.tablero, base - 1, rival(yo)))
            mov.push({ desde: i, hasta: base - 2, enroque: 'Q' });
        }
      }
      continue;
    }

    for (const d of DESLIZA[tipo]) {
      let prev = i;
      let h = i + d;
      while (saltoValido(prev, h, 1)) {
        const obj = e.tablero[h];
        if (obj && color(obj) === yo) break;
        if (!soloCapturas || obj) mov.push({ desde: i, hasta: h, captura: obj || undefined });
        if (obj) break;
        prev = h;
        h += d;
      }
    }
  }
  return mov;
}

/** ¿La casilla idx esta atacada por el color dado? */
export function casillaAtacada(tablero, idx, porColor) {
  // peones
  const dir = porColor === 'w' ? 8 : -8; // desde idx hacia donde estaria el peon atacante
  for (const dc of [-1, 1]) {
    const o = idx + dir + dc;
    if (!dentro(o) || Math.abs(file(idx) - file(o)) !== 1) continue;
    const p = tablero[o];
    if (p && p.toUpperCase() === 'P' && color(p) === porColor) return true;
  }
  // caballos y rey
  for (const d of SALTOS_N) {
    const o = idx + d;
    if (!saltoValido(idx, o, 2)) continue;
    const p = tablero[o];
    if (p && p.toUpperCase() === 'N' && color(p) === porColor) return true;
  }
  for (const d of SALTOS_K) {
    const o = idx + d;
    if (!saltoValido(idx, o, 1)) continue;
    const p = tablero[o];
    if (p && p.toUpperCase() === 'K' && color(p) === porColor) return true;
  }
  // deslizantes
  for (const d of DESLIZA.Q) {
    let prev = idx;
    let o = idx + d;
    while (saltoValido(prev, o, 1)) {
      const p = tablero[o];
      if (p) {
        if (color(p) === porColor) {
          const t = p.toUpperCase();
          const diagonal = d === -9 || d === -7 || d === 7 || d === 9;
          if (t === 'Q' || (diagonal && t === 'B') || (!diagonal && t === 'R')) return true;
        }
        break;
      }
      prev = o;
      o += d;
    }
  }
  return false;
}

export function casillaRey(tablero, c) {
  const rey = c === 'w' ? 'K' : 'k';
  return tablero.indexOf(rey);
}

export function enJaque(e, c = e.turno) {
  const k = casillaRey(e.tablero, c);
  return k >= 0 && casillaAtacada(e.tablero, k, rival(c));
}

/** Movimientos legales. Si `desde` se indica, solo los de esa casilla. */
export function movimientosLegales(e, desde = null) {
  const res = [];
  for (const m of pseudoMovimientos(e)) {
    if (desde !== null && m.desde !== desde) continue;
    const t = aplicarCrudo(e, m);
    if (!casillaAtacada(t.tablero, casillaRey(t.tablero, e.turno), rival(e.turno))) res.push(m);
  }
  return res;
}

/** Aplica el movimiento sobre una copia sin anotaciones (uso interno/IA). */
function aplicarCrudo(e, m) {
  const t = clonar(e);
  const p = t.tablero[m.desde];
  const tipo = p.toUpperCase();
  const yo = color(p);

  t.tablero[m.desde] = null;
  t.tablero[m.hasta] = m.promo ? (yo === 'w' ? m.promo : m.promo.toLowerCase()) : p;

  if (m.alPaso) t.tablero[m.hasta + (yo === 'w' ? 8 : -8)] = null;

  if (m.enroque) {
    const base = yo === 'w' ? 56 : 0;
    if (m.enroque === 'K') { t.tablero[base + 5] = t.tablero[base + 7]; t.tablero[base + 7] = null; }
    else { t.tablero[base + 3] = t.tablero[base]; t.tablero[base] = null; }
  }

  // derechos de enroque
  if (tipo === 'K') { if (yo === 'w') { t.enroque.wK = t.enroque.wQ = false; } else { t.enroque.bK = t.enroque.bQ = false; } }
  if (tipo === 'R') {
    if (m.desde === 56) t.enroque.wQ = false;
    if (m.desde === 63) t.enroque.wK = false;
    if (m.desde === 0) t.enroque.bQ = false;
    if (m.desde === 7) t.enroque.bK = false;
  }
  if (m.hasta === 56) t.enroque.wQ = false;
  if (m.hasta === 63) t.enroque.wK = false;
  if (m.hasta === 0) t.enroque.bQ = false;
  if (m.hasta === 7) t.enroque.bK = false;

  t.alPaso = m.doble ? m.desde + (yo === 'w' ? -8 : 8) : null;
  t.medios = tipo === 'P' || m.captura ? 0 : t.medios + 1;
  if (yo === 'b') t.plenos++;
  t.turno = rival(yo);
  return t;
}

/** Notacion algebraica estandar (SAN) del movimiento en el estado dado. */
export function san(e, m) {
  const p = e.tablero[m.desde];
  const tipo = p.toUpperCase();
  if (m.enroque) {
    const base = m.enroque === 'K' ? 'O-O' : 'O-O-O';
    return base + sufijoJaque(e, m);
  }
  let s = '';
  if (tipo !== 'P') {
    s += tipo;
    const ambiguos = movimientosLegales(e).filter(
      (o) => o.hasta === m.hasta && o.desde !== m.desde &&
             e.tablero[o.desde] && e.tablero[o.desde].toUpperCase() === tipo
    );
    if (ambiguos.length) {
      const mismaCol = ambiguos.some((o) => file(o.desde) === file(m.desde));
      const mismaFil = ambiguos.some((o) => rank(o.desde) === rank(m.desde));
      if (!mismaCol) s += 'abcdefgh'[file(m.desde)];
      else if (!mismaFil) s += String(8 - rank(m.desde));
      else s += aAlgebraica(m.desde);
    }
  } else if (m.captura) {
    s += 'abcdefgh'[file(m.desde)];
  }
  if (m.captura) s += 'x';
  s += aAlgebraica(m.hasta);
  if (m.promo) s += '=' + m.promo;
  return s + sufijoJaque(e, m);
}

function sufijoJaque(e, m) {
  const t = aplicarCrudo(e, m);
  t.historial = [];
  t.posiciones = [clavePos(t)];
  if (!enJaque(t)) return '';
  return movimientosLegales(t).length ? '+' : '#';
}

/** Aplica un movimiento legal y devuelve el nuevo estado anotado. */
export function mover(e, m) {
  const anotado = { ...m, san: san(e, m), fenAntes: aFEN(e), pieza: e.tablero[m.desde] };
  const t = aplicarCrudo(e, m);
  t.historial = (e.historial || []).concat([anotado]);
  t.posiciones = (e.posiciones || []).concat([clavePos(t)]);
  t.fenInicial = e.fenInicial;
  return t;
}

/** Busca un movimiento legal por casillas; devuelve null si no existe. */
export function buscarMovimiento(e, desde, hasta, promo = 'Q') {
  const legales = movimientosLegales(e, desde).filter((m) => m.hasta === hasta);
  if (!legales.length) return null;
  return legales.find((m) => !m.promo || m.promo === promo) || legales[0];
}

/* ---------- final de partida ---------- */
function materialInsuficiente(e) {
  const piezas = e.tablero.filter(Boolean).map((p) => p.toUpperCase());
  if (piezas.some((p) => p === 'P' || p === 'Q' || p === 'R')) return false;
  const menores = piezas.filter((p) => p === 'N' || p === 'B').length;
  return menores <= 1;
}

export function estadoPartida(e) {
  const legales = movimientosLegales(e);
  if (!legales.length) {
    if (enJaque(e)) return { fin: true, tipo: 'mate', ganador: rival(e.turno) };
    return { fin: true, tipo: 'ahogado', ganador: null };
  }
  if (e.medios >= 100) return { fin: true, tipo: '50-movimientos', ganador: null };
  if (materialInsuficiente(e)) return { fin: true, tipo: 'material-insuficiente', ganador: null };
  const clave = clavePos(e);
  if ((e.posiciones || []).filter((k) => k === clave).length >= 3)
    return { fin: true, tipo: 'repeticion', ganador: null };
  return { fin: false, tipo: enJaque(e) ? 'jaque' : 'juego', ganador: null };
}

/* ---------- PGN ---------- */
export function aPGN(e, meta = {}) {
  const r = estadoPartida(e);
  let resultado = '*';
  if (r.fin) resultado = r.ganador === 'w' ? '1-0' : r.ganador === 'b' ? '0-1' : '1/2-1/2';
  const etiquetas = {
    Event: 'Nexo Ajedrez',
    Site: 'PWA Nexo Ajedrez',
    Date: new Date().toISOString().slice(0, 10).replace(/-/g, '.'),
    White: meta.blancas || 'Jugador',
    Black: meta.negras || 'Rival automatico',
    Result: resultado,
    ...(e.fenInicial && e.fenInicial !== FEN_INICIAL ? { FEN: e.fenInicial, SetUp: '1' } : {}),
  };
  let txt = Object.entries(etiquetas).map(([k, v]) => `[${k} "${v}"]`).join('\n') + '\n\n';
  const inicio = desdeFEN(e.fenInicial || FEN_INICIAL);
  let n = inicio.plenos;
  let turno = inicio.turno;
  const partes = [];
  for (const m of e.historial || []) {
    if (turno === 'w') partes.push(`${n}.`);
    else if (partes.length === 0) partes.push(`${n}...`);
    partes.push(m.san);
    if (turno === 'b') n++;
    turno = rival(turno);
  }
  partes.push(resultado);
  return txt + partes.join(' ') + '\n';
}

/* ---------- rival automatico (minimax con poda alfa-beta) ---------- */
const TABLA_PEON = [
  0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50,
  10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5,
  0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5,
  5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0,
];
const CENTRO = [
  -40, -30, -20, -20, -20, -20, -30, -40, -30, -10, 0, 0, 0, 0, -10, -30,
  -20, 0, 10, 15, 15, 10, 0, -20, -20, 5, 15, 20, 20, 15, 5, -20,
  -20, 0, 15, 20, 20, 15, 0, -20, -20, 5, 10, 15, 15, 10, 5, -20,
  -30, -10, 0, 5, 5, 0, -10, -30, -40, -30, -20, -20, -20, -20, -30, -40,
];

function evaluar(e) {
  let s = 0;
  for (let i = 0; i < 64; i++) {
    const p = e.tablero[i];
    if (!p) continue;
    const t = p.toUpperCase();
    const blanca = esBlanca(p);
    const idx = blanca ? i : 63 - i;
    let v = VALUE[t];
    if (t === 'P') v += TABLA_PEON[idx];
    else if (t === 'N' || t === 'B') v += CENTRO[idx] / 2;
    s += blanca ? v : -v;
  }
  return e.turno === 'w' ? s : -s;
}

function ordenar(e, movs) {
  return movs
    .map((m) => ({ m, k: (m.captura ? VALUE[m.captura.toUpperCase()] : 0) + (m.promo ? 800 : 0) }))
    .sort((a, b) => b.k - a.k)
    .map((x) => x.m);
}

function quiescencia(e, alfa, beta, prof = 0) {
  const est = evaluar(e);
  if (prof >= 3) return est;
  if (est >= beta) return beta;
  if (est > alfa) alfa = est;
  const capturas = ordenar(e, pseudoMovimientos(e, true));
  for (const m of capturas) {
    const t = aplicarCrudo(e, m);
    if (casillaAtacada(t.tablero, casillaRey(t.tablero, e.turno), rival(e.turno))) continue;
    const p = -quiescencia(t, -beta, -alfa, prof + 1);
    if (p >= beta) return beta;
    if (p > alfa) alfa = p;
  }
  return alfa;
}

function negamax(e, prof, alfa, beta) {
  if (prof === 0) return quiescencia(e, alfa, beta);
  const legales = ordenar(e, movimientosLegales(e));
  if (!legales.length) return enJaque(e) ? -30000 - prof : 0;
  for (const m of legales) {
    const p = -negamax(aplicarCrudo(e, m), prof - 1, -beta, -alfa);
    if (p >= beta) return beta;
    if (p > alfa) alfa = p;
  }
  return alfa;
}

/** Elige movimiento. nivel 1 = principiante, 2 = intermedio, 3 = avanzado. */
export function mejorMovimiento(e, nivel = 2) {
  const legales = movimientosLegales(e);
  if (!legales.length) return null;
  // nivel 1: prioriza capturas y evita entregas obvias, con algo de azar
  if (nivel === 1) {
    const puntuados = legales.map((m) => ({ m, p: -evaluar(aplicarCrudo(e, m)) + Math.random() * 60 }));
    puntuados.sort((a, b) => b.p - a.p);
    return puntuados[0].m;
  }
  const prof = nivel >= 3 ? 3 : 2;
  let mejor = legales[0];
  let alfa = -Infinity;
  for (const m of ordenar(e, legales)) {
    const p = -negamax(aplicarCrudo(e, m), prof - 1, -Infinity, -alfa);
    if (p > alfa) { alfa = p; mejor = m; }
  }
  return mejor;
}

/** Pista: devuelve el mejor movimiento para el jugador en turno. */
export function pista(e) {
  return mejorMovimiento(e, 3);
}

export const util = { color, rival, esBlanca, clavePos };
