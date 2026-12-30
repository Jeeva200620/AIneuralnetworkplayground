. "$PSScriptRoot/env.ps1"
blood build neuro --target wasm32-unknown --emit cdylib -o ../public/neuro.wasm
exit $LASTEXITCODE
