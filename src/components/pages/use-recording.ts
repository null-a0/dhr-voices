"use client";
import { useEffect, useRef, useState } from "react";
import { errorMessage } from "@/lib/async";
import { type RecordingResult, startRecording } from "@/services/audio/recorder";
import { toast } from "@/services/toast";

export function useRecording() {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [level, setLevel] = useState(0);
  const [result, setResult] = useState<RecordingResult | null>(null);
  const session = useRef<{ stop: () => void } | null>(null);

  useEffect(() => () => session.current?.stop(), []);

  const toggle = async () => {
    if (session.current) {
      session.current.stop();
      return;
    }
    setResult(null);
    setSeconds(0);
    try {
      session.current = await startRecording({
        onTick: setSeconds,
        onLevel: setLevel,
        onStop: (stopped) => {
          session.current = null;
          setRecording(false);
          setLevel(0);
          setResult(stopped);
        },
      });
      setRecording(true);
    } catch (error) {
      toast(`Microphone not available: ${errorMessage(error)}`);
    }
  };

  return { recording, seconds, level, result, toggle };
}

export const formatClock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
