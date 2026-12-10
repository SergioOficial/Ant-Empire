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

tasks.named("preBuild").configure {
    dependsOn(downloadLauncherIcon)
}

android {
    namespace = "com.sergiodev.antempire"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.sergiodev.AntEmpire1"
        minSdk = 23
        targetSdk = 35
        versionCode = 1000 + (System.getenv("GITHUB_RUN_NUMBER")?.toIntOrNull() ?: 1)
        versionName = "0.2." + (System.getenv("GITHUB_RUN_NUMBER") ?: "1")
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
            isMinifyEnabled = false
            isShrinkResources = false
        }
        getByName("debug") {
            isMinifyEnabled = true
            isShrinkResources = true
        }
    }
}
