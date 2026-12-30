# NeuroViz

Train a 2 → 4 → 1 binary classifier in your browser. React and TypeScript handle controls, data entry, drawing and scheduling. Blood 0.0.25 runs the neural network in WebAssembly. No model API, backend or external AI library is involved.

## Run on this computer

From this directory in PowerShell run `npm.cmd run dev` and open the local address Vite prints. The compiled module is included. On a fresh checkout use Node 22.18 or later and run `npm.cmd ci` once first. Use an HTTP server because loading a Wasm module from a file URL can fail.

## Explore

- Select XOR or Linear. Each replaces the dataset with 80 repeatable points and resets the network.
- Train performs four full epochs per screen update. Pause freezes the current model. Step performs one full epoch and pauses.
- Change the learning rate from 0.001 to 0.1. Reset keeps the selected rate and points.
- Select a brush and click or tap to add a point. Training continues with the current weights. Loss history starts over when the data changes and shows up to 400 recent samples. The thin contour marks 50% predicted probability.
- Clear Canvas removes all points and pauses. It preserves the weights. Use Reset as well to start from scratch. A reload restores the initial XOR example.

## Engine and build

The portable Blood and WASI SDK tools live under tools/ on this Windows x64 machine. Git excludes these large tools. To restore them on another Windows x64 checkout run `pwsh -NoProfile -File setup-tools.ps1`. It verifies both release hashes before extraction. PowerShell 7, curl and tar are required. Blood stores compiler data in its default user cache outside the Git checkout. Only the build process changes PATH.

Run `npm.cmd run engine` after changing Blood code. The build targets wasm32-unknown and exports a library with no imports. The browser calls the module constructor once and allocates a 621-element float buffer using the Blood allocator. See engine/src/model.blood for its layout. The React host uses the raw Wasm exports in place of the full ui.web scene renderer.

Each hidden unit uses tanh on centered coordinates. The output uses a stable sigmoid. Training calculates mean binary cross-entropy from logits and applies full-batch gradient descent. The displayed accuracy is measured on the current training points.

Run `npm.cmd run build` for a static production site in dist/. Serve at the domain root with application/wasm for .wasm files. If the app cannot load, check the HTTP response for /neuro.wasm and rebuild the engine if needed.

## Verify

Run these commands from the project directory in PowerShell 7.

```powershell
npm.cmd run build
npm.cmd test
. ./env.ps1
blood test --engine vm
blood test --engine vm --seeds 32
blood check
blood lint
```

The browser tests require Google Chrome and use Playwright with the local production build. The VM tests need no native C++ linker. The env script switches to engine/. Use `Set-Location ..` to return.

[Browser measurements](evidence/browser.json) include the exact Chrome version, epoch counts, training metrics, console errors and raw and gzip byte counts. Timing can change the epoch where the browser pauses. See [Linear](evidence/Linear.png), [XOR](evidence/XOR.png), [mobile](evidence/width-390.png) and [Blood test output](evidence/tests.txt).

The [buggy run](evidence/buggy.txt) at commit 280c64c adds the gradient and raises the single-example loss from 0.6513597311 to 0.6522409468. Commit 91298bd subtracts it and [passes the same test](evidence/fixed.txt). Use `git diff 280c64c 91298bd -- engine/src/model.blood` to inspect the fix.
