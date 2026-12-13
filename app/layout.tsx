import type { Metadata } from "next"
import { Geist, Geist_Mono } from "next/font/google"
import "./globals.css"
import { cn } from "@/lib/utils"
import { TopBar } from "@/components/aqionvideobeeai/top-bar"
import { Toaster } from "@/components/ui/sonner"

const geist = Geist({ subsets: ["latin"], variable: "--font-sans" })
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono" })

export const metadata: Metadata = {
  title: "Aqion VideoBee AI — AI video studio",
  description: "Generate video on your own GPU and auto-edit raw footage into ready-to-post reels. By AqionLabs.",
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={cn("dark antialiased font-sans", geist.variable, mono.variable)}>
      <body className="eb-canvas eb-grain text-foreground">
        <TopBar />
        <main className="mx-auto w-full max-w-[1440px] px-4 pb-16 sm:px-6">{children}</main>
        <Toaster theme="dark" position="bottom-right" />
      </body>
    </html>
  )
}
