# FORM — 3D Gesture Studio

A dual-mode 3D object explorer with a simple create flow, searchable parts, hand gestures, object sound, and portable study exports.

## Run locally

```sh
npm run dev
```

Open `http://127.0.0.1:4173`. To enable Gemini research and voice questions, install the backend dependencies and add a server-side key to `.env`:

```sh
python3 -m pip install -r backend/requirements.txt
cp .env.example .env
uvicorn backend.app:app --host 127.0.0.1 --port 8000
```

The key stays in the backend environment. Gemini calls use the key’s provider quota and billing settings; image generation, search grounding, and voice answers may use paid API features. Creating a recent study again uses its saved local result without another Gemini request.

## Create and explore

Choose **New object**, enter a name and short description, and click **Create 3D study**. An image is optional. The backend asks Gemini for a source-grounded summary and component suggestions. The browser builds an editable assembly from primitive shapes. Its part labels can be researched, but the geometry is illustrative and does not inherit the sources’ accuracy. Human body, dam, and reactor studies do not claim verified anatomy, dimensions, or internal engineering layouts. Open a verified GLB when that accuracy matters.

Recent Gemini studies are saved in this browser. Imported GLBs stay on the device and are not uploaded. One-part files load normally; **Explode** is disabled with an explanation because a single part cannot be separated.

### Gesture guide

Click **Gesture mode** to show the full camera view behind the model. Hand tracking is local to the browser and capped at 30 FPS. A live cue highlights the gesture being recognized. If no hands are found, the cue suggests moving closer or improving the light. Tracking and model motion stop when the page is hidden.

- Pinch and move one hand to rotate; point or open a hand over a part and pinch to inspect it.
- Pinch with both hands to move and scale the view.
- Pull two fists apart to explode parts; bring them back together to assemble.
- Hold both open palms to re-frame the object.
- A quick pinch and release away from a part runs or pauses the model.
- While sound or motion is active, the chosen speed hand controls speed. Change **Speed hand** between left and right in the gesture guide.
- Hold one fist briefly to clutch gesture movement. Thumbs up and down toggle sound; a peace sign toggles hologram view.

Mouse drag, scroll, and touch work in the viewport. Keyboard controls: **Space** reset, **R** re-center, **E** explode, **H** hologram, **M** mute, **X** X-ray, **G** gesture mode, and **Enter** run or pause.

### Display and sound

Normal view uses a monochrome studio look. Hologram view switches to a black field, scanlines, a radial HUD, an additive Fresnel rim, and a particle shell without reloading the model. **Pepper’s Ghost** arranges four mirrored copies for a physical four-way reflection pyramid; a screen alone does not create a floating image.

Sound is synthesized locally for the current object or selected part, with cues such as motor rumble, water flow, heartbeat and breath, turbine hum, or servo tones. These are illustrative sounds, not authentic recordings. **Add sound file** plays a recording you provide. Hologram, explode, part selection, and reset have short action cues while object sound is on.

## Parts, Q&A, and exports

Use **Parts** to search the model inventory and focus a component. X-ray and explode views help inspect the assembly. In a part card, **Ask about this part** listens for a spoken question, sends its text and current study notes to the Gemini backend, shows source links, and reads the answer aloud where browser speech support is available.

Open **More** for:

- **Export GLB** — save the current assembly with hologram effects removed.
- **Export manifest** — save part names, local anchors, explode vectors, descriptions, material notes, sound keys, and research citations as JSON.
- **Export research sheet** — save a printable HTML summary; use the browser’s print dialog to save it as PDF.
- **Save screenshot** — capture the model view and, in gesture mode, the camera and hand overlay.
- **Record clip** — record the 3D view as WebM.
- **Quality** — switch between high and fast rendering presets.

Validate an exported GLB and its companion manifest with:

```sh
python3 tools/validate_asset_contract.py object.glb object.manifest.json
```

## Generation limits

This repository does not currently include Blender or a text/image-to-3D service. The one-click create flow makes a research-backed illustrative primitive assembly; it does not create a production CAD asset. The validator checks GLB structure and named-node/manifest links, not the engineering accuracy of geometry. The viewer can also import a verified GLB directly for detailed exploration.
