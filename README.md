# EditBee AI — AI video studio
by Jafer Mohammed · AqionLabs. Local-first: generation runs on your laptop GPU, editing runs on your CPU.

- **Generate Video** (`/generate/*`): Text to Video · Image to Video · Image · Assets · Favorites. Sends ComfyUI API
  workflows (Wan 2.2 TI2V 5B, SDXL Lightning) to your local ComfyUI.
- **Edit Video** (`/edit`): drag-and-drop raw clips → upload (Google Drive "EditBee" folder or local mock) → optional prompt →
  9:16 / 16:9 → caption styling → CC-BY music → auto-edit (silence cut, Whisper captions, ducked music, −14 LUFS, H.264/AAC).
- **Settings** (`/settings`): ComfyUI URL, VRAM tier, FP8/FP16, offload, quality, optional API keys.

## Run on your laptop
Prereqs: Node 20+, Python 3.11+, FFmpeg 6+, NVIDIA GPU + CUDA for generation.
```bash
# 1. backend
cd backend
python -m venv .venv && . .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
uvicorn main:app --port 8000
# 2. frontend (new terminal, project root)
npm install
npm run build && npm start          # or: npm run dev   → http://localhost:3000
# 3. ComfyUI for generation (see docs/GPU-WORKFLOW.md for flags per VRAM)
git clone https://github.com/comfyanonymous/ComfyUI && cd ComfyUI && pip install -r requirements.txt
python main.py --listen 127.0.0.1 --port 8188
```
Captions call `transcribe-srt` (faster-whisper wrapper). If it is not on your PATH, install `faster-whisper` and put
a `transcribe-srt` script on PATH (input → `<out>.srt`), or replace the call in `backend/pipeline.py`.

## Models (put in ComfyUI/models/…)
| file | folder | source |
|---|---|---|
| wan2.2_ti2v_5B_fp16.safetensors | diffusion_models | https://huggingface.co/Comfy-Org/Wan_2.2_ComfyUI_Repackaged |
| umt5_xxl_fp8_e4m3fn_scaled.safetensors | text_encoders | same repo |
| wan2.2_vae.safetensors | vae | same repo |
| sdxl_lightning_4step.safetensors | checkpoints | https://huggingface.co/ByteDance/SDXL-Lightning |
Workflows live in `backend/workflows/*.json` with `{{placeholders}}`; export your own from ComfyUI ("Save (API)") to swap models (LTX-Video, Wan 2.1 1.3B…).

## Env vars (backend/.env — never commit)
`COMFYUI_URL`, `EDITBEE_STORAGE`, `GOOGLE_DRIVE_FOLDER_NAME` (default EditBee), `GOOGLE_DRIVE_FOLDER_ID`,
`GOOGLE_APPLICATION_CREDENTIALS` (service account JSON) **or** `GOOGLE_OAUTH_CLIENT_SECRETS` + `GOOGLE_OAUTH_TOKEN`,
optional `GEMINI_API_KEY`, `HF_TOKEN`, `FAL_KEY`, `REPLICATE_API_TOKEN`, `WHISPER_MODEL`. Frontend: `EDITBEE_API_URL` (default http://127.0.0.1:8000).

## Google Drive setup
1. Google Cloud Console → new project → enable **Google Drive API**.
2. Either **OAuth** (uploads into *your* Drive): create OAuth client "Desktop app", download JSON, set `GOOGLE_OAUTH_CLIENT_SECRETS=path`,
   run `python drive.py` once to sign in (saves token to `GOOGLE_OAUTH_TOKEN`).
   Or **service account**: create one, download key JSON, set `GOOGLE_APPLICATION_CREDENTIALS=path`, then share your "EditBee"
   folder with the SA email and set `GOOGLE_DRIVE_FOLDER_ID` (service accounts have no storage of their own).
3. Restart the backend — the Edit page badge switches to "Saving to Google Drive / EditBee". Scope used: `drive.file`.
Without credentials uploads stay in `backend/storage/uploads` (mock mode).

## Prompt → edit plan (v1 heuristics)
"no music", "no captions", "keep pauses", "fast/punchy" (tighter cuts), "NN s" or "reel/short" (trim to target). Empty prompt = full auto edit.

## Music credit
Tracks are Kevin MacLeod (incompetech.com), CC BY 4.0 — paste the `attribution` line from `backend/music/manifest.json` in the post caption.

See `docs/RESEARCH.md` (licences, caption sources, free tiers) and `docs/GPU-WORKFLOW.md`.

## Free local video with FreeVideo (VDN-H3)

EditBee can send Generate Video jobs to [FreeVideo](https://github.com/FlashML-org/FreeVideo) — a free, Apache-2.0
local engine for MiniMax H3 (video + audio) that runs from **8 GB VRAM + 16 GB RAM** on an NVIDIA GPU.

- Windows: run `FreeVideo.exe` from the latest release → Install & launch.
- Linux: `git clone https://github.com/FlashML-org/FreeVideo.git && cd FreeVideo && ./setup.sh`, later just `freevideo`.
- In EditBee: Settings → Default video engine → FreeVideo → Save & test, then pick **FreeVideo · VDN-H3** in Generate Video.

Full steps, VRAM table and licence notes: [docs/GPU-WORKFLOW.md](docs/GPU-WORKFLOW.md#freevideo-engine-vdn-h3--minimax-h3--free-local-video--audio).
