Doca-AI MVP
==============

Local mock API + UI (MVP testing)

Prerequisites
- Node.js installed

Run mock analysis API:

```bash
npm run api
```

Run UI dev server in another terminal:

```bash
npm run dev
```

Workflow
- Open the UI from the live-server URL (it opens index.html).
- Navigate to Upload/Camera Scan → Open Camera, capture or upload an image.
- The client attempts to POST the image to `http://localhost:4000/api/analyze`.
- If the server is running, the mock API will return realistic mock analysis JSON (used to populate results screen).
- If the server isn't available, the local TF.js analyzer (mock model) is used as a fallback.

Notes
- The mock API is for MVP/demo only. Replace with real model inference on server for production.
- For privacy, require explicit user consent before uploading real patient images.

LLM Chat (Gemini) Setup
-----------------------
To enable natural, real responses in Health Advice via the server chat endpoint:

1) Create a `.env` file in `server/` with your keys:

```
PORT=4000
LLM_PROVIDER=gemini
GEMINI_API_KEY=your_google_generative_ai_key
# optional model override (defaults to gemini-1.5-pro)
GEMINI_MODEL=gemini-1.5-pro
```

2) Install dependencies (already in package.json):

```bash
npm install
```

3) Start the API:

```bash
npm run api
```

4) The client will POST to `http://localhost:4000/api/chat`. If the Gemini key is present, the server uses Gemini; otherwise it falls back to a local heuristic.

Tip: You can also set `LLM_PROVIDER=openai` with `OPENAI_API_KEY` and optional `OPENAI_MODEL`.
