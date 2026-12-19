plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// توقيع ثابت من متغيرات البيئة فقط (GitHub secrets) — لا أسرار بالكود.
// الأسماء: COMPANY_KEYSTORE_PATH (مسار ملف .p12 بعد فك COMPANY_KEYSTORE_BASE64)،
// COMPANY_KEYSTORE_PASSWORD، COMPANY_KEY_ALIAS، COMPANY_KEY_PASSWORD.
val companyKeystorePath = System.getenv("COMPANY_KEYSTORE_PATH")
val companyKeystorePassword = System.getenv("COMPANY_KEYSTORE_PASSWORD")
val companyKeyAlias = System.getenv("COMPANY_KEY_ALIAS")
val companyKeyPassword = System.getenv("COMPANY_KEY_PASSWORD")
val hasCompanySigning = !companyKeystorePath.isNullOrBlank() &&
    !companyKeystorePassword.isNullOrBlank() &&
    !companyKeyAlias.isNullOrBlank() &&
    !companyKeyPassword.isNullOrBlank()

android {
    namespace = "com.jaafar.company"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.jaafar.company"
        minSdk = 24
        targetSdk = 34
        versionCode = 10
        versionName = "1.9"
    }

    signingConfigs {
        if (hasCompanySigning) {
            create("company") {
                storeFile = file(companyKeystorePath!!)
                storePassword = companyKeystorePassword
                keyAlias = companyKeyAlias
                keyPassword = companyKeyPassword
                storeType = "PKCS12"
            }
        }
    }

    buildTypes {
        debug {
            if (hasCompanySigning) signingConfig = signingConfigs.getByName("company")
        }
        release {
            if (hasCompanySigning) signingConfig = signingConfigs.getByName("company")
            isMinifyEnabled = false
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    packaging { resources { excludes += "/META-INF/{AL2.0,LGPL2.1}" } }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
}

// بناء release بدون توقيع ثابت يفشل برسالة واضحة بدل APK لا يثبّت فوق القديم.
tasks.configureEach {
    if (name == "assembleRelease" || name == "bundleRelease") {
        doFirst {
            if (!hasCompanySigning) {
                throw GradleException(
                    "توقيع الشركة غير مضبوط: عيّن COMPANY_KEYSTORE_PATH وCOMPANY_KEYSTORE_PASSWORD وCOMPANY_KEY_ALIAS وCOMPANY_KEY_PASSWORD من GitHub secrets قبل بناء release."
                )
            }
        }
    }
}
