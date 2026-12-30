$root = $PSScriptRoot
$bin = "$root\tools\wasi-sdk-35.0-x86_64-windows\bin"
$env:BLOOD_CC = "$bin\clang.exe"
$env:BLOOD_WASM_LD = "$bin\wasm-ld.exe"
$env:PATH = "$root\tools\bin;$bin;$env:PATH"
Set-Location "$root\engine"
