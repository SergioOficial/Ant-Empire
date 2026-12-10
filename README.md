# 🐜 ANT EMPIRE

**Estrategia de colonias · Pixel art 2.5D · Android horizontal**

Ant Empire es un juego de estrategia y gestión de hormigueros. Cuida a la reina, organiza las castas, excava galerías, administra recursos y envía expediciones contra colonias rivales.

## 📲 Descargar para Android

[**⬇️ DESCARGAR APK DIRECTAMENTE**](https://github.com/SergioOficial/Ant-Empire/releases/latest/download/ant-empire.apk)

[Ver compilaciones y versiones](https://github.com/SergioOficial/Ant-Empire/releases)

## 🎮 Sistemas incluidos

- Menú principal, modo historia, modo libre, tutorial del Profesor Hormiga, ajustes y créditos.
- Pantalla horizontal con interfaz fija.
- Hormiguero de bloques con tierra excavable, piedra indestructible, túneles y cámaras.
- Cámara real inicial de 6 × 7 bloques, reina permanente y seis huevos iniciales.
- Ciclo de puesta de huevos; eclosión de dos segundos y capacidad limitada por la cámara real.
- Constructoras que caminan a los trabajos, excavan y construyen por tres fases de dos hongos.
- Prioridad por cámara/zona para ordenar los trabajos de construcción.
- Obreras que salen al bosque, recogen cinco unidades y regresan al hormiguero.
- Exploradoras que salen y revelan el territorio.
- Almacén con capacidad base y ampliación por bloques.
- Cuarteles con capacidad de un guerrero por bloque.
- Cartas de cinco castas seleccionables: constructoras, obreras, exploradoras, defensoras y guerreros.
- Expediciones contra panal de abejas, nido de termitas y colonia de hormigas rojas.
- Guardado local con migración de partidas anteriores.
- Música, comprobador de versión y manifiesto remoto.

## 🌳 Arte pixel art

Las texturas de bosque y cueva se descargan durante la compilación y se empaquetan dentro de la APK para funcionar sin conexión. Se utiliza renderizado de pixel art con suavizado desactivado.

Créditos de recursos:
- Pixel Art Forest Tilesets — AdebGameSoft, CC0, OpenGameArt.
- Cave Tileset — GrafxKid, CC0, OpenGameArt.
- 2D Tilesets — kddove85, CC0, OpenGameArt.

## 🐜 Colonias rivales

1. Panal de abejas: recompensa de miel.
2. Nido de termitas: recompensa de piedra.
3. Colonia de hormigas rojas: recompensa de hongos.

Los guerreros son la casta que participa en las expediciones; los enviados no regresan.

## 🛠️ Compilación

- HTML5, CSS y JavaScript Canvas dentro de Android WebView.
- Kotlin, Gradle 8.9 y Java 17.
- GitHub Actions compila el APK en cada push a `main`.
- Cada compilación publica un artefacto y un APK en Releases.
- Identificador Android: `com.sergiodev.AntEmpire1`.
- Versión de juego: **0.6.1**.

## Estado del proyecto

El juego está en desarrollo público. El multijugador LAN todavía no está implementado y aparece como próximamente. Las compilaciones actuales usan firma de depuración; no son paquetes firmados para Google Play.

## Licencia

Código del proyecto: MIT. Los recursos gráficos mantienen sus licencias originales indicadas arriba.


### Arte personalizado v0.6.1
- `menu_background.jpg`: ilustración horizontal del bosque usada como fondo del menú.
- `ant_reference.jpg`: boceto de dos hormigas usado como base visual de los sprites del juego; se elimina el fondo blanco al cargarlo.
- Las imágenes originales permanecen en la raíz como fuentes del proceso de compilación.
- Pantalla Android inmersiva sin márgenes blancos y controles de menú reforzados para WebView.
