/* Contenido educativo. Fuente unica para la API y para la copia local offline. */

export const VERSION_CONTENIDO = '1.0.0';

export const LECCIONES = [
  {
    id: 'l1',
    titulo: 'Valor y movimiento de las piezas',
    nivel: 'Principiante',
    resumen: 'Cada pieza se mueve de una forma distinta y vale aproximadamente un numero de peones. Conocer ese valor evita cambios desfavorables.',
    puntos: [
      'El peon avanza una casilla, dos desde su posicion inicial, y captura en diagonal.',
      'El caballo salta en forma de L y es la unica pieza que atraviesa otras.',
      'El alfil recorre diagonales, la torre filas y columnas, y la reina ambas.',
      'Valores de referencia: peon 1, caballo 3, alfil 3, torre 5, reina 9.',
    ],
    practica: 'Coloca una pieza en el centro del tablero y cuenta a cuantas casillas llega. El caballo controla ocho casillas en el centro y solo dos en una esquina.',
  },
  {
    id: 'l2',
    titulo: 'Principios de la apertura',
    nivel: 'Principiante',
    resumen: 'Las primeras jugadas buscan tres objetivos: ocupar el centro, activar las piezas y poner el rey a salvo.',
    puntos: [
      'Avanza un peon central para abrir paso a los alfiles y la reina.',
      'Desarrolla caballos y alfiles antes de mover la misma pieza dos veces.',
      'Enroca pronto para proteger el rey y conectar las torres.',
      'Evita salidas tempranas de la reina: queda expuesta a ataques con ganancia de tiempo.',
    ],
    practica: 'Juega 1.e4 e5 2.Cf3 Cc6 3.Ac4 y observa que las blancas tienen dos piezas activas y pueden enrocar en la siguiente jugada.',
  },
  {
    id: 'l3',
    titulo: 'Jaque, mate y tablas',
    nivel: 'Intermedio',
    resumen: 'El objetivo no es capturar al rey, sino dejarlo en jaque sin escapatoria. Si no hay jugada legal y no hay jaque, la partida termina en tablas.',
    puntos: [
      'En jaque solo son legales las jugadas que lo eliminan: mover el rey, capturar o interponer.',
      'El jaque mate es un jaque del que no existe defensa legal.',
      'El rey ahogado es tablas: no hay jaque pero tampoco jugada legal.',
      'Tambien son tablas la triple repeticion, la regla de 50 movimientos y el material insuficiente.',
    ],
    practica: 'Con rey y torre contra rey solo, empuja al rey rival hacia el borde con la torre y acerca tu rey. El mate llega en el borde del tablero.',
  },
  {
    id: 'l4',
    titulo: 'Tacticas basicas',
    nivel: 'Intermedio',
    resumen: 'La mayoria de las partidas entre principiantes se decide por tacticas de una o dos jugadas. Reconocer los patrones es mas util que memorizar aperturas.',
    puntos: [
      'Clavada: una pieza no puede moverse porque dejaria expuesto al rey o a una pieza mayor.',
      'Doble ataque: una pieza amenaza dos objetivos a la vez; el caballo es especialista.',
      'Enfilada: se ataca una pieza valiosa y, al moverse, se gana la que estaba detras.',
      'Mate del pasillo: el rey enrocado sin casillas de escape cae ante una torre o reina en la ultima fila.',
    ],
    practica: 'Antes de cada jugada revisa tres preguntas: que amenaza el rival, que piezas estan sin defensa y si hay jaques o capturas disponibles.',
  },
];

export const RETOS = [
  {
    id: 'r1',
    titulo: 'Mate del pasillo',
    nivel: 'Principiante',
    fen: '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1',
    solucion: 'e1e8',
    solucionSan: 'Te8#',
    pista: 'Los peones del rival le quitan todas las casillas de escape en su propia fila.',
  },
  {
    id: 'r2',
    titulo: 'Mate del pastor',
    nivel: 'Principiante',
    fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w kq - 4 4',
    solucion: 'h5f7',
    solucionSan: 'Dxf7#',
    pista: 'Una captura en la casilla mas debil del rival, apoyada por el alfil.',
  },
  {
    id: 'r3',
    titulo: 'Mate con dos torres',
    nivel: 'Intermedio',
    fen: '5k2/R7/8/8/8/8/8/1R4K1 w - - 0 1',
    solucion: 'b1b8',
    solucionSan: 'Tb8#',
    pista: 'Una torre ya corta la septima fila; la otra debe dar el jaque en la octava.',
  },
];

export const FUENTE = 'Catalogo propio elaborado para la asignatura, con base en las reglas oficiales de la FIDE.';
