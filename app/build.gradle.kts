import java.net.URL

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val downloadLauncherIcon by tasks.registering {
    val iconUrl = "https://raw.githubusercontent.com/SergioOficial/Ant-Empire/main/IMG-20261209-WA0052.jpg"
    val iconFile = layout.projectDirectory.file("src/main/res/mipmap-nodpi/ic_launcher.jpg")
    outputs.file(iconFile)
    doLast {
        val target = iconFile.asFile
        target.parentFile.mkdirs()
        URL(iconUrl).openStream().use { input ->
            target.outputStream().use { output -> input.copyTo(output) }
        }
        require(target.length() > 1000L) { "El icono oficial no se descargó correctamente." }
    }
}

val downloadPixelArtTextures by tasks.registering {
    val textureFiles = listOf(
        "pixel_art_forest.png" to "https://opengameart.org/sites/default/files/pixel_art_forest.png",
        "pixel_art_cave.png" to "https://opengameart.org/sites/default/files/cave_assets_1.png"
    )
    outputs.files(textureFiles.map { (name, _) -> layout.projectDirectory.file("src/main/assets/$name") })
    doLast {
        textureFiles.forEach { (name, assetUrl) ->
            val target = layout.projectDirectory.file("src/main/assets/$name").asFile
            target.parentFile.mkdirs()
            val connection = URL(assetUrl).openConnection()
            connection.connectTimeout = 20000
            connection.readTimeout = 30000
            connection.setRequestProperty("User-Agent", "Ant-Empire-Android-Builder/1.0")
            connection.getInputStream().use { input -> target.outputStream().use { output -> input.copyTo(output) } }
            require(target.length() > 500L) { "La textura CC0 $name no se descargó correctamente." }
            val signature = target.inputStream().use { input -> ByteArray(8).also { input.read(it) } }
            val pngSignature = byteArrayOf(0x89.toByte(), 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A)
            require(signature.contentEquals(pngSignature)) { "El archivo $name no es un PNG válido." }
        }
    }
}

val downloadGameArtwork by tasks.registering {
    val artwork = listOf(
        "menu_background.jpg" to "https://raw.githubusercontent.com/SergioOficial/Ant-Empire/main/IMG-20261210-WA0008.jpg",
        "ant_reference.jpg" to "https://raw.githubusercontent.com/SergioOficial/Ant-Empire/main/IMG-20261210-WA0007.jpg"
    )
    outputs.files(artwork.map { (name, _) -> layout.projectDirectory.file("src/main/assets/$name") })
    doLast {
        artwork.forEach { (name, url) ->
            val target = layout.projectDirectory.file("src/main/assets/$name").asFile
            target.parentFile.mkdirs()
            URL(url).openStream().use { input -> target.outputStream().use { output -> input.copyTo(output) } }
            require(target.length() > 1000L) { "No se pudo descargar el arte: $name" }
            val sig = target.inputStream().use { input -> ByteArray(2).also { input.read(it) } }
            require(sig[0] == 0xFF.toByte() && sig[1] == 0xD8.toByte()) { "El arte $name no es JPEG válido." }
        }
    }
}

tasks.named("preBuild").configure {
    dependsOn(downloadLauncherIcon, downloadPixelArtTextures, downloadGameArtwork)
}

val antEmpireVersion = Regex("""version:\s*'([^']+)'""")
    .find(file("src/main/assets/version.js").readText())?.groupValues?.get(1) ?: "0.6.1"

val signingStorePath = System.getenv("ANT_KEYSTORE_PATH")
val signingStorePassword = System.getenv("ANT_KEYSTORE_PASSWORD")
val signingKeyAlias = System.getenv("ANT_KEY_ALIAS")
val signingKeyPassword = System.getenv("ANT_KEY_PASSWORD")

android {
    namespace = "com.sergiodev.antempire"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.sergiodev.AntEmpire1"
        minSdk = 23
        targetSdk = 35
        versionCode = 1000 + (System.getenv("GITHUB_RUN_NUMBER")?.toIntOrNull() ?: 1)
        versionName = antEmpireVersion
    }

    signingConfigs {
        create("release") {
            if (!signingStorePath.isNullOrBlank()) {
                storeFile = file(signingStorePath)
            }
            storePassword = signingStorePassword
            keyAlias = signingKeyAlias
            keyPassword = signingKeyPassword
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildTypes {
        getByName("release") {
            signingConfig = signingConfigs.getByName("release")
            isMinifyEnabled = false
            isShrinkResources = false
        }
        getByName("debug") {
            isMinifyEnabled = true
            isShrinkResources = true
        }
    }
}
