# Nexo Ajedrez

Aplicacion web progresiva (PWA) para aprender y practicar ajedrez. Proyecto final de la
asignatura **Metodologia para el desarrollo de proyectos**, Universidad Tecnologica de
Aguascalientes, Ingenieria en Desarrollo y Gestion de Software, grupo 10-A.

**Autor:** Ivan Alejandro Moreno Cruz — matricula 230602
**Docente:** Ing. Jesus Bryan Gonzalez Delgado

## Aplicacion publicada

https://ivanamcini.github.io/nexo-ajedrez/

## Que hace

- Partidas contra un rival automatico de tres niveles o entre dos personas en el mismo dispositivo.
- Reglas completas: movimientos legales, jaque, jaque mate, enroque, captura al paso,
  promocion, rey ahogado, triple repeticion, regla de 50 movimientos y material insuficiente.
- Pistas, deshacer, girar el tablero, historial en notacion algebraica y exportacion a PGN.
- Cuatro lecciones y tres retos de mate en una jugada, consultados desde una API propia.
- Registro, consulta y listado de partidas guardadas en el dispositivo.

## Requisitos de la evaluacion y donde se cumplen

| Requisito | Implementacion | Archivo |
| --- | --- | --- |
| Aplicacion web funcional | Cliente completo con cinco vistas | `index.html`, `js/app.js` |
| Interfaz adaptable a moviles | CSS movil primero, navegacion inferior, tablero fluido | `css/estilos.css` |
| Instalable como PWA | Manifiesto con iconos, `display: standalone` y aviso de instalacion | `manifest.webmanifest` |
| Service Worker configurado | Precache del shell, red primero para la API, respaldo sin conexion | `sw.js` |
| Funcionalidad principal operativa | Registro, consulta y listado de partidas y de contenido | `js/almacen.js`, `js/app.js` |
| Pantallas Splash y Home | Splash animado y vista Inicio | `index.html` |
| Vistas cliente y servidor | Tablero e historial en el cliente; lecciones y API pre-generadas en el servidor | `scripts/generar.mjs` |
| Datos locales, remotos y sin conexion | LocalStorage, API propia y cache del Service Worker | `js/almacen.js`, `js/api.js`, `sw.js` |
| Notificaciones | Permiso, aviso inmediato y recordatorio local por Service Worker | `js/app.js`, `sw.js` |
| Elementos fisicos del dispositivo | Camara, vibracion y estado de conexion | `js/app.js` |

## API propia

Solo lectura, sin claves ni cuentas. Las respuestas se generan en el servidor con
`scripts/generar.mjs` a partir de `js/contenido.js` y las sirve el mismo origen.

| Ruta | Respuesta |
| --- | --- |
| `api/health.json` | Estado del servicio y version |
| `api/lessons.json` | Cuatro lecciones, fuente y fecha de consulta |
| `api/puzzles.json` | Tres posiciones FEN con solucion y pista |

El Service Worker intercepta estas rutas: intenta la red, guarda la respuesta en cache y,
sin conexion, entrega la copia guardada marcandola con la cabecera `X-Origen`. Si tampoco
hay copia, la aplicacion usa el catalogo incluido en `js/contenido.js`.

## Ejecutar en local

```sh
npm run build    # genera la API y pre-renderiza las lecciones
npm run serve    # servidor local en http://localhost:4173
npm test         # 24 pruebas automatizadas del motor, el contenido y la API
```

Node.js 18 o posterior. No hay dependencias externas: el motor de ajedrez, la interfaz,
el servidor de pruebas y la API estan escritos para este proyecto.

## Estructura

```text
index.html                 Documento unico con splash y las cuatro vistas
css/estilos.css            Hoja de estilos movil primero
js/engine.js               Motor de ajedrez: reglas, FEN, PGN y rival automatico
js/app.js                  Controlador de la interfaz
js/contenido.js            Catalogo de lecciones y retos
js/api.js                  Definicion de las respuestas de la API
js/almacen.js              Datos locales (partidas, preferencias, cache de contenido)
sw.js                      Service Worker
manifest.webmanifest       Manifiesto de la aplicacion instalable
scripts/generar.mjs        Generacion del lado del servidor (API y vistas)
scripts/servir.mjs         Servidor local de pruebas
tests/motor.test.mjs       Pruebas automatizadas
assets/                    Iconos de la aplicacion
```

## Parametros de configuracion

- Nombre de cache: `nexo-v1` en `sw.js`. Al cambiar el shell hay que aumentar la version.
- Puerto del servidor local: 4173, modificable con la variable `PORT`.
- Niveles del rival automatico: 1 principiante, 2 intermedio (busqueda a profundidad 2),
  3 avanzado (profundidad 3 con busqueda de capturas).
- Limite de partidas guardadas: 100 registros en LocalStorage.
- Notificaciones: se solicitan al pulsar el boton; se muestran desde el Service Worker.
- Camara: se pide permiso al abrirla; las fotografias no salen del dispositivo.

## Alcance

El rival automatico usa una busqueda minimax sencilla, no un motor competitivo. La
aplicacion ofrece practica local: no hay partidas en linea entre dispositivos ni cuentas
de usuario.

## Licencia

MIT. Vease `LICENSE`.
