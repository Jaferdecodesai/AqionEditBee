"use client"
import Link from "next/link"
import { useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"
import { ArrowUp, Cpu, Film, Heart, ImageIcon, ImagePlus, Layers, Sparkles, Wand2, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { api } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"

export const MODES = [
  { id: "text-to-video", label: "Text to Video", icon: Film },
  { id: "image-to-video", label: "Image to Video", icon: Wand2 },
  { id: "image", label: "Image", icon: ImageIcon },
  { id: "assets", label: "Assets", icon: Layers },
  { id: "favorites", label: "Favorites", icon: Heart },
] as const
type Mode = (typeof MODES)[number]["id"]

const MODELS: Record<string, { id: string; name: string; note: string; vram: string; licence: string }[]> = {
  "text-to-video": [
    { id: "freevideo-h3", name: "FreeVideo · VDN-H3", note: "video + native audio · up to 60 s · FreeVideo engine", vram: "8 GB + 16 GB RAM", licence: "Apache-2.0 code · H3 Community weights" },
    { id: "wan22-5b", name: "Wan 2.2 TI2V 5B", note: "720p · 24 fps · best quality/VRAM", vram: "8 GB+", licence: "Apache-2.0" },
    { id: "wan21-1.3b", name: "Wan 2.1 T2V 1.3B", note: "480p · fits small laptops", vram: "6 GB", licence: "Apache-2.0" },
    { id: "ltxv", name: "LTX-Video 2B distilled", note: "fastest drafts", vram: "8 GB", licence: "LTXV Open Weights" },
  ],
  "image-to-video": [
    { id: "freevideo-h3", name: "FreeVideo · VDN-H3", note: "first frame → video + audio · up to 60 s · FreeVideo engine", vram: "8 GB + 16 GB RAM", licence: "Apache-2.0 code · H3 Community weights" },
    { id: "wan22-5b", name: "Wan 2.2 TI2V 5B", note: "animate a still", vram: "8 GB+", licence: "Apache-2.0" },
    { id: "ltxv", name: "LTX-Video i2v", note: "fast motion tests", vram: "8 GB", licence: "LTXV Open Weights" },
  ],
  image: [
    { id: "sdxl-lightning", name: "SDXL Lightning 4-step", note: "1024 px in seconds", vram: "6 GB", licence: "OpenRAIL++" },
    { id: "flux-schnell", name: "FLUX.1 schnell", note: "sharp text & detail", vram: "12 GB (fp8)", licence: "Apache-2.0" },
  ],
}

const IDEAS: Record<string, string[]> = {
  "text-to-video": [
    "Slow push-in on a glass penthouse at blue hour, city lights blooming, reflections on the floor",
    "Golden honey dripping off a wooden dipper in macro, warm rim light, black backdrop",
    "Low drone glide over desert dunes at sunrise, long shadows, fine sand blowing",
  ],
  "image-to-video": [
    "Gentle parallax, curtains sway, sunlight sweeps across the room",
    "Subject turns to camera and smiles, shallow depth of field",
    "Clouds drift fast behind the tower, timelapse feel",
  ],
  image: [
    "Editorial product shot of a matte black headphone on travertine, soft window light",
    "Luxury villa pool at dusk, architectural photography, 24mm",
    "Minimal bee emblem embossed on gold foil, studio light",
  ],
}

type Item = { id: string; engine?: string; mode: string; prompt: string; status: string; files?: string[]; fav?: boolean; created: number; aspect: string; model: string }
const load = (): Item[] => { try { return JSON.parse(localStorage.getItem("eb-history") || "[]") } catch { return [] } }
const save = (x: Item[]) => localStorage.setItem("eb-history", JSON.stringify(x.slice(0, 200)))

export function GenerateStudio({ mode }: { mode: Mode }) {
  const [items, setItems] = useState<Item[]>([])
  const [prompt, setPrompt] = useState("")
  const [aspect, setAspect] = useState(mode === "image" ? "1:1" : "16:9")
  const [model, setModel] = useState("")
  const [image, setImage] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const ta = useRef<HTMLTextAreaElement>(null)
  const isGallery = mode === "assets" || mode === "favorites"
  const models = MODELS[mode] || []
  const engine = model === "freevideo-h3" ? "freevideo" : "comfyui"
  useEffect(() => { setItems(load()); setModel(models[0]?.id || "") }, [mode]) // eslint-disable-line

  const shown = useMemo(() => items.filter(i => mode === "assets" ? true : mode === "favorites" ? i.fav : i.mode === mode), [items, mode])
  const update = (fn: (x: Item[]) => Item[]) => setItems(prev => { const n = fn(prev); save(n); return n })

  async function submit() {
    if (!prompt.trim()) { ta.current?.focus(); return }
    setBusy(true)
    let imgName: string | undefined
    try {
      if (mode === "image-to-video" && image) {
        const fd = new FormData(); fd.append("files", image)
        const r = await api<{ files: { id: string; name: string }[] }>("/uploads", { method: "POST", body: fd })
        imgName = `${r.files[0].id}__${r.files[0].name}`
      }
      const r = await api<any>("/generate", { method: "POST", body: JSON.stringify({ mode, prompt, aspect, image: imgName, engine }) })
      const it: Item = { id: r.prompt_id || crypto.randomUUID(), engine, mode, prompt, aspect, model, status: r.status, created: Date.now() }
      update(x => [it, ...x])
      if (r.status === "offline") toast("Local GPU is offline", { description: engine === "freevideo" ? "Start FreeVideo on your laptop (run  freevideo  or FreeVideo.exe). The job was prepared but not sent." : "Start ComfyUI on your laptop (see Settings → Local GPU). The job was prepared but not sent." })
      else { toast.success(engine === "freevideo" ? "Queued on FreeVideo" : "Queued on your GPU"); poll(it.id, engine) }
    } catch (e: any) {
      toast.error("Backend not reachable", { description: String(e.message).slice(0, 140) })
    } finally { setBusy(false) }
  }
  async function poll(id: string, eng = "comfyui") {
    for (let i = 0; i < 600; i++) {
      await new Promise(r => setTimeout(r, 3000))
      const r = await api<any>(`/generate/${id}?engine=${eng}`).catch(() => null)
      if (r?.status === "done") { update(x => x.map(it => it.id === id ? { ...it, status: "done", files: r.files } : it)); return }
    }
  }

  return (
    <div className="flex flex-col gap-6 pt-6">
      <SubNav mode={mode} />
      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <section className="flex min-h-[560px] flex-col gap-4">
          {shown.length === 0 ? (
            <EmptyState mode={mode} isGallery={isGallery} onPick={p => { setPrompt(p); ta.current?.focus() }} />
          ) : (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              {shown.map(it => (
                <article key={it.id} className="eb-glass group relative overflow-hidden rounded-2xl">
                  <div className={cn("relative grid place-items-center bg-gradient-to-br from-white/[0.04] to-transparent", it.aspect === "9:16" ? "aspect-[9/16]" : it.aspect === "1:1" ? "aspect-square" : "aspect-video")}>
                    {it.files?.[0] ? (it.files[0].match(/\.(mp4|webm)/) ? <video src={it.files[0]} className="size-full object-cover" muted loop autoPlay playsInline /> : <img src={it.files[0]} alt={it.prompt} className="size-full object-cover" />)
                      : <span className="text-xs text-muted-foreground">{it.status === "offline" ? "Waiting for local GPU" : "Rendering…"}</span>}
                    <button aria-label="Favorite" onClick={() => update(x => x.map(i => i.id === it.id ? { ...i, fav: !i.fav } : i))}
                      className="absolute right-2 top-2 grid size-8 place-items-center rounded-full bg-black/50 opacity-0 transition group-hover:opacity-100 data-[on=true]:opacity-100" data-on={!!it.fav}>
                      <Heart className={cn("size-4", it.fav && "fill-primary text-primary")} />
                    </button>
                  </div>
                  <p className="line-clamp-2 p-3 text-xs text-muted-foreground">{it.prompt}</p>
                </article>
              ))}
            </div>
          )}
        </section>
        <aside className="flex flex-col gap-4">
          <GpuCard engine={engine} />
          {!isGallery && (
            <div className="eb-glass rounded-2xl p-4">
              <p className="mb-3 text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">Local engine · free</p>
              <div className="flex flex-col gap-2">
                {models.map(m => (
                  <button key={m.id} onClick={() => setModel(m.id)}
                    className={cn("rounded-xl border p-3 text-left transition", model === m.id ? "border-primary/50 bg-primary/[0.08]" : "border-white/[0.06] hover:border-white/15")}>
                    <div className="flex items-center justify-between gap-2"><span className="text-sm font-medium">{m.name}</span><Badge variant="secondary">{m.vram}</Badge></div>
                    <p className="mt-1 text-xs text-muted-foreground">{m.note} · {m.licence}</p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>

      {!isGallery && (
        <div className="sticky bottom-4 z-30 mx-auto w-full max-w-3xl">
          <div className="eb-glass rounded-3xl p-3 ring-1 ring-primary/10">
            {mode === "image-to-video" && (
              <label className="mb-2 flex cursor-pointer items-center gap-3 rounded-2xl border border-dashed border-white/10 px-3 py-2 text-sm text-muted-foreground hover:border-primary/40">
                <ImagePlus className="size-4 text-primary" />
                {image ? <span className="truncate text-foreground">{image.name}</span> : "Add a start frame (PNG / JPG)"}
                {image && <X className="ml-auto size-4" onClick={e => { e.preventDefault(); setImage(null) }} />}
                <input type="file" accept="image/*" className="hidden" onChange={e => setImage(e.target.files?.[0] || null)} />
              </label>
            )}
            <textarea ref={ta} value={prompt} onChange={e => setPrompt(e.target.value)} rows={2}
              onKeyDown={e => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit() }}
              placeholder={mode === "image" ? "Describe the image — subject, light, lens, mood…" : "Describe the shot — subject, camera move, light, pacing…"}
              className="w-full resize-none bg-transparent px-2 py-1 text-[15px] outline-none placeholder:text-muted-foreground/70" />
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <div className="flex rounded-full border border-white/[0.07] bg-white/[0.03] p-0.5" role="radiogroup" aria-label="Aspect ratio">
                {["16:9", "9:16", "1:1"].map(a => (
                  <button key={a} role="radio" aria-checked={aspect === a} onClick={() => setAspect(a)}
                    className={cn("rounded-full px-3 py-1 text-xs font-medium", aspect === a ? "bg-white/10 text-foreground" : "text-muted-foreground")}>{a}</button>
                ))}
              </div>
              <span className="flex items-center gap-1.5 rounded-full border border-white/[0.07] px-3 py-1 text-xs text-muted-foreground"><Cpu className="size-3.5" />{models.find(m => m.id === model)?.name}</span>
              <Button onClick={submit} disabled={busy} className="ml-auto rounded-full px-5">
                <Sparkles data-icon="inline-start" />{busy ? "Sending…" : "Generate"}<ArrowUp data-icon="inline-end" />
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function SubNav({ mode }: { mode: Mode }) {
  return (
    <nav aria-label="Generate modes" className="flex items-center gap-1 overflow-x-auto border-b border-white/[0.06]">
      {MODES.map(({ id, label, icon: Icon }) => (
        <Link key={id} href={`/generate/${id}`}
          className={cn("relative flex items-center gap-2 whitespace-nowrap px-4 pb-3 pt-1 text-sm transition-colors",
            mode === id ? "text-foreground after:absolute after:inset-x-3 after:-bottom-px after:h-0.5 after:rounded-full after:bg-primary" : "text-muted-foreground hover:text-foreground")}>
          <Icon className={cn("size-4", mode === id && "text-primary")} />{label}
        </Link>
      ))}
    </nav>
  )
}

function EmptyState({ mode, isGallery, onPick }: { mode: Mode; isGallery: boolean; onPick: (p: string) => void }) {
  return (
    <div className="eb-glass eb-honeycomb relative flex flex-1 flex-col items-center justify-center overflow-hidden rounded-3xl px-6 py-16 text-center">
      <div className="pointer-events-none absolute -top-40 size-[520px] rounded-full bg-primary/10 blur-3xl" />
      <Badge variant="outline" className="mb-5 border-primary/30 text-primary">Runs on your GPU · no cloud key needed</Badge>
      <h1 className="max-w-xl text-4xl font-semibold sm:text-5xl">
        {isGallery ? (mode === "assets" ? "Everything you make lands here" : "Nothing starred yet") : mode === "image" ? "Frame the still first" : "Direct the shot. Your laptop renders it."}
      </h1>
      <p className="mt-4 max-w-md text-sm text-muted-foreground">
        {isGallery ? "Generations stay in this browser. Star the keepers to find them fast." : "Write one clear subject, one camera move and the light. Pick a model that fits your VRAM, then press Generate."}
      </p>
      {!isGallery && (
        <div className="mt-8 grid w-full max-w-2xl gap-2">
          {(IDEAS[mode] || []).map(p => (
            <button key={p} onClick={() => onPick(p)} className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3 text-left text-sm text-muted-foreground transition hover:border-primary/30 hover:text-foreground">{p}</button>
          ))}
        </div>
      )}
    </div>
  )
}

function GpuCard({ engine = "comfyui" }: { engine?: string }) {
  const [s, setS] = useState<any>(null)
  const [h, setH] = useState<any>(null)
  useEffect(() => { api("/settings").then(setS).catch(() => {}); api("/health").then(setH).catch(() => {}) }, [])
  const tier = s?.vram_tiers?.[s?.settings?.vram_tier]
  const fv = engine === "freevideo"
  const node = fv ? h?.freevideo : h?.comfyui
  const online = fv ? h?.freevideo?.installed : h?.comfyui?.online
  const dev = node?.stats?.devices?.[0]
  return (
    <div className="eb-glass rounded-2xl p-4">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">{fv ? "FreeVideo engine" : "Local GPU"}</p>
        <Badge variant={online ? "default" : "secondary"}>{online ? "Online" : fv && node?.online ? "Node missing" : "Offline"}</Badge>
      </div>
      <p className="mt-3 text-sm font-medium">{dev?.name || (fv ? "FreeVideo not detected" : "ComfyUI not detected")}</p>
      <p className="mt-0.5 font-mono text-xs text-muted-foreground">{node?.url || "http://127.0.0.1:8188"}</p>
      {fv && !online && <p className="mt-2 text-xs text-muted-foreground">Run <code className="text-foreground">freevideo</code> (Linux) or FreeVideo.exe (Windows). Needs NVIDIA 8 GB VRAM + 16 GB RAM.</p>}
      {tier && (
        <dl className="mt-4 grid grid-cols-2 gap-2 text-xs">
          {[["VRAM tier", s.settings.vram_tier.toUpperCase()], ["Precision", s.settings.precision], ["Resolution", `${tier.width}×${tier.height}`], ["Frames", tier.frames]].map(([k, v]) => (
            <div key={k as string} className="rounded-lg bg-white/[0.03] p-2"><dt className="text-muted-foreground">{k}</dt><dd className="mt-0.5 font-medium">{v}</dd></div>
          ))}
        </dl>
      )}
      <Link href="/settings" className="mt-4 inline-block text-xs text-primary hover:underline">Tune GPU settings →</Link>
    </div>
  )
}
