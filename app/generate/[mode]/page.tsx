import { notFound } from "next/navigation"
import { GenerateStudio } from "@/components/aqionvideobeeai/generate-studio"
import { MODE_IDS } from "@/lib/modes"
export function generateStaticParams() { return MODE_IDS.map(mode => ({ mode })) }
export default async function Page({ params }: { params: Promise<{ mode: string }> }) {
  const { mode } = await params
  if (!(MODE_IDS as readonly string[]).includes(mode)) notFound()
  return <GenerateStudio mode={mode as never} />
}
