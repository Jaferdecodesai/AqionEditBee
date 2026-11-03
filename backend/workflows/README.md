ComfyUI API-format workflow templates. Placeholders like "{{prompt}}" are substituted by the backend
(numbers are cast). Node names target ComfyUI >= 0.3.4x (Wan 2.2 native nodes). If your ComfyUI differs,
export your own workflow with "Save (API)" in ComfyUI, put {{prompt}}/{{width}}/... in it, and drop it here
with the same filename (or set it per mode in backend/main.py MODE_WORKFLOWS).
Required model files (ComfyUI/models/...):
- diffusion_models/wan2.2_ti2v_5B_fp16.safetensors
- text_encoders/umt5_xxl_fp8_e4m3fn_scaled.safetensors
- vae/wan2.2_vae.safetensors
- checkpoints/sdxl_lightning_4step.safetensors (image mode; any SDXL checkpoint works)
