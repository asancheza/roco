# Roco — City Hopper

[Jugar en el navegador](https://alejandrosanchezacosta.com/roco/) · [Miami Express](https://alejandrosanchezacosta.com/roco/play/?city=miami) · [Código fuente](https://github.com/asancheza/roco)

Arcade 3D de repartos con un robot de seis ruedas. Seis ciudades, contrarreloj, autopista costera continua, pedidos dobles, mejoras y combos. Incluye una portada de estilo oscuro y el juego en `play/`. Three.js y Vite; sin modelos externos, fuentes remotas, cuentas ni servicios de backend. Open source con licencia MIT.

## Ejecutar

Requiere Node.js 20.19+ o 22.12+.

```sh
npm install
npm run dev
```

Abre la dirección local que indique Vite para la portada; `/play/` abre el juego. `npm run build` genera ambas páginas en `dist/`; `npm run preview` permite probarlas. Las rutas relativas funcionan también al desplegar en un subdirectorio de GitHub Pages.

`npm test` comprueba físicas, colisiones, salidas libres, pedidos, turbos, rampas, combos, medallas y persistencia. Con el servidor de desarrollo abierto, `npx playwright install chromium` y `npm run smoke` recorren las seis ciudades con teclado en Chromium y comprueban portada, controles móviles y récords tras recargar. `ROCO_URL` cambia la URL base y `ROCO_SCREENSHOTS` permite guardar capturas.

`npm run smoke:arcade` recorre la autopista con teclado, entrega en un desvío sin pulsar F, continúa más allá del mapa original, espera al fin de la cuenta atrás y comprueba los récords al recargar, los pedidos dobles en móvil y el modo de ruta libre.

## Ciudades

Bahía Bonita sirve como introducción. Madrid reinterpreta Gran Vía, Callao y Plaza de España con el Edificio España, Carrión, Cines Callao y Metrópolis. San Francisco tiene una cuadrícula de casas victorianas y un puente rojo; Bangkok, un canal y un mercado; Río, fachadas de colores, montañas y un paseo marítimo; Miami, arquitectura art déco y playa.

Son escenarios estilizados, no reproducciones cartográficas. Las rutas urbanas crecen desde 62 × 62 hasta 156 × 156 unidades. Todas las ciudades pueden elegirse desde el principio. Los turnos con al menos tres entregas abren equipos del taller; récords y medallas son locales a este navegador y se guardan por separado para cada modo.

## Contrarreloj y Miami Express

El modo predeterminado empieza con **90 segundos**. Cada entrega suma **10–25 segundos**, según distancia, rapidez y cuidado. Los pedidos siguen después de la tercera entrega; el turno termina al agotarse el reloj. Pausar o cambiar de pestaña detiene la cuenta atrás. En las ciudades, **F** recoge un pedido y **G** acepta dos: el segundo también se deteriora mientras lo llevas, pero puedes entregar ambos sin volver a Miga.

**Miami Express cambia de dinámica:** una autopista costera con curvas suaves, sin borde frontal ni límite longitudinal. Doce tramos reutilizables generan el escenario alrededor del robot mientras avanzas; las salidas aparecen cada 420 unidades. La cámara baja mira hacia delante, **W** sigue la dirección de la autopista, **A/D** cambia de carril y **Shift** activa el turbo. La carga está asegurada y no hay conos, barreras ni peatones cruzando.

Arrancas con el primer pedido cargado. Entra en el desvío señalado para entregar automáticamente a ocho unidades del punto; recibes tiempo y el siguiente destino sin volver a la cafetería. Si te pasas una salida por 90 unidades, se señala la siguiente: no necesitas dar marcha atrás. La ruta urbana de Miami sigue disponible en el modo libre.

## Jugar

- WASD o flechas: movimiento relativo a la cámara.
- Mayúsculas: turbo; la batería se recarga al dejar de usarlo.
- Espacio: saltar obstáculos bajos.
- F o botón táctil F: recoger/entregar cerca del marcador.
- Arrastrar el fondo o Q/E: girar la cámara.
- R: detenerse y volver a la última posición segura.
- Escape o botón de pausa: pausar/reanudar.

En **Ruta libre**, recoge cada pedido en Miga y sigue el marcador hasta su destino. El turno tiene tres entregas y no hay cuenta atrás. Ganas puntos por entregas, propinas por rapidez, derrapes limpios, rampas y pasar cerca de vecinos sin chocar. Los combos llegan hasta ×5, caducan tras diez segundos sin puntuar y se pierden al chocar.

El café se derrama al girar fuerte; el helado se derrite y la pizza pierde temperatura. Los círculos verdes dan 2,4 segundos de superturbo y recargan batería, con doce segundos de recuperación. Las rampas permiten superar barreras; los charcos reducen agarre y velocidad. Chocar resta puntos y cuidado, pero no bloquea el turno. El taller permite elegir motor sport, batería XL o suspensión protectora.

Hay peatones, perros, otros robots y vecinos que saludan al recibir pedidos. El sonido es opcional, generado localmente y desactivado inicialmente. El juego no incluye analítica ni sube tus puntuaciones a un servidor. Si el almacenamiento local no está disponible, se muestra un aviso y el progreso solo vive en la página abierta.

## Publicar

El workflow `.github/workflows/pages.yml` ejecuta las pruebas, construye la portada y el juego y despliega `dist/` a GitHub Pages al subir cambios a `main`. El repositorio debe tener Pages habilitado con GitHub Actions como origen.

Es un prototipo web, no un proyecto importable en Godot. Personaje y geometría son procedurales; las imágenes de la portada son capturas del propio juego. No incluye assets de Mario ni Crazy Taxi.

## Licencia

[MIT](LICENSE). Puedes usar, modificar y redistribuir el proyecto conservando el aviso de licencia. Las dependencias mantienen sus respectivas licencias.
