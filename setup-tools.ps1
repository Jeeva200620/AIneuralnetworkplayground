# Optional on a fresh checkout. No administrator access or system PATH change.
$ErrorActionPreference = 'Stop'
$tools = Join-Path $PSScriptRoot 'tools'
New-Item -ItemType Directory -Force $tools | Out-Null
function Expand-VerifiedRelease($url,$file,$digest) {
    $path = Join-Path $tools $file
    if (!(Test-Path $path)) {
        curl.exe -fSL --retry 2 -o "$path.partial" $url
        if ($LASTEXITCODE) { throw "Download failed for $url" }
        Move-Item -LiteralPath "$path.partial" -Destination $path
    }
    if ((Get-FileHash $path).Hash -ne $digest) { throw "Checksum mismatch for $path" }
    tar.exe -xf $path -C $tools
    if ($LASTEXITCODE) { throw "Could not unpack $path" }
}
if (!(Test-Path "$tools/bin/blood.exe")) {
 Expand-VerifiedRelease 'https://github.com/anomalyco/blood/releases/download/v0.0.25/blood-0.0.25-windows-x86_64.zip' 'blood.zip' '5a1b0c39c73243f5371d05e60f9f9880255f1d8e3b5069a86c4c77f4bf81b914'
}
if (!(Test-Path "$tools/wasi-sdk-35.0-x86_64-windows/bin/wasm-ld.exe")) {
 Expand-VerifiedRelease 'https://github.com/WebAssembly/wasi-sdk/releases/download/wasi-sdk-35/wasi-sdk-35.0-x86_64-windows.tar.gz' 'wasi.tgz' '1b7b1a913800d15a033e70ec0d2ea5809023e683e08d0d57fd88c752545935ab'
}
. "$PSScriptRoot/env.ps1"
blood --version
clang --print-targets
wasm-ld --version
blood load .
exit $LASTEXITCODE
