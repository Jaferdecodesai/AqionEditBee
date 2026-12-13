# Aqion VideoBee AI

Open Source local-first video studio: generate clips on your own GPU, then auto-edit raw footage into a captioned, loudness-normalized cut.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

## Overview

Cloud video tools ask for an API key and an upload of the raw footage. Aqion VideoBee AI keeps generation on a machine you control and the edit on that machine's CPU.

AqionLabs (Dubai), founded by Mohammed Jafer, built Aqion VideoBee AI as two local pieces:

- **Generate** sends an API-format workflow to [ComfyUI](https://github.com/comfyanonymous/ComfyUI) (Wan 2.2 TI2V 5B for video, SDXL Lightning for stills) or to [FreeVideo](https://github.com/FlashML-org/FreeVideo) (VDN-H3 / MiniMax H3, video with audio).
- **Edit** runs FFmpeg on the clips you drop in: normalize, concat, optional silence cut, optional captions, ducked CC BY music, and loudness to −14 LUFS.

Google Drive upload is optional. With no Drive credentials, files stay in `backend/storage`.

## Screenshots

![Generate — text to video](screenshots/generate-text-to-video.png)

![Generate — image to video](screenshots/generate-image-to-video.png)

![Generate — image](screenshots/generate-image.png)

![Generate — FreeVideo engine](screenshots/generate-freevideo-engine.png)

![Generate — assets](screenshots/generate-assets.png)

![Generate — favorites](screenshots/generate-favorites.png)

![Edit video](screenshots/edit-video.png)

![Edit video result](screenshots/edit-video-result.png)

![Settings](screenshots/settings.png)

![Settings — FreeVideo](screenshots/settings-freevideo.png)

## Features

- **Generate Video** (`/generate/text-to-video`, `/generate/image-to-video`, `/generate/image`) with aspect ratios 16:9, 9:16, and 1:1.
- **ComfyUI workflows** in `backend/workflows/`: `wan22_t2v.json`, `wan22_i2v.json`, and `sdxl_image.json`. Placeholders such as `{{prompt}}` and `{{width}}` are filled from the VRAM tier and the request.
- **FreeVideo** as a second engine. Choosing the FreeVideo · VDN-H3 card sends a `FreeVideoGenerate` prompt. Image mode stays on ComfyUI, because FreeVideo is video and audio only.
- **Assets and Favorites** (`/generate/assets`, `/generate/favorites`) read generation history from this browser's `localStorage` (key `eb-history`, up to 200 items). Starring a card marks a favorite. The server does not store that gallery.
- **Edit Video** (`/edit`): drag-and-drop MP4, MOV, MKV, or WebM; optional direction prompt; 9:16 (1080×1920) or 16:9 (1920×1080); caption controls; five CC BY 4.0 music previews.
- **Edit pipeline** (`backend/pipeline.py`): scale and pad with a blurred fill, 30 fps, stereo 48 kHz, concat, silence cut when `auto-editor` is on `PATH`, captions when `transcribe-srt` is on `PATH`, sidechain-ducked music, `loudnorm` at −14 LUFS, H.264 + AAC with faststart. The result MP4 and SRT are downloadable from the edit page.
- **Prompt phrases** the editor understands: `no caption` / `without caption`, `no music` / `without music`, `keep pauses` / `no cut`, `fast` / `punchy` / `tight` / `snappy` (tighter cut margin), a duration such as `30 s`, and `reel` or `short` (trim target 30 s). The switches on the page override these.
- **Settings** (`/settings`): ComfyUI URL, FreeVideo URL, default engine, VRAM tier (6 / 8 / 12 / 16 GB), precision (FP8 or FP16), offload, and quality (draft, balanced, max). Save & test calls the backend health check.
- **Optional API key store** for `GEMINI_API_KEY`, `HF_TOKEN`, `FAL_KEY`, and `REPLICATE_API_TOKEN`. Values are written to `settings.json` under the storage directory (mode `600`) or read from the environment. The generate and edit routes do not call those services.
- **Uploads** go to a Google Drive folder named Aqion VideoBee AI when service-account or OAuth credentials are set (`drive.file` scope). Otherwise the badge stays on local storage.

## Tech stack

| Layer | What this repo uses |
| --- | --- |
| UI | Next.js 16, React 19, TypeScript, Tailwind CSS 4, shadcn/ui |
| API | FastAPI, Uvicorn, Python |
| Generation | ComfyUI (external) and FreeVideo's ComfyUI node (external) |
| Edit | FFmpeg, optional `auto-editor`, optional `transcribe-srt` / faster-whisper |
| Upload | Google Drive API, or files under `backend/storage` |
| Music | Kevin MacLeod excerpts, CC BY 4.0, listed in `backend/music/manifest.json` |

## Architecture

The browser talks only to the Next.js app. `next.config.ts` rewrites `/api/*` to the FastAPI process (`AQIONVIDEOBEEAI_API_URL`, default `http://127.0.0.1:8000`). Edit job status lives in memory in that process. Rendered files stay on disk (or in Drive, for uploads). Restarting Uvicorn clears the in-memory job list; files already written under the storage directory remain.

```mermaid
flowchart LR
  UI["Next.js UI :3000"]
  API["FastAPI :8000"]
  GPU["ComfyUI or FreeVideo :8188"]
  EDIT["FFmpeg pipeline"]
  STORE["Local storage or Google Drive"]

  UI -->|"/api rewrite"| API
  API -->|"workflow JSON"| GPU
  API --> EDIT
  API --> STORE
  EDIT --> CAP["transcribe-srt"]
  EDIT --> MUSIC["CC BY music"]
```

VRAM presets, launch flags, and the FreeVideo install are in [docs/GPU-WORKFLOW.md](docs/GPU-WORKFLOW.md). Licence notes for captions, music, and hosted free tiers are in [docs/RESEARCH.md](docs/RESEARCH.md).

## Prerequisites

- Node.js 20 or newer
- Python 3.11 or newer
- FFmpeg 6 or newer on `PATH` (required for Edit Video; `ffprobe` is used too)
- For Generate Video: an NVIDIA GPU, plus ComfyUI or FreeVideo listening on the URL in Settings (default `http://127.0.0.1:8188`)
- For silence cutting: [`auto-editor`](https://github.com/WyattBlue/auto-editor) on `PATH`. If it is missing or fails, the pipeline keeps the uncut concat.
- For captions: a `transcribe-srt` executable on `PATH` that accepts `transcribe-srt <wav> --out <dir> --max-chars <n> --model <name>` and writes `<out>.srt`. `faster-whisper` is listed in `backend/requirements.txt`. If transcription fails, the edit continues without captions.

## Local install and setup

```bash
git clone https://github.com/Jaferdecodesai/AqionVideoBeeAI.git
cd AqionVideoBeeAI

# 1. Frontend env (optional; this default is already in next.config.ts)
cp .env.example .env.local

npm install

# 2. Backend
cd backend
python -m venv .venv
. .venv/bin/activate            # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env            # then edit values; never commit this file
uvicorn main:app --port 8000
```

In another terminal, from the repository root:

```bash
npm run dev     # http://localhost:3000
# or
npm run build && npm start
```

### Environment variables

Frontend (project root `.env.local`, from [`.env.example`](.env.example)):

| Variable | Default | Role |
| --- | --- | --- |
| `AQIONVIDEOBEEAI_API_URL` | `http://127.0.0.1:8000` | FastAPI base URL the Next rewrite targets |

Backend (`backend/.env`, from [`backend/.env.example`](backend/.env.example)):

| Variable | Default | Role |
| --- | --- | --- |
| `COMFYUI_URL` | `http://127.0.0.1:8188` | ComfyUI base URL |
| `AQIONVIDEOBEEAI_ENGINE` | `comfyui` | `comfyui` or `freevideo` |
| `FREEVIDEO_URL` | `http://127.0.0.1:8188` | ComfyUI URL where the FreeVideo node is loaded |
| `AQIONVIDEOBEEAI_STORAGE` | `./storage` | Uploads, jobs, generations, `settings.json` |
| `WHISPER_MODEL` | `small` | Passed to `transcribe-srt` as `--model` |
| `GOOGLE_DRIVE_FOLDER_NAME` | `Aqion VideoBee AI` | Drive folder name when no folder id is set |
| `GOOGLE_DRIVE_FOLDER_ID` | empty | Use this folder instead of searching by name |
| `GOOGLE_APPLICATION_CREDENTIALS` | empty | Path to a service-account JSON key |
| `GOOGLE_OAUTH_CLIENT_SECRETS` | empty | Path to an OAuth desktop-client JSON |
| `GOOGLE_OAUTH_TOKEN` | empty | Path to the token `python drive.py` writes |
| `GEMINI_API_KEY` | empty | Optional. Stored for Settings. Unused by generate/edit |
| `HF_TOKEN` | empty | Optional. Same as above |
| `FAL_KEY` | empty | Optional. Same as above |
| `REPLICATE_API_TOKEN` | empty | Optional. Same as above |

### ComfyUI models

Put these where ComfyUI expects them (`ComfyUI/models/…`):

| File | Folder | Source |
| --- | --- | --- |
| `wan2.2_ti2v_5B_fp16.safetensors` | `diffusion_models` | https://huggingface.co/Comfy-Org/Wan_2.2_ComfyUI_Repackaged |
| `umt5_xxl_fp8_e4m3fn_scaled.safetensors` | `text_encoders` | same repo |
| `wan2.2_vae.safetensors` | `vae` | same repo |
| `sdxl_lightning_4step.safetensors` | `checkpoints` | https://huggingface.co/ByteDance/SDXL-Lightning |

```bash
git clone https://github.com/comfyanonymous/ComfyUI
cd ComfyUI
pip install -r requirements.txt
python main.py --listen 127.0.0.1 --port 8188
```

Launch flags per VRAM size are in [docs/GPU-WORKFLOW.md](docs/GPU-WORKFLOW.md). To swap a model, export a ComfyUI workflow with Save (API), keep the `{{placeholders}}`, and replace the JSON in `backend/workflows/` (see `backend/workflows/README.md`).

### FreeVideo

Settings → Default video engine → FreeVideo → Save & test, then pick **FreeVideo · VDN-H3** on Generate Video. The health check is green when ComfyUI answers and `FreeVideoGenerate` is in `/object_info`. Install steps: [docs/GPU-WORKFLOW.md](docs/GPU-WORKFLOW.md#freevideo-engine-vdn-h3--minimax-h3--free-local-video--audio).

### Google Drive

1. In Google Cloud Console, create a project and enable the Google Drive API.
2. **OAuth** (uploads into your Drive): create an OAuth client of type Desktop app, download the JSON, set `GOOGLE_OAUTH_CLIENT_SECRETS` to that path, and run `python drive.py` once from `backend/` while the venv is active. The token is written to `GOOGLE_OAUTH_TOKEN` (default `./storage/drive-token.json`).
3. **Service account**: download the key JSON, set `GOOGLE_APPLICATION_CREDENTIALS`, share your Aqion VideoBee AI folder with the service-account email, and set `GOOGLE_DRIVE_FOLDER_ID`. A service account has no Drive storage of its own.
4. Restart the backend. The Edit page badge switches to "Saving to Google Drive / Aqion VideoBee AI".

The scope used is `drive.file`.

## Usage

Open http://localhost:3000. The home page redirects to `/generate/text-to-video`.

**Generate.** Write a prompt, pick 16:9, 9:16, or 1:1, and press Generate (or Ctrl/Cmd+Enter). Image to Video needs a start frame. If ComfyUI or FreeVideo is down, the API returns `status: "offline"` and the UI keeps the prepared job in the gallery with "Waiting for local GPU".

```bash
curl -s http://127.0.0.1:8000/api/health

curl -s -X POST http://127.0.0.1:8000/api/generate \
  -H 'content-type: application/json' \
  -d '{"mode":"text-to-video","prompt":"Slow push-in on a glass penthouse at blue hour","aspect":"16:9","engine":"comfyui"}'
```

Poll `GET /api/generate/{prompt_id}?engine=comfyui` (or `engine=freevideo`). A finished job lists `/view` URLs on that ComfyUI server.

**Edit.** Drop clips on `/edit`, optionally type a direction, pick music and caption style, then Auto-edit. Progress is polled from `GET /api/edit-jobs/{id}`.

```bash
curl -s -X POST http://127.0.0.1:8000/api/edit-jobs \
  -H 'content-type: application/json' \
  -d '{"upload_ids":["UPLOAD_ID"],"prompt":"30 s reel, punchy pacing","aspect":"9:16","music_id":"werq","options":{"silence_cut":true,"captions":true,"music":true}}'
```

`UPLOAD_ID` is the `id` returned by `POST /api/uploads` (multipart field name `files`).

**npm scripts**

| Command | Role |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run format` | Prettier on `*.ts` / `*.tsx` |

**Backend**

```bash
cd backend && . .venv/bin/activate
uvicorn main:app --port 8000
python drive.py    # one-time OAuth login, when GOOGLE_OAUTH_CLIENT_SECRETS is set
```

HTTP routes on the backend: `GET /api/health`, `GET /api/engines`, `GET` and `POST /api/settings`, `GET /api/music`, `GET /api/music/{name}`, `POST /api/uploads`, `POST /api/edit-jobs`, `GET /api/edit-jobs/{id}`, `GET /api/edit-jobs/{id}/files/{name}`, `GET /api/caption-defaults`, `POST /api/generate`, `GET /api/generate/{prompt_id}`.

## Project structure

```
app/                         Next.js routes (generate, edit, settings)
components/aqionvideobeeai/          Generate, edit, settings, top bar
components/ui/               shadcn/ui primitives
lib/api.ts                   Browser fetch helper for /api
lib/modes.ts                 Generate mode ids
backend/main.py              FastAPI app
backend/pipeline.py          FFmpeg edit pipeline
backend/drive.py             Google Drive upload, or local mock
backend/workflows/           ComfyUI API workflow templates
backend/music/               CC BY 30s excerpts and manifest.json
backend/fonts/               Montserrat ExtraBold, used by the caption ASS file
docs/GPU-WORKFLOW.md         VRAM tiers, ComfyUI flags, FreeVideo install
docs/RESEARCH.md             Notes on captions, music licence, hosted free tiers
screenshots/                 UI captures linked above
scripts_shots.py             Playwright page screenshots (app must be running)
scripts_e2e.py               Playwright edit-flow screenshot (app plus sample videos)
```

## Roadmap

The repo does not list a dated roadmap. Two gaps are already visible in the code:

- The generate sidebar also lists Wan 2.1 T2V 1.3B, LTX-Video, and FLUX.1 schnell. Those cards set a label in the UI. The request body only sends `engine` (`freevideo` for the FreeVideo card, otherwise `comfyui`). ComfyUI jobs always submit the workflow file for the mode. Changing the ComfyUI model means replacing that JSON.
- Gemini, Hugging Face, fal.ai, and Replicate keys can be saved from Settings. No route calls those APIs.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Participation is covered by the [Code of Conduct](CODE_OF_CONDUCT.md). Report vulnerabilities privately as described in [SECURITY.md](SECURITY.md).

## License

Aqion VideoBee AI is released under the [MIT License](LICENSE). It is maintained by [AqionLabs](https://aqionlabs.ai).

Bundled third-party assets keep their own licenses. The music in `backend/music/` is Kevin MacLeod (incompetech.com), CC BY 4.0. When a cut uses a track, paste the `attribution` line from `backend/music/manifest.json` into the post caption. The caption font in `backend/fonts/` is a third-party file and stays under its own license.

## Credits

Built by Mohammed Jafer at AqionLabs (https://aqionlabs.ai).
