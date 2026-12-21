# FORM — 3D Gesture Studio

An immersive viewer for any usable GLB model, with a procedural V8 demo. The demo geometry and mechanism animation are illustrative.

## Start

```sh
npm run dev
```

Open `http://127.0.0.1:4173`.

## Create or open an object

Choose **New object**, describe what you want, then click **Generate free preview**. The built-in local composer uses Three.js shapes and needs no API key, upload, or network call. It makes illustrative previews for common objects such as cars, chairs, tables, lamps, phones, laptops, houses, plants, robots, gears, bicycles, and airplanes. Other prompts get a generic concept form. It is not a detailed arbitrary text-to-mesh model, and dimensions, part functions, and motion are not engineering-accurate.

Choose **Open 3D model** when you already have a `.glb`. The optional reference-image analysis proposes visible components from PNG, JPG, or WEBP images; it does not change or generate the preview. Images are sent only after **Analyze selected images** is pressed. To start the local analysis gateway, install the backend requirements, add a server-side Gemini key to `.env`, then run:

```sh
uvicorn backend.app:app --host 127.0.0.1 --port 8000
```

## Controls

- Drag to orbit; scroll to zoom; click a part to isolate it and inspect its source metadata.
- **Gesture mode** requests the camera after a click. Pinch to rotate; two pinches to move and scale; hold a point on a part then pinch to inspect; hold two fists to explode or assemble. When motion is running, a left pinch raises the demo throttle.
- Tracking smooths landmarks, scales pinch detection to palm width, and uses a release threshold plus dwell/cooldown for discrete gestures. Recenter and mouse controls remain available.
- **Explode**, **Hologram**, and **X-ray** switch between scene views. Hologram points are sampled across the model surface.
- **How it works** gives the demo a four-stroke guide with optional browser speech. Imported models use their embedded animation names or project notes; model metadata alone is not treated as a verified explanation.
- **Sound** enables a synthesized V8 sound. For an imported model, attach an audio file; it plays while model motion runs.

Camera frames are processed in the browser and are not recorded or sent to the analysis gateway. Imported model files and attached sounds remain local.

## Limits

The free composer is procedural and supports a finite set of common shapes. Arbitrary high-detail text-to-3D generation needs a separate local model and suitable GPU hardware, or an external service. Imported model parts follow the GLB's top-level hierarchy; unknown names and units remain unknown. Imported animation clips play when present; a model without clips gets presentation turntable motion. The built-in V8 animation and sound are illustrative, not an engineering simulation or a recording of a specific engine.
