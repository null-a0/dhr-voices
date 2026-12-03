"use client";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import type { Prep } from "./use-prep";

const SHOW_SECONDS_FROM = 2;

function Elapsed({ since }: { since: number }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setSeconds(Math.round((Date.now() - since) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [since]);
  return <span className="font-normal text-muted-foreground tabular-nums">{seconds >= SHOW_SECONDS_FROM ? `${seconds}s` : ""}</span>;
}

export function PrepIndicator({ prep, onSkip }: { prep: Prep; onSkip: () => void }) {
  if (!prep) return null;
  const ready = prep.kind === "ready";
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex flex-wrap items-center gap-x-2.5 gap-y-1.5 rounded-sm px-3.5 py-2.5 text-sm leading-snug font-semibold",
        ready ? "bg-success text-tea" : "bg-info text-blue-ink",
      )}
    >
      {ready ? (
        <span className="prep-ok-icon" aria-hidden />
      ) : (
        <span className="size-[18px] flex-none animate-spin rounded-full border-[3px] border-current border-r-transparent" aria-hidden />
      )}
      <span>{prep.message}</span>
      {!ready && <Elapsed key={prep.since} since={prep.since} />}
      {!ready && prep.skippable && (
        <button className="ml-auto cursor-pointer text-sm text-blue-ink underline" onClick={onSkip}>
          Listen now with the phone voice
        </button>
      )}
    </div>
  );
}
