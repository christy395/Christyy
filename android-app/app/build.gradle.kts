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
        versionCode = 11
        versionName = "0.2.9"
        buildConfigField("String", "DEFAULT_GAME_URL", "\"$configuredGameUrl\"")
    }
    buildFeatures { buildConfig = true }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

kotlin {
    compilerOptions {
        jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17)
    }
}


dependencies {
    implementation("androidx.webkit:webkit:1.18.0")
}
