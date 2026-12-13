# Contributing to Aqion VideoBee AI

Thanks for helping with Aqion VideoBee AI. This project is a local-first video studio:
a Next.js UI and a FastAPI backend that talk to ComfyUI or FreeVideo and to FFmpeg.

By participating you agree to the [Code of Conduct](CODE_OF_CONDUCT.md).

## Report a bug

Open a [bug report](https://github.com/Jaferdecodesai/AqionVideoBeeAI/issues/new?template=bug_report.md).

Include:

- What you expected and what happened
- The page (`/generate/…`, `/edit`, or `/settings`) and the backend log lines
- Your OS, Node version, Python version, and whether ComfyUI or FreeVideo was running
- VRAM tier and engine (ComfyUI or FreeVideo), if the bug is in generation

Leave out API keys, OAuth tokens, service-account JSON, and `.env` contents.
Security issues go to jaferm@aqionlabs.com. See [SECURITY.md](SECURITY.md).

## Suggest a feature

Open a [feature request](https://github.com/Jaferdecodesai/AqionVideoBeeAI/issues/new?template=feature_request.md).
Describe the job you want Aqion VideoBee AI to do and how you would check that it works.
The generate screen lists some model names that the backend does not submit yet
(see the roadmap in [README.md](README.md)). A request to wire one of those up
is welcome.

## Set up a development environment

Prerequisites: Node.js 20 or newer, Python 3.11 or newer, and FFmpeg 6 or newer
on `PATH`. Generation also needs an NVIDIA GPU with ComfyUI or FreeVideo.
Editing can run on CPU. Silence cutting needs `auto-editor` on `PATH`. Captions
need a `transcribe-srt` command on `PATH` (a faster-whisper wrapper that writes
`<out>.srt`).

```bash
git clone https://github.com/Jaferdecodesai/AqionVideoBeeAI.git
cd AqionVideoBeeAI

# frontend
cp .env.example .env.local
npm install

# backend
cd backend
python -m venv .venv
. .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
uvicorn main:app --port 8000
```

In a second terminal, from the repository root:

```bash
npm run dev
```

Open http://localhost:3000. The Next server proxies `/api/*` to
`AQIONVIDEOBEEAI_API_URL` (default `http://127.0.0.1:8000`).

Full GPU, model-file, and Google Drive steps are in [README.md](README.md) and
[docs/GPU-WORKFLOW.md](docs/GPU-WORKFLOW.md).

## Checks

The frontend scripts in `package.json` are:

| Command | What it does |
| --- | --- |
| `npm run dev` | Next.js dev server |
| `npm run lint` | ESLint (`eslint.config.mjs`) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run format` | Prettier on `**/*.{ts,tsx}` |
| `npm run build` | Production Next.js build |
| `npm start` | Serve the production build |

There is no `npm test` script and no Python test suite. Before a pull request,
run `npm run typecheck`. Run `npm run build` when you change routes,
`next.config.ts`, or shared UI.

`npm run lint` runs, and on the current tree it reports existing
`@typescript-eslint/no-explicit-any` findings in `components/aqionvideobeeai/` and
`lib/api.ts`, plus one `react-hooks/purity` finding on `Date.now()` in
`generate-studio.tsx`. A change should not add new lint findings. Typecheck
and the production build are the checks that pass today.

`scripts_shots.py` and `scripts_e2e.py` are Playwright helpers that screenshot a
server already running on http://localhost:3000. The end-to-end script also
expects `/tmp/test_landscape.mp4` and `/tmp/test_broll.mp4`. They are not part
of a CI run.

A backend syntax check, with no extra packages:

```bash
python -m compileall -q backend
```

## Branch and pull request flow

1. Branch from `master`.
2. Use a short descriptive branch name, for example `edit-caption-margin`.
3. Keep the change focused. Do not commit `.env` files, token JSON, `backend/storage`, `node_modules`, or `.next`.
4. Open a pull request into `master` and fill in `.github/PULL_REQUEST_TEMPLATE.md`.
5. Wait for review. Do not force-push `master`, and do not rewrite published history.

## Commit style

Match the history already on `master`: a short imperative subject line, sentence
case, no trailing period.

```
Add free local FreeVideo (VDN-H3) engine for Generate Video
```

Add a body when the subject is not enough to say why the change exists. Keep
secrets out of commit messages.
