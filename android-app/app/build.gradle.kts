plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val configuredGameUrl = providers.gradleProperty("NEXUS_GAME_URL")
    .orElse(providers.environmentVariable("NEXUS_GAME_URL"))
    .orElse("")
    .get()
    .ifBlank { "https://nexus-rp.pages.dev" }
    .replace("\\", "\\\\")
    .replace("\"", "\\\"")

android {
    namespace = "com.nexusrp.mobile"
    compileSdk = 35
    defaultConfig {
        applicationId = "com.nexusrp.mobile"
        minSdk = 26
        targetSdk = 35
        versionCode = 9
        versionName = "0.2.7"
        buildConfigField("String", "DEFAULT_GAME_URL", "\"$configuredGameUrl\"")
    }
    buildFeatures { buildConfig = true }
    kotlin {
        compilerOptions {
            jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17)
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}
