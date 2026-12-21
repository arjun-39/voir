# FORM — 3D Gesture Studio

A simple object creator and gesture-controlled 3D viewer. The built-in V8, local concept shapes, and Gemini-generated assemblies are visual studies, not engineering simulations.

## Start the app

```sh
npm run dev
```

Open `http://127.0.0.1:4173`.

## Create an object

Choose **New object**, enter a name and description, then click **Create 3D study**. You can upload a PNG, JPG, or WebP reference image, or choose **Generate image** before creating the study. Image generation is explicit so a normal create does not make an extra image API request.

The app sends the name, description, and selected or generated image to the local Gemini gateway. Gemini uses Google Search grounding to prepare a short object summary, component descriptions, and source links. The browser builds an editable Three.js assembly from a small set of primitives. The sources support object facts; they do not verify the generated mesh, hidden details, dimensions, or engineering layout. Use **Open 3D model** for a trusted GLB when those need to be accurate.

If the Gemini gateway is unavailable, the app falls back to local procedural concepts. Human body, dam, and nuclear reactor previews are cutaway-style illustrations. Common objects have tailored local concepts; other names get a generic shape study.

Gemini API requests use the quota and billing settings of the configured key. Google Search grounding and generated images may require paid API access; check the active Google AI Studio limits before enabling them. The key stays in the backend environment and is never sent to the browser.

### Gemini gateway setup

```sh
python3 -m pip install -r backend/requirements.txt
cp .env.example .env
```

Add your key to `.env`, then run:

```sh
uvicorn backend.app:app --host 127.0.0.1 --port 8000
```

The Node app proxies `/api` requests to the local gateway.

## Gestures

Click **Gesture mode** to request camera access. Hand tracking runs in the browser; camera frames are not uploaded.

- Pinch and move one hand to rotate the model.
- Pinch with both hands to move the model; spread or bring your hands together to change scale.
- Hold both open palms to frame the model.
- Pull two fists apart to explode the assembly; bring them back together to assemble it.
- Hover an open hand over a part, then pinch to inspect it.
- Quickly pinch and release away from a part to run or pause the model. A left-hand pinch while it runs adjusts animation speed.

Mouse drag, scroll, the **Explode**, **Run model**, and **More** controls remain available. **More** contains Hologram, X-ray, and Sound.

## Imported models and limits

Open a `.glb` to explore an existing model. Imported part selection follows the GLB hierarchy and source names. Models without embedded animation receive a presentation turntable; this does not simulate their real operation. Imported files are not uploaded.

Text and image input can guide a visual study, but cannot supply complete geometry on their own. Gemini citations improve the object description but do not certify anatomy, dimensions, safety, or internal arrangements. Exact human anatomy, dam structure, and reactor layouts still need verified geometry and data.
