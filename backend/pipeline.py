"""Auto-edit pipeline: normalize -> concat -> silence cut -> captions -> music duck -> -14 LUFS."""
import json, re, subprocess, shutil
from pathlib import Path

HERE = Path(__file__).parent
FONTS = HERE / "fonts"
MUSIC = HERE / "music"

CAPTION_DEFAULTS = {
    "font": "Montserrat XB", "size": 64, "color": "#FFFFFF", "highlight": "#FFB703",
    "outline": 4, "shadow": 1, "box": False, "uppercase": False, "max_chars": 18,
    "position": "lower-safe",   # lower-safe | middle | upper
}

def run(cmd, log):
    log.append("$ " + " ".join(map(str, cmd))[:400])
    p = subprocess.run(list(map(str, cmd)), capture_output=True, text=True)
    if p.returncode != 0:
        log.append(p.stderr[-1500:]); raise RuntimeError(f"{cmd[0]} failed")
    return p.stdout

def dur(f):
    return float(subprocess.check_output(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",str(f)]).strip() or 0)

def has_audio(f):
    return bool(subprocess.run(["ffprobe","-v","error","-select_streams","a","-show_entries","stream=index","-of","csv=p=0",str(f)],capture_output=True,text=True).stdout.strip())

def parse_prompt(prompt: str):
    p = (prompt or "").lower()
    opts = {"silence_cut": True, "captions": True, "music": True, "target": None, "margin": "0.2s"}
    if "no caption" in p or "without caption" in p: opts["captions"] = False
    if "no music" in p or "without music" in p: opts["music"] = False
    if "keep pauses" in p or "no cut" in p: opts["silence_cut"] = False
    if any(k in p for k in ["fast", "punchy", "tight", "snappy"]): opts["margin"] = "0.08s"
    m = re.search(r"(\d{1,3})\s*(s|sec|second)", p)
    if m: opts["target"] = int(m.group(1))
    elif "reel" in p or "short" in p: opts["target"] = 30
    return opts

def hex_ass(h):
    h = h.lstrip("#"); return f"&H00{h[4:6]}{h[2:4]}{h[0:2]}".upper()

def srt_to_ass(srt: Path, ass: Path, W, H, cap):
    s = {**CAPTION_DEFAULTS, **(cap or {})}
    scale = W / 1080
    size = int(s["size"] * scale)
    pos = s["position"]
    if pos == "middle": align, mv = 5, 0
    elif pos == "upper": align, mv = 8, int(H * 0.16)
    else: align, mv = 2, int(H * (0.36 if H > W else 0.10))   # Meta Reels: bottom 35% clear
    border = 3 if s.get("box") else 1
    hdr = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {W}
PlayResY: {H}
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,{s['font']},{size},{hex_ass(s['color'])},{hex_ass(s['highlight'])},&H00000000,&H80000000,-1,0,0,0,100,100,0,0,{border},{s['outline']},{s['shadow']},{align},{int(W*0.08)},{int(W*0.12)},{mv},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    def t(x):
        h, m, rest = x.strip().split(":"); sec, ms = rest.split(",")
        return f"{int(h)}:{m}:{sec}.{ms[:2]}"
    lines = []
    for blk in re.split(r"\n\s*\n", srt.read_text(encoding="utf-8").strip()):
        parts = blk.strip().splitlines()
        if len(parts) < 3: continue
        a, b = parts[1].split(" --> ")
        txt = " ".join(parts[2:]).strip()
        if s["uppercase"]: txt = txt.upper()
        words = txt.split()
        if words:  # highlight the longest word in accent colour (keyword pop)
            k = max(range(len(words)), key=lambda i: len(words[i]))
            words[k] = "{\\c" + hex_ass(s["highlight"]) + "&}" + words[k] + "{\\c" + hex_ass(s["color"]) + "&}"
        lines.append(f"Dialogue: 0,{t(a)},{t(b)},Cap,,0,0,0,,{{\\fad(60,40)}}" + " ".join(words))
    ass.write_text(hdr + "\n".join(lines) + "\n", encoding="utf-8")

def run_edit(job, inputs, out_dir: Path, log):
    out_dir.mkdir(parents=True, exist_ok=True)
    aspect = job.get("aspect", "9:16")
    W, H = (1080, 1920) if aspect == "9:16" else (1920, 1080)
    opts = parse_prompt(job.get("prompt", ""))
    opts.update({k: v for k, v in (job.get("options") or {}).items() if v is not None})
    job["plan"] = opts
    step = job["progress"]
    # 1. normalize each clip to target frame (blurred fill for mismatched aspect), 30 fps, stereo 48k
    norm = []
    for i, f in enumerate(inputs):
        o = out_dir / f"n{i}.mp4"
        vf = (f"[0:v]split[a][b];[a]scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},boxblur=30:2,eq=brightness=-0.08[bg];"
              f"[b]scale={W}:{H}:force_original_aspect_ratio=decrease[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2,fps=30,format=yuv420p[v]")
        cmd = ["ffmpeg","-y","-loglevel","error","-i",f]
        if not has_audio(f): cmd += ["-f","lavfi","-i","anullsrc=r=48000:cl=stereo"]
        cmd += ["-filter_complex",vf,"-map","[v]","-map","0:a:0" if has_audio(f) else "1:a","-shortest",
                "-c:v","libx264","-preset","veryfast","-crf","18","-c:a","aac","-ar","48000","-ac","2",o]
        run(cmd, log); norm.append(o)
    step("normalized", 15)
    # 2. concat
    lst = out_dir / "list.txt"; lst.write_text("".join(f"file '{p.name}'\n" for p in norm))
    cat = out_dir / "concat.mp4"
    run(["ffmpeg","-y","-loglevel","error","-f","concat","-safe","0","-i",lst,"-c","copy",cat], log)
    step("concatenated", 25)
    # 3. silence cut
    cut = cat
    if opts["silence_cut"] and shutil.which("auto-editor"):
        cut = out_dir / "cut.mp4"
        try:
            run(["auto-editor",cat,"--edit","audio:threshold=0.04","--margin",opts["margin"],"--no-open","-o",cut], log)
        except RuntimeError:
            log.append("auto-editor failed, keeping uncut"); cut = cat
    step("silence removed", 40)
    if opts.get("target") and dur(cut) > opts["target"]:
        t = out_dir / "trim.mp4"
        run(["ffmpeg","-y","-loglevel","error","-i",cut,"-t",opts["target"],"-c:v","libx264","-preset","veryfast","-crf","18","-c:a","aac",t], log); cut = t
    # 4. captions
    vfilter = "null"; srt = out_dir / "captions.srt"
    if opts["captions"]:
        wav = out_dir / "voice.wav"
        run(["ffmpeg","-y","-loglevel","error","-i",cut,"-vn","-ac","1","-ar","16000",wav], log)
        try:
            run(["transcribe-srt",wav,"--out",out_dir / "captions","--max-chars",(job.get("captions") or {}).get("max_chars",18),
                 "--model",job.get("whisper_model","small")], log)
        except RuntimeError:
            log.append("transcription failed; continuing without captions")
        if srt.exists() and srt.stat().st_size > 0:
            ass = out_dir / "captions.ass"; srt_to_ass(srt, ass, W, H, job.get("captions"))
            vfilter = f"subtitles=filename={ass.name}:fontsdir={FONTS}"
    step("captions ready", 65)
    # 5. music + duck + loudness
    D = dur(cut); final = out_dir / "aqionvideobeeai_final.mp4"
    music = None
    if opts["music"] and job.get("music_id"):
        man = json.loads((MUSIC / "manifest.json").read_text())
        tr = next((t for t in man["tracks"] if t["id"] == job["music_id"]), None)
        if tr: music = MUSIC / tr["file"]
    cmd = ["ffmpeg","-y","-loglevel","error","-i",cut.name]
    if music:
        cmd += ["-stream_loop","-1","-i",music]
        af = (f"[0:a]highpass=f=80,acompressor=threshold=-20dB:ratio=3:attack=5:release=80,asplit=2[voice][sc];"
              f"[1:a]volume=0.35,atrim=0:{D:.2f},afade=t=out:st={max(D-1.5,0):.2f}:d=1.5[mus];"
              f"[mus][sc]sidechaincompress=threshold=0.03:ratio=8:attack=20:release=300[duck];"
              f"[voice][duck]amix=inputs=2:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11[a]")
    else:
        af = "[0:a]highpass=f=80,acompressor=threshold=-20dB:ratio=3,loudnorm=I=-14:TP=-1.5:LRA=11[a]"
    cmd += ["-filter_complex", f"[0:v]{vfilter}[v];{af}", "-map","[v]","-map","[a]","-t",f"{D:.2f}",
            "-c:v","libx264","-profile:v","high","-pix_fmt","yuv420p","-preset","medium","-crf","19",
            "-c:a","aac","-b:a","192k","-ar","48000","-movflags","+faststart",final.name]
    log.append("$ " + " ".join(map(str, cmd))[:600])
    p = subprocess.run(list(map(str, cmd)), capture_output=True, text=True, cwd=out_dir)
    if p.returncode: log.append(p.stderr[-1500:]); raise RuntimeError("final render failed")
    step("rendered", 95)
    # loudness check
    m = subprocess.run(["ffmpeg","-i",final,"-af","ebur128","-f","null","-"],capture_output=True,text=True).stderr
    lufs = re.findall(r"I:\s+(-?[\d.]+) LUFS", m)
    job["result"] = {"file": final.name, "duration": round(dur(final), 2), "width": W, "height": H,
                     "integrated_lufs": float(lufs[-1]) if lufs else None,
                     "srt": srt.name if srt.exists() else None, "music": job.get("music_id") if music else None}
    for f in norm + [cat]: f.unlink(missing_ok=True)
