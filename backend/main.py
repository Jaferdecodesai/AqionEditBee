"""Aqion VideoBee AI local backend (FastAPI). Run: uvicorn main:app --port 8000"""
import json, os, random, threading, time, uuid, mimetypes, traceback
from pathlib import Path
import requests
from fastapi import FastAPI, UploadFile, File, HTTPException, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel

HERE = Path(__file__).parent
def _load_env():
    f = HERE / ".env"
    if f.exists():
        for line in f.read_text().splitlines():
            if "=" in line and not line.strip().startswith("#"):
                k, v = line.split("=", 1); os.environ.setdefault(k.strip(), v.strip())
_load_env()
import drive, pipeline

STORE = (HERE / os.getenv("AQIONVIDEOBEEAI_STORAGE", "./storage")).resolve()
UP, JOBS, GEN = STORE / "uploads", STORE / "jobs", STORE / "generations"
for d in (UP, JOBS, GEN): d.mkdir(parents=True, exist_ok=True)
SETTINGS = STORE / "settings.json"

app = FastAPI(title="Aqion VideoBee AI backend")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"], allow_methods=["*"], allow_headers=["*"])

# ---------- GPU presets (see docs/GPU-WORKFLOW.md) ----------
VRAM_TIERS = {
    "6gb":  {"label": "6 GB (RTX 3060 Laptop / 4050)", "weight_dtype": "fp8_e4m3fn", "clip_device": "cpu", "offload": "sequential", "width": 640, "height": 352, "frames": 49, "steps": 20},
    "8gb":  {"label": "8 GB (RTX 4060 / 4070 Laptop)",  "weight_dtype": "fp8_e4m3fn", "clip_device": "cpu", "offload": "model",      "width": 832, "height": 480, "frames": 81, "steps": 20},
    "12gb": {"label": "12 GB (RTX 4080 Laptop)",        "weight_dtype": "fp8_e4m3fn", "clip_device": "default", "offload": "none",   "width": 1280, "height": 704, "frames": 81, "steps": 25},
    "16gb": {"label": "16 GB+ (RTX 4090/5090 Laptop)",  "weight_dtype": "default",    "clip_device": "default", "offload": "none",   "width": 1280, "height": 704, "frames": 121, "steps": 30},
}
DEFAULT_SETTINGS = {"comfyui_url": os.getenv("COMFYUI_URL", "http://127.0.0.1:8188"), "vram_tier": "8gb",
                    "precision": "fp8", "offload": "model", "quality": "balanced", "keys": {},
                    "engine": os.getenv("AQIONVIDEOBEEAI_ENGINE", "comfyui"),
                    "freevideo_url": os.getenv("FREEVIDEO_URL", "http://127.0.0.1:8188")}
ENGINES = {
    "comfyui": {"label": "ComfyUI · Wan 2.2 / SDXL", "cost": "Free (open weights, your GPU)", "min_vram": "6 GB"},
    "freevideo": {"label": "FreeVideo · VDN-H3 (MiniMax H3)", "cost": "Free (Apache-2.0 engine, your GPU)", "min_vram": "8 GB VRAM + 16 GB RAM",
                  "repo": "https://github.com/FlashML-org/FreeVideo"},
}
# FreeVideo has a 24 fps, ~1.6-60 s video+audio model; sizes per VRAM tier keep peak memory sane.
FREEVIDEO_TIERS = {"6gb": (832, 480, 5), "8gb": (960, 544, 5), "12gb": (1344, 768, 8), "16gb": (1344, 768, 10)}
MODE_WORKFLOWS = {"text-to-video": "wan22_t2v.json", "image-to-video": "wan22_i2v.json", "image": "sdxl_image.json"}

def get_settings():
    s = dict(DEFAULT_SETTINGS)
    if SETTINGS.exists(): s.update(json.loads(SETTINGS.read_text()))
    return s

def masked(s):
    s = dict(s); keys = dict(s.get("keys", {}))
    for name in ["GEMINI_API_KEY", "HF_TOKEN", "FAL_KEY", "REPLICATE_API_TOKEN"]:
        v = keys.get(name) or os.getenv(name)
        keys[name] = {"set": bool(v), "source": "settings" if keys.get(name) else ("env" if os.getenv(name) else None)}
    s["keys"] = keys; return s

@app.get("/api/health")
def health():
    s = get_settings()
    try:
        r = requests.get(s["comfyui_url"].rstrip("/") + "/system_stats", timeout=2); comfy = r.json()
    except Exception:
        comfy = None
    return {"ok": True, "drive_mode": drive.mode(), "engine": s.get("engine", "comfyui"),
            "comfyui": {"url": s["comfyui_url"], "online": comfy is not None, "stats": comfy},
            "freevideo": freevideo_health(s)}

def freevideo_health(s):
    """FreeVideo runs as a ComfyUI custom node; it is ready when its node is registered."""
    url = s.get("freevideo_url", DEFAULT_SETTINGS["freevideo_url"]).rstrip("/")
    out = {"url": url, "online": False, "installed": False, "stats": None}
    try:
        out["stats"] = requests.get(url + "/system_stats", timeout=2).json(); out["online"] = True
        info = requests.get(url + "/object_info/FreeVideoGenerate", timeout=3).json()
        out["installed"] = "FreeVideoGenerate" in info
    except Exception:
        pass
    return out

@app.get("/api/engines")
def engines():
    s = get_settings(); h = freevideo_health(s)
    return {"active": s.get("engine", "comfyui"), "engines": ENGINES, "freevideo": h}

@app.get("/api/settings")
def read_settings(): return {"settings": masked(get_settings()), "vram_tiers": VRAM_TIERS}

class SettingsIn(BaseModel):
    comfyui_url: str | None = None; freevideo_url: str | None = None; engine: str | None = None; vram_tier: str | None = None; precision: str | None = None
    offload: str | None = None; quality: str | None = None; keys: dict | None = None

@app.post("/api/settings")
def write_settings(body: SettingsIn):
    s = get_settings(); d = body.model_dump(exclude_none=True)
    if "keys" in d:
        s.setdefault("keys", {}).update({k: v for k, v in d.pop("keys").items() if v})
    s.update(d); SETTINGS.write_text(json.dumps(s, indent=2)); os.chmod(SETTINGS, 0o600)
    return {"settings": masked(s)}

# ---------- music ----------
@app.get("/api/music")
def music(): return json.loads((pipeline.MUSIC / "manifest.json").read_text())

@app.get("/api/music/{name}")
def music_file(name: str):
    f = (pipeline.MUSIC / name).resolve()
    if f.parent != pipeline.MUSIC.resolve() or not f.exists(): raise HTTPException(404)
    return FileResponse(f, media_type="audio/mpeg")

# ---------- uploads -> Aqion VideoBee AI Drive ----------
@app.post("/api/uploads")
async def uploads(files: list[UploadFile] = File(...)):
    out = []
    for f in files:
        uid = uuid.uuid4().hex[:12]; safe = Path(f.filename or "clip.mp4").name
        dst = UP / f"{uid}__{safe}"
        with dst.open("wb") as w:
            while chunk := await f.read(1 << 20): w.write(chunk)
        mime = f.content_type or mimetypes.guess_type(safe)[0] or "application/octet-stream"
        try: info = drive.upload(dst, safe, mime)
        except Exception as e: info = {"mode": "error", "error": str(e)[:300]}
        out.append({"id": uid, "name": safe, "size": dst.stat().st_size, **info})
    return {"files": out}

# ---------- edit jobs ----------
jobs: dict = {}
class EditIn(BaseModel):
    upload_ids: list[str]; prompt: str = ""; aspect: str = "9:16"; music_id: str | None = None
    captions: dict | None = None; options: dict | None = None; whisper_model: str | None = None

def _work(jid, inputs):
    job = jobs[jid]; log = job["log"]
    def step(name, pct): job.update(stage=name, percent=pct)
    job["progress"] = step
    try:
        pipeline.run_edit(job, inputs, JOBS / jid, log); job.update(status="done", stage="done", percent=100)
    except Exception as e:
        job.update(status="error", error=str(e)); log.append(traceback.format_exc()[-1500:])
    job.pop("progress", None)

@app.post("/api/edit-jobs")
def create_job(body: EditIn):
    inputs = []
    for uid in body.upload_ids:
        m = list(UP.glob(f"{uid}__*"))
        if not m: raise HTTPException(404, f"upload {uid} not found")
        inputs.append(m[0])
    if not inputs: raise HTTPException(400, "no inputs")
    jid = uuid.uuid4().hex[:10]
    jobs[jid] = {"id": jid, "status": "running", "stage": "queued", "percent": 2, "log": [], "created": time.time(),
                 **body.model_dump(), "whisper_model": body.whisper_model or os.getenv("WHISPER_MODEL", "small")}
    threading.Thread(target=_work, args=(jid, inputs), daemon=True).start()
    return {"id": jid}

@app.get("/api/edit-jobs/{jid}")
def job_status(jid: str):
    j = jobs.get(jid) or HTTPException(404)
    if isinstance(j, HTTPException): raise j
    return {k: v for k, v in j.items() if k != "progress"}

@app.get("/api/edit-jobs/{jid}/files/{name}")
def job_file(jid: str, name: str):
    f = (JOBS / jid / Path(name).name)
    if not f.exists(): raise HTTPException(404)
    return FileResponse(f)

@app.get("/api/caption-defaults")
def cap_defaults(): return pipeline.CAPTION_DEFAULTS

# ---------- generation via local ComfyUI ----------
class GenIn(BaseModel):
    mode: str = "text-to-video"; prompt: str; negative: str = "blurry, distorted, low quality, watermark, text"
    aspect: str = "16:9"; seed: int | None = None; image: str | None = None; overrides: dict | None = None
    engine: str | None = None; seconds: float | None = None

def build_freevideo(body: GenIn, s):
    """Our own API-format prompt for FreeVideo's public ComfyUI nodes (no FreeVideo code copied)."""
    w, h, sec = FREEVIDEO_TIERS.get(s["vram_tier"], FREEVIDEO_TIERS["8gb"])
    if body.aspect == "9:16": w, h = h, w
    elif body.aspect == "1:1": w = h
    vals = {"text": body.prompt, "width": w, "height": h, "seconds": float(body.seconds or sec),
            "seed": body.seed or random.randint(1, 2**31), "two_pass": s.get("quality") != "max"}
    vals.update(body.overrides or {})
    wf = {"1": {"class_type": "FreeVideoGenerate", "inputs": dict(vals)}}
    if body.mode == "image-to-video" and body.image:
        wf["2"] = {"class_type": "LoadImage", "inputs": {"image": body.image}}
        wf["1"]["inputs"]["first"] = ["2", 0]
    return wf, vals

def build_workflow(body: GenIn, s):
    tier = dict(VRAM_TIERS.get(s["vram_tier"], VRAM_TIERS["8gb"]))
    if s.get("precision") == "fp16": tier["weight_dtype"] = "default"
    q = s.get("quality", "balanced")
    tier["steps"] = {"draft": max(8, tier["steps"] // 2), "balanced": tier["steps"], "max": tier["steps"] + 10}[q]
    w, h = tier["width"], tier["height"]
    if body.aspect == "9:16": w, h = h, w
    elif body.aspect == "1:1": w = h
    if body.mode == "image": w, h, tier["steps"] = (1024, 1024, 4) if body.aspect == "1:1" else ((1344, 768, 4) if body.aspect == "16:9" else (768, 1344, 4))
    vals = {"prompt": body.prompt, "negative": body.negative, "width": w, "height": h, "frames": tier["frames"],
            "steps": tier["steps"], "cfg": 5 if body.mode != "image" else 1.5, "seed": body.seed or random.randint(1, 2**31),
            "weight_dtype": tier["weight_dtype"], "clip_device": tier["clip_device"], "image": body.image or ""}
    vals.update(body.overrides or {})
    wf = json.loads((HERE / "workflows" / MODE_WORKFLOWS.get(body.mode, "wan22_t2v.json")).read_text())
    def sub(o):
        if isinstance(o, dict): return {k: sub(v) for k, v in o.items()}
        if isinstance(o, list): return [sub(v) for v in o]
        if isinstance(o, str) and o.startswith("{{") and o.endswith("}}"): return vals[o[2:-2]]
        return o
    return sub(wf), vals

@app.post("/api/generate")
def generate(body: GenIn):
    s = get_settings()
    engine = body.engine or s.get("engine", "comfyui")
    if engine not in ENGINES: raise HTTPException(400, f"unknown engine {engine}")
    if engine == "freevideo" and body.mode == "image": engine = "comfyui"  # FreeVideo is video+audio only
    if engine == "freevideo":
        wf, vals = build_freevideo(body, s); url = s.get("freevideo_url", DEFAULT_SETTINGS["freevideo_url"]).rstrip("/")
    else:
        wf, vals = build_workflow(body, s); url = s["comfyui_url"].rstrip("/")
    try:
        r = requests.post(url + "/prompt", json={"prompt": wf, "client_id": "aqionvideobeeai"}, timeout=10)
        r.raise_for_status(); pid = r.json()["prompt_id"]
        return {"status": "queued", "prompt_id": pid, "params": vals, "backend": engine}
    except Exception as e:
        return {"status": "offline", "error": f"{ENGINES[engine]['label']} not reachable at {url}: {str(e)[:160]}",
                "params": vals, "workflow_preview": wf, "backend": engine}

@app.get("/api/generate/{pid}")
def gen_status(pid: str, engine: str | None = None):
    s = get_settings(); engine = engine or s.get("engine", "comfyui")
    url = (s.get("freevideo_url") if engine == "freevideo" else s["comfyui_url"]).rstrip("/")
    h = requests.get(f"{url}/history/{pid}", timeout=5).json().get(pid)
    if not h: return {"status": "running"}
    files = []
    for node in h.get("outputs", {}).values():
        for key in ("images", "videos", "gifs"):
            for f in node.get(key, []):
                files.append(f"{url}/view?filename={f['filename']}&subfolder={f.get('subfolder','')}&type={f.get('type','output')}")
    return {"status": "done", "files": files}
