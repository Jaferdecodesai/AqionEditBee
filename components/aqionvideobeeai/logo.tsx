export function BeeMark({ className = "size-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <defs>
        <linearGradient id="eb-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="oklch(0.88 0.15 85)" />
          <stop offset="1" stopColor="oklch(0.72 0.17 60)" />
        </linearGradient>
      </defs>
      <path d="M16 2.5 27.7 9.25v13.5L16 29.5 4.3 22.75V9.25z" fill="url(#eb-g)" />
      <path d="M11 13.2h10M10 16.6h12M11 20h10" stroke="oklch(0.18 0.03 60)" strokeWidth="2.1" strokeLinecap="round" />
      <path d="m16 9.2 4.4 2.6" stroke="oklch(0.18 0.03 60)" strokeWidth="1.6" strokeLinecap="round" opacity=".55" />
    </svg>
  )
}
export function Wordmark() {
  return (
    <span className="flex items-center gap-2.5">
      <BeeMark />
      <span className="text-[15px] font-semibold tracking-tight">Aqion VideoBee<span className="text-primary"> AI</span></span>
    </span>
  )
}
