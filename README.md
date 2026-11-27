# ofx — 2v2.io

Cheat menu + ESP overlay for 2v2.io, shipped as a Violentmonkey userscript.

## Install

```
https://raw.githubusercontent.com/simba13231/2v2-ofx/dist/ofx-2v2.user.js
```

Open that URL with Violentmonkey enabled → it offers to install. Install from the
raw URL at least once: Violentmonkey reads `@updateURL` from the header **at
install time**, so a script installed from a local file never learns to self-update.

After that it checks ~once a day on its own. Force it with the Violentmonkey
dashboard → **Check for updates**.

## How updates flow

```
push to main
  -> .github/workflows/userscript.yml
     - build       node tools/build-userscript.mjs
     - version     0.<minor>.<commit count>   (strictly increasing)
     - publish     force-push dist/ofx-2v2.user.js to the `dist` branch
  -> Violentmonkey polls `dist` and reinstalls when @version is greater
```

Sources live in `ui/`: `menu.js`, `esp.js`, `boot.js`. Edit those, never the
generated file.

## Local build

```bash
node tools/build-userscript.mjs
```

Runs offline and writes `dist/ofx-2v2.user.js`. Without a configured `owner` it
emits a build with no `@updateURL` — CI fills that in from the repo it runs in.

## Harness

`ui/demo.html` runs the real boot path against a simulated match (fake camera,
bots, pickups) so the projection can be checked without the game.