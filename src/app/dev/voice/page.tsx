import { notFound } from "next/navigation";
import { Shell } from "@/components/ui/Shell";
import { VoiceSpike } from "@/components/tutor/VoiceSpike";

/** Development-only voice spike (ticket R1.2). Needs GEMINI_API_KEY in .env.local. */
export default function VoiceDevPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <Shell>
      <h1 className="mb-1 text-2xl font-semibold">Voice spike</h1>
      <p className="mb-4 text-sm text-muted">
        Connect, then talk for 5 minutes. The tutor should speak only when you press Speak, and the captions should
        match what was said. Use headphones so the tutor&apos;s voice isn&apos;t picked up as yours.
      </p>
      <VoiceSpike />
    </Shell>
  );
}
