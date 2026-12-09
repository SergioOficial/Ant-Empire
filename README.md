# 🐜 ANT EMPIRE
**Simulador de colonias · Pixel art · Android**

Ant Empire es un juego 2D de simulación y estrategia en el que comienzas con una reina y una pequeña colonia. Esta primera versión incorpora una superficie explorable, vista subterránea, recursos, obreras, huevos, excavación y un primer prototipo de enfrentamiento con una colonia rival.

## Tecnología
- HTML5, CSS y JavaScript Canvas para el juego.
- Android WebView como contenedor nativo.
- Kotlin + Gradle para Android.
- GitHub Actions para compilar el APK automáticamente.

## Compilar
Cada push a `main` ejecuta **Ant Empire Android APK**. También puedes iniciarlo manualmente desde **Actions → Ant Empire Android APK → Run workflow**.

El APK de prueba se publica como artefacto llamado `ant-empire-android`. Esta compilación inicial es de depuración y no requiere secretos de firma. No debe considerarse una versión de lanzamiento firmada.

## Controles
- **Exterior / Hormiguero:** cambia entre la superficie y las cámaras subterráneas.
- **Enviar a recolectar:** consigue alimento.
- **Excavar cámara:** gasta tierra para ampliar el nido.
- **Criar obrera:** añade un huevo que puede convertirse en obrera.
- **Pausa:** detiene la simulación.

## Próximas etapas
1. IA individual y rutas de feromonas.
2. Reina, larvas, pupas y ciclo de vida más detallado.
3. Castas de soldados y combate real con animaciones.
4. Territorio generado, biomas, clima y especies.
5. Guardado persistente, progresión y multijugador LAN.

## Licencia
Código del proyecto: MIT. Los recursos gráficos iniciales se dibujan mediante Canvas y CSS, sin paquetes gráficos externos.
