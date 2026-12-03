"use client";
import { useState } from "react";
import { Check, Volume2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { VOICE_REASON } from "@/services/ai/errors";
import { type ModelCheck, checkModels } from "@/services/ai/speech";
import type { AiErrorKind } from "@/services/ai/errors";
import { cn } from "@/lib/utils";

const FIX: Record<AiErrorKind, string> = {
  appcheck:
    "Firebase → Security → App Check → Apps: register the web app with reCAPTCHA Enterprise and your site key. On localhost, add the debug token.",
  limit:
    "Free limit used up. Wait (per-minute limits reset in a minute; daily limits reset at midnight Pacific time) or add billing (Blaze) for higher limits.",
  billing: "This model needs billing on the project. The app skips it and uses the other voice model.",
  unavailable:
    "This model name isn't available to your project. The app skips it. If both voice models show this, update TTS_MODELS in src/config/app.ts.",
  network: "Check the internet connection and try again.",
  other: "See the message. Also check Firebase → AI Logic is set up with the Gemini Developer API.",
};

/** "Voice & AI check": what each model answers, in plain words, plus the raw error for troubleshooting. */
export function ModelCheckPanel() {
  const [results, setResults] = useState<ModelCheck[] | null>(null);
  const [checking, setChecking] = useState(false);

  const check = async () => {
    setChecking(true);
    setResults(await checkModels());
    setChecking(false);
  };

  return (
    <>
      <h2 className="mb-1.5">Voice &amp; AI check</h2>
      <p className="mb-[18px] max-w-[70ch] text-muted-foreground">
        Asks the text model and each natural-voice model for one tiny reply and shows exactly what happened. Uses one request per model.
      </p>
      <Button variant="outline" loading={checking} disabled={checking} onClick={check}>
        <Volume2 /> Run the check
      </Button>
      <div className="mt-3 grid gap-2" aria-live="polite">
        {checking && <p className="text-sm text-muted-foreground">Checking…</p>}
        {results?.map((result) => (
          <div key={result.model} className={cn("grid gap-0.5 rounded-sm border-l-4 bg-card px-3.5 py-2.5", result.ok ? "border-tea" : "border-destructive")}>
            <b className="flex items-center gap-1.5">
              {result.ok ? <Check className="size-[18px] text-tea" /> : <X className="size-[18px] text-destructive" />} {result.model}
            </b>
            <span>{result.ok ? "Working" : VOICE_REASON[result.kind === "ok" ? "other" : result.kind]}</span>
            {!result.ok && (
              <>
                <small>{FIX[result.kind === "ok" ? "other" : result.kind]}</small>
                <code className="text-[13px] break-words whitespace-pre-wrap text-muted-foreground">{result.detail}</code>
              </>
            )}
          </div>
        ))}
      </div>
    </>
  );
}
