# GPU workflow — what we took from higgsfield-ai/higgsfield

`higgsfield-ai/higgsfield` (Apache-2.0) is a **multi-node training** orchestrator: it allocates nodes,
queues experiments, deploys via GitHub Actions + Docker, and wraps PyTorch FSDP / DeepSpeed ZeRO-3
(`higgsfield/llama/llama.py`: `zero_stage`, `precision="bf16" | "fp16" | "bf16_mixed"`, `cpu_offload`,
activation checkpointing). Most of it (multi-node, ZeRO sharding, CI deploy) does **not** apply to inference
on one laptop GPU. What does transfer, and how Aqion VideoBee AI uses it:

| higgsfield idea | Laptop-inference translation in Aqion VideoBee AI |
|---|---|
| `precision` switch (bf16 / fp16 / mixed policies) | Settings → Precision: FP8 weights (`weight_dtype=fp8_e4m3fn`) for ≤12 GB, FP16/BF16 for 16 GB+ |
| `cpu_offload=True` in FSDP | Settings → Offload: none / model (ComfyUI `--normalvram` / text encoder on CPU) / sequential (`--lowvram`) |
| ZeRO "shard so it fits" mindset | VRAM tiers pick resolution × frames × steps so the latent fits, instead of sharding |
| Experiment queue / exclusive node access | One job at a time to ComfyUI's queue (`/prompt`); the GPU is never shared with the edit pipeline |
| Reproducible, versioned environments (Docker) | Pinned workflow JSONs in `backend/workflows/` + model file list; seeds returned with every job |
| Checkpointing | Every generation keeps its params (seed, steps, size) in history so it can be re-run exactly |

## Recommended laptop launch
```bash
# ComfyUI (≥ 0.3.4x for Wan 2.2 native nodes)
python main.py --listen 127.0.0.1 --port 8188 --fp8_e4m3fn-text-enc --use-pytorch-cross-attention   # 8-12 GB
python main.py --listen 127.0.0.1 --port 8188 --lowvram --fp8_e4m3fn-text-enc                         # 6 GB
python main.py --listen 127.0.0.1 --port 8188 --highvram                                              # 16 GB+
```
Close other GPU apps; keep the edit pipeline (FFmpeg, faster-whisper) on CPU or run it after generation.

## VRAM tiers (backend/main.py `VRAM_TIERS`)
| Tier | weights | text encoder | offload | size | frames | steps |
|---|---|---|---|---|---|---|
| 6 GB | fp8 | CPU | sequential | 640×352 | 49 | 20 |
| 8 GB | fp8 | CPU | model | 832×480 | 81 | 20 |
| 12 GB | fp8 | GPU | none | 1280×704 | 81 | 25 |
| 16 GB+ | fp16 | GPU | none | 1280×704 | 121 | 30 |
Quality: Draft = ½ steps, Max = +10 steps. These are starting points; tune after a first run.

## FreeVideo engine (VDN-H3 / MiniMax H3) — free, local, video + audio

[FreeVideo](https://github.com/FlashML-org/FreeVideo) (Apache-2.0 code) is a local inference engine for the 8-step
VDN-H3 distillation of MiniMax H3. It generates **video with native audio** (24 fps, ~1.6–60 s) and adapts weight
format (int8 on GeForce/RTX 30-series, FP8 on workstation cards), weight streaming and attention kernels to your GPU.
Model weights are under the MiniMax H3 Community License (territorial + acceptable-use limits) — read it before
commercial client work. Everything is free; no API key is used.

**Requirements:** NVIDIA GPU with **8 GB VRAM minimum** (12–16 GB recommended for 1344×768 / 8–10 s),
**16 GB system RAM minimum** (32 GB recommended), NVIDIA driver 580+ on Linux, plenty of free disk for the model packs.

| Aqion VideoBee AI VRAM tier | FreeVideo size (16:9) | Default length |
| --- | --- | --- |
| 6 GB (unsupported, best effort) | 832×480 | 5 s |
| 8 GB | 960×544 | 5 s |
| 12 GB | 1344×768 | 8 s |
| 16 GB+ | 1344×768 | 10 s |

Two-pass acceleration (half-size pass + learned latent upscale) is on unless Quality = Max.

### Windows (NVIDIA)
1. Download and run `FreeVideo.exe` from https://github.com/FlashML-org/FreeVideo/releases/latest
2. Pick a folder (or your existing ComfyUI), click **Install & launch**. Models download automatically.
3. ComfyUI opens on http://127.0.0.1:8188 with FreeVideo loaded.

### Linux (NVIDIA)
```bash
git clone https://github.com/FlashML-org/FreeVideo.git && cd FreeVideo
./setup.sh          # installs runtime, ComfyUI and models, then opens FreeVideo
freevideo status    # later: freevideo / freevideo restart / freevideo stop
```

### Existing ComfyUI
```bash
cd ComfyUI/custom_nodes && git clone https://github.com/FlashML-org/FreeVideo.git
# restart ComfyUI, then finish model setup in FreeVideo → Settings
```

### Connect Aqion VideoBee AI
Settings → **Default video engine → FreeVideo**, URL `http://127.0.0.1:8188` (or whatever port FreeVideo printed),
**Save & test**. The dot turns green when ComfyUI answers *and* the `FreeVideoGenerate` node is registered
(`GET /object_info/FreeVideoGenerate`). In Generate Video pick **FreeVideo · VDN-H3**. Image-to-video passes your start
frame as FreeVideo's first frame. Env overrides: `AQIONVIDEOBEEAI_ENGINE=freevideo`, `FREEVIDEO_URL=http://127.0.0.1:8188`.

Aqion VideoBee AI submits its own API-format prompt to FreeVideo's public ComfyUI nodes; no FreeVideo code is vendored.
