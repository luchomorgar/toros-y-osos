# Toros y Osos

Juego de defensa de torres en voxel para uno o dos jugadores: Lucho y Yorka.

## Modos
- **Un jugador**: eliges a Lucho o a Yorka.
- **Juntos**: dos personas en la misma computadora (Lucho con WASD, Yorka con las flechas).
- **En línea**: cada quien en su casa, en la misma partida.

## Jugar en línea
1. Los dos abren el link del juego (el de GitHub Pages).
2. Uno elige **En línea → Crear sala** y le pasa el código de 4 letras al otro.
3. El otro elige **En línea**, escribe el código y presiona **Unirme**.
4. El anfitrión elige mapa, dificultad y reglas, y presiona **Jugar**.

Notas:
- La partida corre en el navegador del anfitrión: si cierra la pestaña o la deja en segundo plano, la partida se detiene para los dos.
- Si alguien se desconecta, puede volver a entrar con el mismo código.
- Las salas usan el servidor gratuito de PeerJS. Para usar un servidor propio, abre el juego con `?ps=tu-servidor:puerto`.

## Archivos
`index.html` es la entrada. `dev/` tiene las herramientas de prueba. `game.js` tiene las reglas, `world.js` los mapas, `vox.js` los modelos, `ui.js` la pantalla, `net.js` el modo en línea. `three.min.js` y `peerjs.min.js` son librerías.
