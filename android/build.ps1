param([string]$Gradle = '', [string]$JavaHome = $env:JAVA_HOME)
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path $PSScriptRoot -Parent
if (!$JavaHome) {
    $jdk = Get-ChildItem -LiteralPath 'C:\Program Files\Microsoft' -Directory -Filter 'jdk-17*' | Select-Object -First 1
    if ($jdk) { $JavaHome = $jdk.FullName }
}
if (!(Test-Path -LiteralPath (Join-Path $JavaHome 'bin/java.exe'))) { throw 'JDK 17 경로를 -JavaHome으로 지정하세요.' }
$env:JAVA_HOME = $JavaHome
if (!$Gradle) {
    $wrapperRoot = Join-Path $env:USERPROFILE '.gradle/wrapper/dists'
    $found = Get-ChildItem -LiteralPath $wrapperRoot -Filter gradle.bat -Recurse | Where-Object { $_.FullName -match 'gradle-8\.11\.1' } | Select-Object -First 1
    if ($found) { $Gradle = $found.FullName }
}
if (!$Gradle -or !(Test-Path -LiteralPath $Gradle)) { throw 'Gradle 8.11.1의 gradle.bat 경로를 -Gradle로 지정하세요.' }
$sdkRoot = $env:ANDROID_HOME
if (!$sdkRoot) { $sdkRoot = Join-Path $env:LOCALAPPDATA 'Android/Sdk' }
if (!(Test-Path -LiteralPath (Join-Path $sdkRoot 'platforms/android-35'))) { throw 'Android SDK platform 35가 필요합니다.' }
Set-Content -LiteralPath (Join-Path $PSScriptRoot 'local.properties') -Value ('sdk.dir=' + $sdkRoot.Replace('\','/')) -Encoding ascii
$buildRoot = Join-Path $env:LOCALAPPDATA 'HappyDongBkkBuild'
& $Gradle -p $PSScriptRoot "-PmobileBuildRoot=$buildRoot" --no-daemon --console=plain ':app:testDebugUnitTest' ':app:assembleDebug'
if ($LASTEXITCODE -ne 0) { throw 'Android 빌드 또는 단위 검사가 실패했습니다.' }
$apk = Join-Path $buildRoot 'app/outputs/apk/debug/app-debug.apk'
$dist = Join-Path $projectRoot 'dist'
New-Item -ItemType Directory -Path $dist -Force | Out-Null
Copy-Item -LiteralPath $apk -Destination (Join-Path $dist '행복동+.apk') -Force
Copy-Item -LiteralPath $apk -Destination (Join-Path $dist 'happydong-plus.apk') -Force
Get-FileHash -LiteralPath (Join-Path $dist '행복동+.apk') -Algorithm SHA256 | Select-Object Hash
Write-Output "APK: $dist\행복동+.apk"
