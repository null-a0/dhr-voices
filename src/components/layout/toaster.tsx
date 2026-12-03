"use client";
import { useToast } from "@/hooks/use-stores";

/** The toast is the inverse of the page, so it stands out in light and dark. */
export function Toaster() {
  const message = useToast();
  return (
    <div role="status" aria-live="polite" className="no-print">
      {message && (
        <div
          key={message.id}
          className="fixed bottom-[100px] left-1/2 z-40 max-w-[min(92vw,560px)] -translate-x-1/2 animate-in rounded-sm bg-foreground px-[18px] py-3 text-sm text-background fade-in slide-in-from-bottom-2"
        >
          {message.text}
        </div>
      )}
    </div>
  );
}
