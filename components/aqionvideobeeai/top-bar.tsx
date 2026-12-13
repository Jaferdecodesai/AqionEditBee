"use client"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"
import { Clapperboard, Scissors, Settings2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { Wordmark } from "./logo"
import { api, type Health } from "@/lib/api"

const NAV = [
  { href: "/generate/text-to-video", match: "/generate", label: "Generate Video", icon: Clapperboard },
  { href: "/edit", match: "/edit", label: "Edit Video", icon: Scissors },
]

export function TopBar() {
  const path = usePathname()
  const [h, setH] = useState<Health | null>(null)
  useEffect(() => { api<Health>("/health").then(setH).catch(() => setH(null)) }, [path])
  const online = h?.comfyui.online
  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-background/70 backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-[1440px] items-center gap-6 px-4 sm:px-6">
        <Link href="/" aria-label="Aqion VideoBee AI home"><Wordmark /></Link>
        <nav className="flex items-center gap-1 rounded-full border border-white/[0.07] bg-white/[0.03] p-1" aria-label="Primary">
          {NAV.map(({ href, match, label, icon: Icon }) => {
            const active = path.startsWith(match)
            return (
              <Link key={href} href={href}
                className={cn("flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
                  active ? "bg-primary text-primary-foreground shadow-[0_0_24px_-6px] shadow-primary/60" : "text-muted-foreground hover:text-foreground")}>
                <Icon className="size-4" />{label}
              </Link>
            )
          })}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <Link href="/settings" className="hidden items-center gap-2 rounded-full border border-white/[0.07] bg-white/[0.03] px-3 py-1.5 text-xs text-muted-foreground sm:flex">
            <span className={cn("size-2 rounded-full", online ? "bg-emerald-400 shadow-[0_0_10px] shadow-emerald-400" : "bg-muted-foreground/50")} />
            {h ? (online ? "Local GPU online" : "Local GPU offline") : "Backend offline"}
          </Link>
          <Link href="/settings" aria-label="Settings"
            className={cn("grid size-9 place-items-center rounded-full border border-white/[0.07] bg-white/[0.03] text-muted-foreground hover:text-foreground", path.startsWith("/settings") && "text-primary border-primary/40")}>
            <Settings2 className="size-4" />
          </Link>
        </div>
      </div>
    </header>
  )
}
