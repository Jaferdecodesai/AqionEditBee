"use client"
import { useEffect, useState } from "react"
import { toast } from "sonner"
import { Cpu, ExternalLink, KeyRound, Server, ShieldCheck } from "lucide-react"
import { cn } from "@/lib/utils"
import { api } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"

const FREE_TIERS = [
  { name: "Local GPU (ComfyUI + open weights)", key: null, cost: "Free forever", what: "Wan 2.2, LTX-Video, SDXL, FLUX schnell on your laptop. No key, no limits.", url: "https://docs.comfy.org/tutorials/video/wan/wan2_2" },
  { name: "FreeVideo (VDN-H3 / MiniMax H3)", key: null, cost: "Free forever", what: "Apache-2.0 local engine: video + audio from 8 GB VRAM / 16 GB RAM. Runs as a ComfyUI node on your laptop.", url: "https://github.com/FlashML-org/FreeVideo" },
  { name: "Google AI Studio — Gemini API", key: "GEMINI_API_KEY", cost: "Free tier, no card", what: "Free text/vision calls for prompt writing & footage analysis (per-project RPM/RPD limits). Veo video is paid.", url: "https://ai.google.dev/gemini-api/docs/rate-limits" },
  { name: "Hugging Face — ZeroGPU Spaces", key: "HF_TOKEN", cost: "Free daily GPU quota", what: "Free accounts get a ZeroGPU quota on Spaces. Inference Providers credits for free users ended 7 Oct 2026.", url: "https://aifree.dev/learn/free-hugging-face-inference" },
  { name: "fal.ai", key: "FAL_KEY", cost: "Prepaid · promo credits vary", what: "No fixed sign-up credit published; promo credits only work in Sandbox/Playground, not the API.", url: "https://fal.ai/docs/documentation/model-apis/faq" },
  { name: "Replicate", key: "REPLICATE_API_TOKEN", cost: "Pay as you go", what: "No free tier advertised — optional paid fallback with your own token.", url: "https://replicate.com/pricing" },
]

export function SettingsPanel() {
  const [d, setD] = useState<any>(null)
  const [keys, setKeys] = useState<Record<string, string>>({})
  const [health, setHealth] = useState<any>(null)
  const load = () => { api("/settings").then(setD).catch(() => setD(false)); api("/health").then(setHealth).catch(() => {}) }
  useEffect(load, [])
  const s = d?.settings
  async function save(p: any) {
    const r = await api<any>("/settings", { method: "POST", body: JSON.stringify(p) }).catch(() => null)
    if (r) { setD({ ...d, settings: r.settings }); toast.success("Saved") }
  }
  if (d === false) return <p className="pt-10 text-muted-foreground">Backend offline — start it with <code className="font-mono">uvicorn main:app --port 8000</code> in /backend.</p>
  if (!s) return null
  return (
    <div className="flex flex-col gap-6 pt-8">
      <header>
        <p className="text-xs font-medium uppercase tracking-[0.16em] text-primary">Settings</p>
        <h1 className="mt-2 text-4xl font-semibold">Your GPU, your keys.</h1>
        <p className="mt-2 max-w-xl text-sm text-muted-foreground">Presets follow the memory playbook in docs/GPU-WORKFLOW.md: lower precision, offload and smaller frames until the model fits your VRAM.</p>
      </header>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="eb-glass rounded-2xl p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold"><Server className="size-4 text-primary" />Local inference server</h2>
          <div className="mt-4 flex gap-2">
            <Input defaultValue={s.comfyui_url} id="comfy" className="font-mono" />
            <Button variant="secondary" onClick={() => save({ comfyui_url: (document.getElementById("comfy") as HTMLInputElement).value }).then(load)}>Save & test</Button>
          </div>
          <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
            <span className={cn("size-2 rounded-full", health?.comfyui?.online ? "bg-emerald-400" : "bg-muted-foreground/50")} />
            {health?.comfyui?.online ? `Connected · ${health.comfyui.stats?.devices?.[0]?.name ?? "GPU"}` : "Not reachable — run ComfyUI with  python main.py --listen 127.0.0.1 --port 8188"}
          </p>

          <h3 className="mt-6 flex items-center gap-2 text-sm font-semibold"><Server className="size-4 text-primary" />Default video engine</h3>
          <div className="mt-3 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Default video engine">
            {[["comfyui", "ComfyUI · Wan 2.2"], ["freevideo", "FreeVideo · VDN-H3"]].map(([id, label]) => (
              <button key={id} role="radio" aria-checked={(s.engine || "comfyui") === id} onClick={() => save({ engine: id }).then(load)}
                className={cn("rounded-xl border p-3 text-left text-sm", (s.engine || "comfyui") === id ? "border-primary/50 bg-primary/[0.08]" : "border-white/[0.06] hover:border-white/15")}>{label}</button>
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            <Input defaultValue={s.freevideo_url} id="fvurl" className="font-mono" aria-label="FreeVideo URL" />
            <Button variant="secondary" onClick={() => save({ freevideo_url: (document.getElementById("fvurl") as HTMLInputElement).value }).then(load)}>Save & test</Button>
          </div>
          <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
            <span className={cn("size-2 rounded-full", health?.freevideo?.installed ? "bg-emerald-400" : "bg-muted-foreground/50")} />
            {health?.freevideo?.installed ? "FreeVideo node ready" : health?.freevideo?.online ? "ComfyUI is up but the FreeVideo node is missing — clone FreeVideo into custom_nodes and restart" : "FreeVideo not reachable — run  freevideo  (Linux) or FreeVideo.exe (Windows)"}
          </p>

          <h3 className="mt-6 flex items-center gap-2 text-sm font-semibold"><Cpu className="size-4 text-primary" />VRAM tier</h3>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {Object.entries(d.vram_tiers).map(([id, t]: any) => (
              <button key={id} onClick={() => save({ vram_tier: id, offload: t.offload, precision: t.weight_dtype === "default" ? "fp16" : "fp8" })}
                className={cn("rounded-xl border p-3 text-left", s.vram_tier === id ? "border-primary/50 bg-primary/[0.07]" : "border-white/[0.07] hover:border-white/15")}>
                <p className="text-sm font-medium">{t.label}</p>
                <p className="mt-1 font-mono text-[11px] text-muted-foreground">{t.width}×{t.height} · {t.frames}f · {t.steps} steps</p>
              </button>
            ))}
          </div>
          {[["Precision", "precision", [["fp8", "FP8 weights"], ["fp16", "FP16 / BF16"]]], ["Offload", "offload", [["none", "Off"], ["model", "Model"], ["sequential", "Sequential"]]], ["Quality", "quality", [["draft", "Draft"], ["balanced", "Balanced"], ["max", "Max"]]]].map(([label, key, opts]: any) => (
            <div key={key} className="mt-4 grid grid-cols-[90px_1fr] items-center gap-3">
              <span className="text-xs text-muted-foreground">{label}</span>
              <div className="flex rounded-lg border border-white/10 p-0.5">
                {opts.map(([v, l]: any) => <button key={v} onClick={() => save({ [key]: v })} className={cn("flex-1 rounded-md py-1.5 text-xs", s[key] === v ? "bg-primary text-primary-foreground" : "text-muted-foreground")}>{l}</button>)}
              </div>
            </div>
          ))}
        </section>

        <section className="eb-glass rounded-2xl p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold"><KeyRound className="size-4 text-primary" />API keys (optional)</h2>
          <p className="mt-1 text-xs text-muted-foreground">Keys come only from backend/.env or this screen and are stored on your machine (chmod 600). Use your own accounts — never shared keys.</p>
          <div className="mt-4 flex flex-col gap-3">
            {FREE_TIERS.map(t => (
              <div key={t.name} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium">{t.name}</p>
                  <Badge variant={t.key ? "secondary" : "default"} className="ml-auto">{t.cost}</Badge>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{t.what} <a href={t.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-primary">Source<ExternalLink className="size-3" /></a></p>
                {t.key && (
                  <div className="mt-2 flex gap-2">
                    <Input type="password" placeholder={s.keys[t.key]?.set ? `Set via ${s.keys[t.key].source}` : t.key} value={keys[t.key] || ""} onChange={e => setKeys(k => ({ ...k, [t.key!]: e.target.value }))} className="font-mono text-xs" />
                    <Button size="sm" variant="secondary" onClick={() => { save({ keys: { [t.key!]: keys[t.key!] } }); setKeys(k => ({ ...k, [t.key!]: "" })) }}>Save</Button>
                  </div>
                )}
              </div>
            ))}
          </div>
          <p className="mt-4 flex items-center gap-2 text-xs text-muted-foreground"><ShieldCheck className="size-4 text-primary" />Google Drive: {health?.drive_mode === "drive" ? "connected" : "not connected — uploads stay local (see README › Drive setup)"}</p>
        </section>
      </div>
    </div>
  )
}
