# Toros y Osos

Juego de defensa de torres en voxel para uno o dos jugadores: Lucho y Yorka. Pensado sobre todo para el celular.

## Modos
- **Un jugador**: eliges a Lucho o a Yorka.
- **Juntos**: dos personas en la misma pantalla (Lucho con WASD, Yorka con las flechas, o con controles).
- **En línea**: cada quien desde su celular o compu, en la misma partida.

## Mapas
Valle Verde, El Desfiladero, Wall Street (con mercado), El Corporativo (oficina con juntas, quincena y auditorías), El Asedio de Valdoro y El Volcán.

## Jugar en línea
1. Uno abre el juego y elige **Jugar en línea → Crear sala**.
2. Le manda al otro el código de 4 letras, o el enlace con **Compartir enlace** (al abrirlo entra directo a la sala).
3. El anfitrión elige mapa, dificultad y reglas, y presiona **Jugar**.

Notas:
- La partida corre en el navegador del anfitrión: si cierra la pestaña o la deja en segundo plano, la partida se detiene para los dos.
- Si alguien se desconecta, puede volver a entrar con el mismo código.
- Las salas usan el servidor gratuito de PeerJS. Para usar un servidor propio, abre el juego con `?ps=tu-servidor:puerto`.

## En el celular
- Se puede instalar como app: en el menú del navegador, **Agregar a pantalla de inicio**. Así abre sin barras.
- En **Ajustes** hay volumen de música y efectos, calidad gráfica (usa **Ligera** si el celular se calienta), vibración y pantalla completa.
- En **Personajes** se cambia el atuendo, los colores, los lentes, el sombrero y la capa de cada héroe.

## Archivos
`index.html` es la entrada. `game.js` tiene las reglas, `world.js` los mapas, `vox.js` los modelos, `ui.js` el menú y la pantalla, `net.js` el modo en línea. `three.min.js` y `peerjs.min.js` son librerías. `dev/` tiene las herramientas de prueba, y `dev/icons.py` dibuja los íconos de `icons/`.
