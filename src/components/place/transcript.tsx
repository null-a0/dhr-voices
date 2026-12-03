"use client";
import { useEffect, useMemo, useRef } from "react";
import { usePlayer } from "@/hooks/use-stores";
import { splitSentences } from "@/lib/text";
import { cn } from "@/lib/utils";
import type { ResolvedText } from "@/services/places/heritage-translations";

/** The story text; the sentence being read is highlighted, and a tap plays from that sentence. */
export function Transcript({ text, trackKey, onSentence }: { text: ResolvedText; trackKey: string | null; onSentence: (index: number) => void }) {
  const { track, sentence, status } = usePlayer();
  const sentences = useMemo(() => splitSentences(text.text), [text.text]);
  const now = track?.key === trackKey ? sentence : -1;
  const nowRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (status === "playing") nowRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [now, status]);

  return (
    <div className="transcript" aria-live="off">
      <p lang={text.lang}>
        {sentences.map((part, index) => (
          <span key={index}>
            <span
              ref={index === now ? nowRef : undefined}
              role="button"
              tabIndex={0}
              className={cn("s", index === now && "now")}
              onClick={() => onSentence(index)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onSentence(index);
                }
              }}
            >
              {part}
            </span>{" "}
          </span>
        ))}
      </p>
    </div>
  );
}
