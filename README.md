# Arduino Studio

A browser-based 3D Arduino workbench inspired by the inspected reference site's warm technical-illustration style. There are no lessons or course progression.

## Run locally

```bash
python -m http.server 4173 --directory dist
```

Open http://localhost:4173. The project is buildless and self-hosts its Three.js modules, fonts, and application assets.

## Features

- Procedural Arduino Uno, breadboard, electronic components, and jumper wires.
- Seven interactive circuits: blink, button, potentiometer, RGB LED, ultrasonic sensor, servo, and buzzer.
- Component inspectors, live parameter controls, generated Arduino sketches, and a serial monitor.
- Orbit/pan/zoom controls, component picking, labels, current animation, and connection diagrams.
- Local project preferences and parameter persistence, sketch copy/download, and responsive layouts.

The simulations model the supplied circuit configurations. Sketches are generated from parameters for export; the application does not compile arbitrary C++ or model arbitrary wiring.

## Verification

```bash
node --test tests/simulation.test.mjs
node --check dist/app.js
node --check dist/scene.js
```

## Dependencies and assets

Three.js 0.186.0 is bundled in `dist/assets` under its MIT license. Barlow, Barlow Semi Condensed, and JetBrains Mono font licenses are included beside the font files. All component models, interface illustrations, and application logic were written for this project. No original application bundles or creator watermark assets are used.
