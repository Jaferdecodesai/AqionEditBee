# Research notes (checked 3 Nov 2026)

## Base repo licence
wide-trace/open-higgsfield has **no LICENSE file** and GitHub reports `license: null`, so all rights are reserved
by default. Aqion VideoBee AI was **built fresh** (Next.js + shadcn/ui) and only used the repo/site as a layout reference
(gallery + bottom composer + Image/Video/Assets/Favorites tabs). No code, logo, copy or images were copied.

## Caption defaults
- Safe zone: Meta Reels guidance — keep top 14%, bottom 35%, 6% sides clear. https://www.facebook.com/business/ads-guide/update/video/instagram-reels , summarised at https://sablate.com/blog/subtitle-safe-zone-reels-tiktok-shorts
- Size 60–75 px on 1080×1920, 44 px floor, bold sans with dark stroke, centered, ≤ 2 lines. https://vsubtitle.com/instagram-reels-caption-best-practices/
- Talking-head captions in the lower safe box (~y 1000–1440). https://motioncheatcode.com/guides/reels-safe-zones/
→ Defaults: Montserrat ExtraBold 64 px @1080w, white #FFFFFF, keyword highlight amber #FFB703, 4 px black outline + soft shadow,
centered, lower-safe (bottom margin 36% portrait / 10% landscape), 2–4 words per cue (18 chars), fade 60 ms.

## Music (downloaded, 30 s excerpts) — CC BY 4.0, commercial use OK with credit
Kevin MacLeod, incompetech.com — https://incompetech.com/music/royalty-free/licenses/ · https://creativecommons.org/licenses/by/4.0/
Inspired · Werq · Funkorama · Deliberate Thought · Local Forecast – Elevator (see backend/music/manifest.json for credit lines).
Not used: YouTube Audio Library (off-YouTube use not allowed); Pixabay (download needs a browser session; can be added manually).

## Free tiers (no shared/leaked keys — user signs up)
- Local GPU + open weights: free, no key.
- Google AI Studio Gemini API: free tier, no billing account; per-project RPM/RPD limits shown in AI Studio. https://ai.google.dev/gemini-api/docs/rate-limits
- Hugging Face: free accounts **no longer get Inference Providers credits** (ended 7 Oct 2026); ZeroGPU Spaces quota still free. https://huggingface.co/docs/inference-providers/pricing , https://aifree.dev/learn/free-hugging-face-inference
- fal.ai: prepaid; promo credits vary and work only in Sandbox/Playground, not the API. https://fal.ai/docs/documentation/model-apis/faq , https://fal.ai/docs/documentation/model-apis/sandbox
