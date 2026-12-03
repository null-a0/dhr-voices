"use client";
// The "please wait" indicator shown while a story, a translation or a voice is being prepared.
// `lock` disables Play until the step is done; a newer step takes the indicator over.
import { useCallback, useRef, useState } from "react";

export type Prep =
  | { kind: "busy"; message: string; lock: boolean; skippable: boolean; since: number }
  | { kind: "ready"; message: string }
  | null;

export function usePrep() {
  const [prep, setPrep] = useState<Prep>(null);
  const sequence = useRef(0);

  /** Shows a step and returns its id. */
  const start = useCallback((message: string, { lock = false, skippable = false } = {}) => {
    const id = ++sequence.current;
    setPrep({ kind: "busy", message, lock, skippable, since: Date.now() });
    return id;
  }, []);

  /** Updates the message of a step that is still showing. */
  const update = useCallback((id: number, message: string) => {
    if (id !== sequence.current) return;
    setPrep((current) => (current?.kind === "busy" ? { ...current, message } : current));
  }, []);

  /** Ends a step, optionally leaving a "ready" message. Ignored if a newer step took over. */
  const finish = useCallback((id: number, readyMessage = "") => {
    if (id !== sequence.current) return;
    setPrep(readyMessage ? { kind: "ready", message: readyMessage } : null);
  }, []);

  /** Shows a "ready" message right away. */
  const ready = useCallback((message: string) => {
    ++sequence.current;
    setPrep({ kind: "ready", message });
  }, []);

  const clear = useCallback(() => {
    ++sequence.current;
    setPrep(null);
  }, []);

  return { prep, locked: prep?.kind === "busy" && prep.lock, start, update, finish, ready, clear };
}

export type PrepControls = ReturnType<typeof usePrep>;
