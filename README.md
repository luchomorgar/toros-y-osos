# Toros y Osos

Juego de defensa de torres en voxel para uno o dos jugadores: Lucho y Yorka. Pensado sobre todo para el celular.

## Modos
- **Un jugador**: eliges a Lucho o a Yorka.
- **Juntos**: dos personas en la misma pantalla (Lucho con WASD, Yorka con las flechas, o con controles).
- **En línea**: cada quien desde su celular o compu, en la misma partida.

## Mapas
Valle Verde, El Olimpo (mitología griega: un templo que defender, el laberinto, el puerto, cíclopes, centauros, la Medusa y el Minotauro), Bolivia (La Paz de un lado y Cochabamba del otro, con trufis, micros y bloqueos rumbo a la terminal), Los Cabos (playa, con El Arco y un hotel todo incluido que defender), Wall Street (con mercado), El Corporativo (oficina con juntas, quincena y auditorías), El Asedio de Valdoro y El Volcán.

En la playa los héroes se ponen solos el traje de baño. En **Personajes → Playa** se cambia ese atuendo, con una gorra opcional.

## Jugar en línea
1. Uno abre el juego y elige **Jugar en línea → Crear sala**.
2. Le manda al otro el código de 4 letras, o el enlace con **Compartir enlace** (al abrirlo entra directo a la sala).
3. Quien creó la sala elige **a qué juegan** (Toros y Osos o uno de los Otros juegos), con su mapa, dificultad y reglas, y presiona **Jugar**.

Después de su primera partida en línea aparece **Entrar a nuestra sala**: una sala que siempre es la misma para los dos, sin pasarse códigos.

Notas:
- La partida no depende de un solo celular. Si el que la lleva apaga la pantalla o se queda sin señal, la partida sigue en el otro en un par de segundos. Al volver, cada quien sigue donde estaba.
- Si los dos se salen a la mitad, la partida queda guardada. Desde su sala, quien la abre ve **Continuar**.
- Las salas usan el servidor gratuito de PeerJS. También puede usar un servidor de salas propio, en `server/` (ver abajo).

## Partidas guardadas y ranking
- Una partida de un jugador o "Juntos" se guarda sola. Se retoma con **Continuar** en el menú.
- **Récords → Entre nosotros** muestra quién va ganando:
  - en las partidas juntos, quién fue el mejor de cada partida;
  - el mejor récord de cada quien por mapa;
  - las últimas partidas.
- Cuando juegan en línea, sus celulares se pasan las partidas, para que los dos vean lo mismo.

## Otros juegos (Beta)
Abajo del menú hay un botón **Otros juegos** con tres juegos nuevos, todavía en prueba. Se juegan mejor con el celular acostado: el pulgar izquierdo camina y el derecho apunta.
- **La Horda**: oleadas de monstruos entran por cuatro portales. Las rachas de bajas dan mejores disparos, barriles, mini torres y barricadas. Al terminar cada oleada eliges una mejora de tres (más fuerza, rebote, fuego, un guardián que gira a tu alrededor…) y se acumulan toda la partida. Las bajas cargan un Súper: la Estampida de Lucho o la Supernova de Yorka. Hay enemigos élite con anillo dorado que siempre sueltan un premio (furia, escudo, bomba, hielo, puntos dobles), oleadas especiales y medallas según la oleada alcanzada. Solo o en pareja.
- **Paintball**: captura la bandera por equipos en cuatro campos gigantes en forma de U, para que las banderas no queden frente a frente: El Campo (un lago con su isla, granero y molino), Wall Street (el puerto, la Bolsa y el toro), El Corporativo (una oficina alrededor de un atrio) y El Olimpo (el templo de Zeus sobre un barranco). Se llega dando la vuelta o por el atajo del centro, que no tiene dónde cubrirse. Eliges cuántos juegan por lado (1, 2 o 3); los que faltan son pintores que mueve la máquina, y tu compañero defiende cuando tú atacas. Tres pintadas y sales unos segundos; correr sobre tu color es más rápido. Con el pulgar derecho, un toque dispara solo hacia el que tengas a la vista, arrastrar y soltar da un tiro preciso y empujar hasta el borde dispara sin parar. Unas flechas en la orilla de la pantalla y un mapita dicen dónde están las banderas. Contra la máquina, uno contra el otro, o los dos juntos contra la máquina.
- **Duelo de castillos**: cada quien defiende su castillo con torres y manda tropas por dos caminos para tirar el del otro. Un mapita en la esquina muestra los dos caminos completos y avisa cuando atacan tu castillo. El héroe sube de nivel con lo que derrota y su habilidad también ayuda a sus tropas. Cada tanto aparece un cofre con oro o un gigante gratis. A dos rondas ganadas, con una carta de mejora entre rondas. Contra la máquina o uno contra uno.

Para jugar los dos, cada quien en su celular: entren a su sala en **Jugar en línea**. Arriba dice **¿A qué juegan?**: quien manda en la sala elige uno de los cuatro juegos, su modo y su campo, y presiona **Jugar**; el otro celular ve lo mismo. Al salir de la partida, los dos vuelven a la sala. Estos juegos corren en el celular de quien los empieza; si a alguno se le apaga la pantalla, la partida espera a que vuelva, y si alguien recarga la página, al entrar otra vez a la sala vuelve a la partida.

## Servidor de salas propio (opcional)
`server/` es un Worker de Cloudflare con Durable Objects (plan gratuito).
- Cada sala vive ahí y guarda la partida.
- Si quien creó la sala desaparece, a los 30 segundos su pareja queda a cargo.
- También guarda la lista de partidas de la pareja, por si se pierde un celular.

Para activarlo:
1. Publicar `server/` con `npx wrangler deploy`.
2. Poner su dirección en `SERVER_URL`, al inicio de `net.js`.

Mientras `SERVER_URL` esté vacío, el juego se conecta directo entre los navegadores. Si el servidor no responde, también se conecta directo.

## En el celular
- Se puede instalar como app: en el menú del navegador, **Agregar a pantalla de inicio**. Así abre sin barras.
- En **Ajustes** hay volumen de música y efectos, calidad gráfica (usa **Ligera** si el celular se calienta), vibración y pantalla completa.
- En **Personajes** se cambia el atuendo, los colores, los lentes, el sombrero y la capa de cada héroe.

## Archivos
- `index.html` es la entrada.
- `game.js` tiene las reglas, las partidas guardadas y el registro de partidas.
- `world.js` tiene los mapas, `vox.js` los modelos y `ui.js` el menú y la pantalla.
- `net.js` tiene el modo en línea.
- `otros.js` y `otros.css` son la base de **Otros juegos**; `otros-horda.js`, `otros-paint.js` y `otros-duelo.js` son los tres juegos.
- `three.min.js` y `peerjs.min.js` son librerías.
- `server/` es el servidor de salas opcional.
- `dev/` tiene las herramientas de prueba; `dev/icons.py` dibuja los íconos de `icons/` y `dev/pbgen.js` dibuja y revisa los campos de Paintball.
