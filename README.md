# Script Wars 2026 • QZIRAN

Five independent static projects for the GeekHaven × OpenCode challenges. The [project index](index.html) links directly to each one. Each folder includes its own screenshot, operating instructions and answers to the two engineering questions.

**Development disclosure**  OpenAI Codex autonomously designed, implemented and tested this project under user direction. All application code runs in native browser APIs. There are no third-party runtime dependencies.

## Run locally

From this directory, serve the files with a static server. For example, with Python installed:

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Open [localhost](http://127.0.0.1:8000/). There is no package installation, build step or backend. Use localhost or HTTPS for browser features that need a secure context. Each project can also be served on its own.

|Project|Page|Try first|
|---|---|---|
|[GateCraft](gatecraft/README.md)|[05](gatecraft/index.html)|Pause the SR latch, pulse Reset and step through the two NOR gates.|
|[LogStream 50K](logstream/README.md)|[04](logstream/index.html)|Select ERROR, search for timeout and jump between matches.|
|[PortalTab](portaltab/README.md)|[03](portaltab/index.html)|Open two windows side by side and drag toward the glowing edge.|
|[PixelReplay](pixelreplay/README.md)|[02](pixelreplay/index.html)|Load Orbit cat and change speed during replay.|
|[CadenceLock](cadencelock/README.md)|[01](cadencelock/index.html)|Use only a public practice phrase such as sunny beat. Never enter a password or personal information.|

## Scope

- LogStream uses an original local generator matching the specified event rate. The starter mentioned in the brief was unavailable on the public page.
- PortalTab targets two windows at the same browser zoom on the same display.
- GateCraft and PixelReplay save locally. CadenceLock only writes its limited practice profile when Save is selected. It is a typing exercise with no real authentication or external data transfer.

## Screenshots

|GateCraft|LogStream|
|---|---|
|![Logic simulator](gatecraft/preview.png)|![Log inspector](logstream/preview.png)|

|PortalTab|PixelReplay|CadenceLock|
|---|---|---|
|![Linked court](portaltab/preview.png)|![Pixel editor](pixelreplay/preview.png)|![Typing practice with synthetic intervals](cadencelock/preview.png)|
