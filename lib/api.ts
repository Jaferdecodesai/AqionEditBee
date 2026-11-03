export async function api<T = unknown>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(`/api${path}`, { ...init, headers: init?.body instanceof FormData ? init?.headers : { "content-type": "application/json", ...(init?.headers || {}) } })
  if (!r.ok) throw new Error(`${r.status} ${await r.text()}`)
  return r.json() as Promise<T>
}
export type Health = { ok: boolean; drive_mode: "drive" | "mock"; engine?: string; comfyui: { url: string; online: boolean; stats: any }; freevideo?: { url: string; online: boolean; installed: boolean; stats: any } }
