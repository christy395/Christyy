plugins {
    id("com.android.application")
}

val configuredGameUrl = providers.gradleProperty("NEXUS_GAME_URL")
    .orElse(providers.environmentVariable("NEXUS_GAME_URL"))
    .orElse("")
    .get()
    .replace("\\", "\\\\")
    .replace("\"", "\\\"")

android {
    namespace = "com.nexusrp.mobile"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.nexusrp.mobile"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "0.1.0"
        buildConfigField("String", "DEFAULT_GAME_URL", "\"$configuredGameUrl\"")
    }

    buildFeatures {
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}
