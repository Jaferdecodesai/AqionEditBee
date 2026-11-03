# GPU workflow — what we took from higgsfield-ai/higgsfield

`higgsfield-ai/higgsfield` (Apache-2.0) is a **multi-node training** orchestrator: it allocates nodes,
queues experiments, deploys via GitHub Actions + Docker, and wraps PyTorch FSDP / DeepSpeed ZeRO-3
(`higgsfield/llama/llama.py`: `zero_stage`, `precision="bf16" | "fp16" | "bf16_mixed"`, `cpu_offload`,
activation checkpointing). Most of it (multi-node, ZeRO sharding, CI deploy) does **not** apply to inference
on one laptop GPU. What does transfer, and how EditBee uses it:

| higgsfield idea | Laptop-inference translation in EditBee |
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
