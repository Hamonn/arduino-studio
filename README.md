# Arduino Studio

A browser-based 3D Arduino workbench inspired by the inspected reference site's warm technical-illustration style. There are no lessons or course progression.

## Run locally

```bash
bash run.sh
```

Open http://localhost:4173. If that port is taken, run `PORT=4174 bash run.sh` and open that port instead. Files are served with `Cache-Control: no-cache`, so a normal reload picks up changes. The project is buildless and self-hosts its Three.js modules, fonts, and application assets.

## Features

- Procedural Arduino Uno, breadboard, electronic components, and jumper wires.
- Seven interactive circuits: blink, button, potentiometer, RGB LED, ultrasonic sensor, servo, and buzzer.
- Component inspectors, live parameter controls, generated Arduino sketches, and a serial monitor.
- Orbit/pan/zoom controls, component picking, labels, current animation, and connection diagrams.
- Local project preferences and parameter persistence, sketch copy/download, and responsive layouts.
- A custom circuit builder with manual component placement, draggable parts, rotation, and coloured jumper wires.
- Real breadboard strip/rail connectivity, additional breadboards, and one stackable prototyping shield.
- Pin drivers for digital output, blinking, PWM, servo position, tone, and pull-up inputs.
- Wiring-dependent component behavior, basic electrical diagnostics, undo/redo, and circuit JSON import/export.

## Build a custom circuit

1. Click **Build a circuit** in the header. The existing circuit presets remain available through **Circuit presets**.
2. Click a component in the parts bin, then click a breadboard hole. You can also drag a component from the bin, or enter its board, row, column, and rotation in the inspector.
3. Select **Wire**, click the source terminal, and click its destination. Arduino headers, breadboard holes, component pins, and shield pads all accept wires. The inspector offers exact terminal selectors as an alternative.
4. Select a component to edit its properties. Drag placed components to move them, or use the inspector's placement controls. The rotate button turns a component 90 degrees. **Erase** and **Remove** delete parts or wires; undo/redo can restore changes.
5. Click an Arduino digital pin to choose its driver: HIGH, LOW, blinking, PWM on supported pins, servo angle, tone, or input/pull-up. Click **Run simulation** to evaluate the wiring.
6. Add the **Proto shield** from the parts bin to mount it above the Uno. Its headers pass through to the matching Arduino pins; its 12 × 5 center pads are isolated. Components can be placed on those pads and wired manually. Only this one shield type is included.
7. **Save circuit** downloads a JSON file containing boards, components, properties, wires, and pin drivers. **Open** restores it. The current custom circuit is also saved in this browser. **Export sketch** downloads the corresponding Arduino pin-driver sketch.

## Circuits panel

The **Circuits** button in the sidebar (or the **O** key) opens a panel with two sections:

- **Examples**: the seven interactive presets, with search across names, descriptions, and features such as "PWM" or "analog input".
- **My circuits**: up to 24 custom circuits kept in this browser. **New circuit** starts a blank one in the builder, and **Import** adds a saved JSON file as a new entry. Each circuit shows a top-view thumbnail of its boards, parts, and wires. Click the thumbnail (or the eye button) to expand a larger preview with its parts and their positions, every connection by terminal name, and the pin drivers, without leaving the current circuit. For each circuit you can also open it, rename it inline, duplicate it, export it as JSON, or delete it (click twice to confirm). Edits in the builder are saved to whichever circuit is open, and the header name follows it. A custom circuit saved by an earlier version is migrated as "My first circuit".

## Editing the sketch

The sketch panel shows the sketch generated from the current circuit. Click the pencil button (or the **Sketch** sidebar button, then the pencil) to edit it:

- Edits are kept separately for every preset and every custom circuit, saved automatically in this browser (also with **Ctrl/Cmd+S**). **Tab** indents and **Esc** finishes editing.
- An **EDITED** badge marks a changed sketch. **Copy** and **Export sketch** use your edited code.
- The diff button compares your code with the generated sketch line by line.
- If you change the circuit after editing, the badge turns into **EDITED · OUT OF DATE**. Your code is kept. Reset (click twice) brings back the generated sketch.
- The simulation still follows the circuit and its settings, not the edited code. Edits are meant for uploading to a real board.

**LED starter** loads an editable example: D13 → 220 Ω resistor → LED anode, with the cathode connected to GND. It can be cleared or altered like any custom circuit.

Breadboard A–E share a net within each numbered column; F–J share a separate net. The center trench separates those groups. Each of the four power rails runs across its breadboard. Additional breadboards have independent connections until joined by wires.

Custom circuits use a DC nodal model with resistors, piecewise LED behavior, button connectivity, potentiometer voltage division, and behavioral servo/buzzer/sensor loads. They support the supplied component types and pin drivers; this is not a full SPICE solver or arbitrary Arduino C++ compiler. PWM uses an average voltage approximation. Sensor distance is an adjustable behavioral reading rather than an ultrasonic propagation model. Prototyping-shield pads are simulated as isolated connection points.

Shortcuts in builder mode: **V** select, **W** wire, **Delete** remove selection, **Escape** cancel placement/wiring, **Ctrl/Cmd+Z** undo, **Ctrl/Cmd+Shift+Z** redo. Camera orbit, zoom, and pan still work on empty workspace; Shift-drag pans.

## Verification

```bash
node --test tests/*.test.mjs        # unit tests, including the module version check
node tests/e2e/run.mjs              # browser E2E suites (headless Chromium)
node tests/e2e/run.mjs sketch       # only suites whose name contains "sketch"
```

The E2E runner starts `run.sh` on a free port and a headless Chromium with a throwaway profile, then stops both. It looks for `chromium`, `chromium-browser`, `google-chrome`, or `google-chrome-stable`; set `CHROME_BIN` to use another binary. Screenshots are written to `tests/e2e/output/`, which is ignored by git.

## Module versions (cache busting)

Every local module import, the stylesheet, and the entry script carry `?v=<content hash>`, so browsers never mix cached old modules with new ones. After changing anything in `dist/`, run:

```bash
node scripts/version-assets.mjs           # update the version everywhere
node scripts/version-assets.mjs --check   # verify (also enforced by the unit tests)
```

All references share one version, so a module is never loaded twice under different URLs. Vendor files in `dist/assets/` are not versioned.

## Dependencies and assets

Three.js 0.186.0 is bundled in `dist/assets` under its MIT license. Barlow, Barlow Semi Condensed, and JetBrains Mono font licenses are included beside the font files. All component models, interface illustrations, and application logic were written for this project. No original application bundles or creator watermark assets are used.
