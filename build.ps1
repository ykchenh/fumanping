# Debug build. Needs JDK 17, Android SDK 35 and Gradle 8.9+ (JAVA_HOME / ANDROID_HOME set, gradle on PATH).
$ErrorActionPreference = "Stop"
Set-Location (Split-Path -Parent $MyInvocation.MyCommand.Path)
& gradle --no-daemon :app:assembleDebug
if ($LASTEXITCODE -ne 0) { throw "Gradle build failed: $LASTEXITCODE" }
Write-Host "APK: app\build\outputs\apk\debug\app-debug.apk"
