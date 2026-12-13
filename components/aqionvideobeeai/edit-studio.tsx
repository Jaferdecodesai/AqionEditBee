"use client"
import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { CheckCircle2, CloudUpload, Download, FileVideo, Music2, Pause, Play, RectangleHorizontal, RectangleVertical, Scissors, Sparkles, Type, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { api } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import { Progress } from "@/components/ui/progress"

const EXAMPLES = [
  "30 s Instagram reel, punchy pacing, open on the strongest line",
  "Keep my best soundbites, cut pauses, calm luxury feel",
  "YouTube landscape cut, keep pauses, no music",
  "Fast TikTok edit with bold captions and upbeat music",
]
const FONTS = ["Montserrat XB", "Inter", "Bebas Neue", "Poppins"]
const POSITIONS = [{ id: "upper", label: "Upper third" }, { id: "middle", label: "Center" }, { id: "lower-safe", label: "Lower safe" }]
type Cap = { font: string; size: number; color: string; highlight: string; outline: number; uppercase: boolean; box: boolean; position: string; max_chars: number }
type Up = { key: string; file: File; status: "uploading" | "done" | "error"; id?: string; mode?: string }

export function EditStudio() {
  const [ups, setUps] = useState<Up[]>([])
  const [drag, setDrag] = useState(false)
  const [prompt, setPrompt] = useState("")
  const [aspect, setAspect] = useState<"9:16" | "16:9">("9:16")
  const [cap, setCap] = useState<Cap | null>(null)
  const [music, setMusic] = useState<any>(null)
  const [track, setTrack] = useState<string | null>("werq")
  const [opts, setOpts] = useState({ silence_cut: true, captions: true, music: true })
  const [job, setJob] = useState<any>(null)
  const [driveMode, setDriveMode] = useState<string>("mock")
  useEffect(() => {
    api<Cap>("/caption-defaults").then(setCap).catch(() => setCap({ font: "Montserrat XB", size: 64, color: "#FFFFFF", highlight: "#FFB703", outline: 4, uppercase: false, box: false, position: "lower-safe", max_chars: 18 }))
    api("/music").then(setMusic).catch(() => {})
    api<any>("/health").then(h => setDriveMode(h.drive_mode)).catch(() => {})
  }, [])

  async function addFiles(list: FileList | File[]) {
    const files = Array.from(list).filter(f => f.type.startsWith("video/") || /\.(mov|mp4|m4v|mkv|webm)$/i.test(f.name))
    if (!files.length) return toast("Only video files", { description: "MP4, MOV, MKV or WebM" })
    const items: Up[] = files.map(f => ({ key: crypto.randomUUID(), file: f, status: "uploading" }))
    setUps(u => [...u, ...items])
    for (const it of items) {
      const fd = new FormData(); fd.append("files", it.file)
      try {
        const r = await api<any>("/uploads", { method: "POST", body: fd })
        setUps(u => u.map(x => x.key === it.key ? { ...x, status: "done", id: r.files[0].id, mode: r.files[0].mode } : x))
      } catch { setUps(u => u.map(x => x.key === it.key ? { ...x, status: "error" } : x)) }
    }
  }

  async function run() {
    const ids = ups.filter(u => u.status === "done").map(u => u.id)
    if (!ids.length) return toast("Add footage first")
    const r = await api<{ id: string }>("/edit-jobs", { method: "POST", body: JSON.stringify({ upload_ids: ids, prompt, aspect, captions: cap, music_id: opts.music ? track : null, options: opts }) }).catch(e => { toast.error(String(e.message).slice(0, 120)); return null })
    if (!r) return
    setJob({ id: r.id, status: "running", percent: 2, stage: "queued" })
    while (true) {
      await new Promise(res => setTimeout(res, 2000))
      const j = await api<any>(`/edit-jobs/${r.id}`).catch(() => null)
      if (!j) continue
      setJob(j)
      if (j.status !== "running") { j.status === "done" ? toast.success("Your edit is ready") : toast.error("Edit failed"); break }
    }
  }

  return (
    <div className="flex flex-col gap-6 pt-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-primary">Edit Video</p>
          <h1 className="mt-2 text-4xl font-semibold">Drop raw footage. Get a finished cut.</h1>
          <p className="mt-2 max-w-xl text-sm text-muted-foreground">Aqion VideoBee AI cuts dead air, captions every word, ducks the music under your voice and masters to −14 LUFS. A prompt is optional.</p>
        </div>
        <Badge variant="outline" className="gap-1.5 border-white/10"><CloudUpload className="size-3.5" />{driveMode === "drive" ? "Saving to Google Drive / Aqion VideoBee AI" : "Drive not connected · saving locally"}</Badge>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="flex flex-col gap-6">
          <Section n="1" title="Raw footage" icon={FileVideo}>
            <label onDragOver={e => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)}
              onDrop={e => { e.preventDefault(); setDrag(false); addFiles(e.dataTransfer.files) }}
              className={cn("eb-honeycomb flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-12 text-center transition", drag ? "border-primary bg-primary/[0.06]" : "border-white/10 hover:border-primary/40")}>
              <div className="grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary"><CloudUpload className="size-6" /></div>
              <p className="mt-4 font-medium">Drag clips here, or click to browse</p>
              <p className="mt-1 text-xs text-muted-foreground">Talking head + B-roll · MP4, MOV, MKV · multiple files</p>
              <input type="file" multiple accept="video/*,.mov,.mkv" className="hidden" onChange={e => e.target.files && addFiles(e.target.files)} />
            </label>
            {ups.length > 0 && (
              <ul className="mt-3 flex flex-col gap-2">
                {ups.map(u => (
                  <li key={u.key} className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-sm">
                    <FileVideo className="size-4 text-muted-foreground" />
                    <span className="truncate">{u.file.name}</span>
                    <span className="ml-auto text-xs text-muted-foreground">{(u.file.size / 1e6).toFixed(1)} MB</span>
                    {u.status === "uploading" ? <Badge variant="secondary">Uploading…</Badge> : u.status === "error" ? <Badge variant="destructive">Failed</Badge> : <Badge><CheckCircle2 data-icon="inline-start" />{u.mode === "drive" ? "In Drive" : "Ready"}</Badge>}
                    <button aria-label="Remove" onClick={() => setUps(x => x.filter(y => y.key !== u.key))}><X className="size-4 text-muted-foreground" /></button>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section n="2" title="Direction (optional)" icon={Sparkles}>
            <textarea value={prompt} onChange={e => setPrompt(e.target.value)} rows={3}
              placeholder="Leave empty for the auto edit, or tell Aqion VideoBee AI what you want…"
              className="w-full resize-none rounded-xl border border-white/[0.07] bg-white/[0.02] p-3 text-sm outline-none focus:border-primary/40" />
            <div className="mt-2 flex flex-wrap gap-2">
              {EXAMPLES.map(e => <button key={e} onClick={() => setPrompt(e)} className="rounded-full border border-white/[0.07] px-3 py-1 text-xs text-muted-foreground hover:border-primary/30 hover:text-foreground">{e}</button>)}
            </div>
          </Section>

          <Section n="3" title="Aspect ratio" icon={RectangleVertical}>
            <div className="grid grid-cols-2 gap-3" role="radiogroup">
              {([["9:16", "Portrait", "Reels · TikTok · Shorts · 1080×1920", RectangleVertical], ["16:9", "Landscape", "YouTube · web · 1920×1080", RectangleHorizontal]] as const).map(([id, label, sub, Icon]) => (
                <button key={id} role="radio" aria-checked={aspect === id} onClick={() => setAspect(id)}
                  className={cn("flex items-center gap-3 rounded-2xl border p-4 text-left transition", aspect === id ? "border-primary/50 bg-primary/[0.07]" : "border-white/[0.07] hover:border-white/15")}>
                  <Icon className={cn("size-7", aspect === id ? "text-primary" : "text-muted-foreground")} />
                  <span><span className="block font-medium">{label} <span className="text-muted-foreground">{id}</span></span><span className="text-xs text-muted-foreground">{sub}</span></span>
                </button>
              ))}
            </div>
          </Section>

          <Section n="4" title="Background music" icon={Music2}>
            <MusicPicker music={music} track={track} setTrack={setTrack} />
          </Section>
        </div>

        <div className="flex flex-col gap-6">
          <Section title="Captions" icon={Type} aside={<Switch checked={opts.captions} onCheckedChange={(v: boolean) => setOpts(o => ({ ...o, captions: v }))} />}>
            {cap && <CaptionControls cap={cap} setCap={setCap} aspect={aspect} />}
          </Section>
          <div className="eb-glass rounded-2xl p-4">
            <div className="flex flex-col gap-3 text-sm">
              {([["silence_cut", "Cut silences & dead air"], ["music", "Music, ducked under voice"]] as const).map(([k, l]) => (
                <label key={k} className="flex items-center justify-between">{l}<Switch checked={opts[k]} onCheckedChange={(v: boolean) => setOpts(o => ({ ...o, [k]: v }))} /></label>
              ))}
              <p className="text-xs text-muted-foreground">Always on: −14 LUFS loudness · H.264 + AAC · faststart</p>
            </div>
            <Button size="lg" className="mt-4 w-full rounded-xl" onClick={run} disabled={job?.status === "running"}>
              <Scissors data-icon="inline-start" />{job?.status === "running" ? "Editing…" : prompt ? "Edit with my direction" : "Auto-edit"}
            </Button>
            {job && (
              <div className="mt-4">
                <div className="mb-1.5 flex justify-between text-xs text-muted-foreground"><span className="capitalize">{job.stage}</span><span>{job.percent}%</span></div>
                <Progress value={job.percent} />
                {job.status === "error" && <p className="mt-2 text-xs text-destructive">{job.error}</p>}
                {job.status === "done" && job.result && (
                  <div className="mt-4 flex flex-col gap-3">
                    <video src={`/api/edit-jobs/${job.id}/files/${job.result.file}`} controls className={cn("w-full rounded-xl bg-black", aspect === "9:16" ? "mx-auto max-h-[480px] w-auto" : "")} />
                    <p className="text-xs text-muted-foreground">{job.result.duration}s · {job.result.width}×{job.result.height} · {job.result.integrated_lufs} LUFS</p>
                    <div className="flex gap-2">
                      <Button variant="secondary" size="sm" nativeButton={false} render={<a href={`/api/edit-jobs/${job.id}/files/${job.result.file}`} download />}><Download data-icon="inline-start" />MP4</Button>
                      {job.result.srt && <Button variant="secondary" size="sm" nativeButton={false} render={<a href={`/api/edit-jobs/${job.id}/files/${job.result.srt}`} download />}><Download data-icon="inline-start" />SRT</Button>}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function Section({ n, title, icon: Icon, children, aside }: { n?: string; title: string; icon: any; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section className="eb-glass rounded-2xl p-5">
      <div className="mb-4 flex items-center gap-2.5">
        {n ? <span className="grid size-6 place-items-center rounded-full bg-primary/15 font-mono text-xs text-primary">{n}</span> : <Icon className="size-4 text-primary" />}
        <h2 className="text-sm font-semibold">{title}</h2>
        <span className="ml-auto">{aside}</span>
      </div>
      {children}
    </section>
  )
}

function CaptionControls({ cap, setCap, aspect }: { cap: Cap; setCap: (c: Cap) => void; aspect: string }) {
  const set = (p: Partial<Cap>) => setCap({ ...cap, ...p })
  const portrait = aspect === "9:16"
  const top = cap.position === "upper" ? "16%" : cap.position === "middle" ? "50%" : portrait ? "64%" : "86%"
  return (
    <div className="flex flex-col gap-4">
      <div className={cn("relative mx-auto overflow-hidden rounded-2xl border border-white/10 bg-[radial-gradient(120%_70%_at_50%_30%,oklch(0.55_0.08_70),oklch(0.25_0.03_60)_55%,oklch(0.12_0.01_60))]", portrait ? "aspect-[9/16] w-52" : "aspect-video w-full")}>
        {portrait && <>
          <div className="absolute inset-x-0 top-0 h-[14%] bg-red-500/10" title="Top 14% kept clear" />
          <div className="absolute inset-x-0 bottom-0 h-[35%] border-t border-dashed border-red-400/30 bg-red-500/10" title="Bottom 35% kept clear" />
          <div className="absolute right-0 top-[40%] flex flex-col gap-2 p-1.5 opacity-50">{[0, 1, 2, 3].map(i => <span key={i} className="size-3 rounded-full bg-white/70" />)}</div>
        </>}
        <p className="absolute inset-x-[8%] -translate-y-1/2 text-center font-extrabold leading-tight" style={{
          top, fontFamily: cap.font === "Montserrat XB" ? "Montserrat, var(--font-sans)" : cap.font,
          fontSize: (portrait ? 208 : 520) * (cap.size / 1080) * (portrait ? 1 : 0.56), color: cap.color,
          textTransform: cap.uppercase ? "uppercase" : "none",
          WebkitTextStroke: cap.box ? undefined : `${Math.max(cap.outline / 3, 0.5)}px #000`, paintOrder: "stroke fill",
          background: cap.box ? "rgba(0,0,0,.55)" : undefined, borderRadius: 4, padding: cap.box ? "2px 4px" : undefined,
        }}>
          Own the <span style={{ color: cap.highlight }}>view</span>
        </p>
      </div>
      <p className="text-center text-[11px] text-muted-foreground">Red bands = Instagram UI zones (Meta: top 14%, bottom 35%)</p>
      <Row label="Font">
        <select value={cap.font} onChange={e => set({ font: e.target.value })} className="w-full rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1.5 text-sm">
          {FONTS.map(f => <option key={f} value={f} className="bg-neutral-900">{f === "Montserrat XB" ? "Montserrat ExtraBold" : f}</option>)}
        </select>
      </Row>
      <Row label={`Size · ${cap.size}px @1080w`}>
        <input type="range" min={44} max={110} value={cap.size} onChange={e => set({ size: +e.target.value })} className="w-full accent-[oklch(0.82_0.165_75)]" />
      </Row>
      <Row label="Colours">
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <label className="flex items-center gap-1.5"><input type="color" value={cap.color} onChange={e => set({ color: e.target.value })} className="size-7 rounded" />Text</label>
          <label className="flex items-center gap-1.5"><input type="color" value={cap.highlight} onChange={e => set({ highlight: e.target.value })} className="size-7 rounded" />Keyword</label>
        </div>
      </Row>
      <Row label="Placement">
        <div className="flex rounded-lg border border-white/10 p-0.5">
          {POSITIONS.map(p => <button key={p.id} onClick={() => set({ position: p.id })} className={cn("flex-1 rounded-md py-1 text-xs", cap.position === p.id ? "bg-white/10" : "text-muted-foreground")}>{p.label}</button>)}
        </div>
      </Row>
      <Row label="Style">
        <div className="flex flex-wrap gap-3 text-xs">
          <label className="flex items-center gap-1.5"><Switch checked={cap.box} onCheckedChange={(v: boolean) => set({ box: v })} />Box</label>
          <label className="flex items-center gap-1.5"><Switch checked={cap.uppercase} onCheckedChange={(v: boolean) => set({ uppercase: v })} />CAPS</label>
          <label className="flex items-center gap-1.5">Words/line
            <select value={cap.max_chars} onChange={e => set({ max_chars: +e.target.value })} className="rounded border border-white/10 bg-transparent px-1">
              <option value={12} className="bg-neutral-900">1–2</option><option value={18} className="bg-neutral-900">2–4</option><option value={28} className="bg-neutral-900">4–6</option>
            </select></label>
        </div>
      </Row>
    </div>
  )
}
const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="grid grid-cols-[96px_1fr] items-center gap-3"><span className="text-xs text-muted-foreground">{label}</span>{children}</div>
)

function MusicPicker({ music, track, setTrack }: { music: any; track: string | null; setTrack: (t: string) => void }) {
  const [playing, setPlaying] = useState<string | null>(null)
  const audio = useRef<HTMLAudioElement | null>(null)
  function toggle(t: any) {
    if (playing === t.id) { audio.current?.pause(); setPlaying(null); return }
    audio.current?.pause(); audio.current = new Audio(`/api/music/${t.file}`); audio.current.play(); setPlaying(t.id)
    audio.current.onended = () => setPlaying(null)
  }
  if (!music) return <p className="text-sm text-muted-foreground">Music library loads from the backend.</p>
  return (
    <div className="flex flex-col gap-2">
      {music.tracks.map((t: any) => (
        <div key={t.id} onClick={() => setTrack(t.id)} role="radio" aria-checked={track === t.id}
          className={cn("flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 transition", track === t.id ? "border-primary/50 bg-primary/[0.07]" : "border-white/[0.06] hover:border-white/15")}>
          <button aria-label={`Preview ${t.title}`} onClick={e => { e.stopPropagation(); toggle(t) }} className="grid size-8 place-items-center rounded-full bg-white/[0.06]">
            {playing === t.id ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
          </button>
          <div className="min-w-0"><p className="text-sm font-medium">{t.title}</p><p className="truncate text-xs text-muted-foreground">{t.mood} · 0:30</p></div>
          <Badge variant="secondary" className="ml-auto">CC BY 4.0</Badge>
        </div>
      ))}
      <p className="mt-1 text-[11px] text-muted-foreground">Kevin MacLeod · incompetech.com · free for commercial use with credit — Aqion VideoBee AI adds the credit line to your caption notes.</p>
    </div>
  )
}
