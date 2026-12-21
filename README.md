# FORM — 3D Gesture Studio

An immersive viewer for any usable GLB model, with a procedural V8 demo. The demo geometry and mechanism animation are illustrative.

## Start

```sh
npm run dev
```

Open `http://127.0.0.1:4173`.

## Create or open an object

Choose **Open 3D model** for a local `.glb`, or **New object** to name a workspace, add notes, and select reference images. A workspace can be created before a model is available; the viewer then waits for a GLB.

The optional Gemini reference analysis proposes visible components from PNG, JPG, or WEBP images. It does not generate 3D geometry. Images are sent only after **Analyze images with Gemini** is pressed. To start the local gateway, install the backend requirements, add a server-side key to `.env`, then run:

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

Photo or text to mesh generation is not implemented. Imported model parts follow the GLB's top-level hierarchy; unknown names and units remain unknown. Imported animation clips play when present; a model without clips gets presentation turntable motion. The built-in V8 animation and sound are illustrative, not an engineering simulation or a recording of a specific engine.
