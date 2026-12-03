"use client";
// Asking a question by voice, with the browser's speech recognition (where there is one).
import { useEffect, useRef, useState } from "react";
import { LANGS } from "@/config/app";
import { toast } from "@/services/toast";
import type { LangCode } from "@/types";

interface RecognitionResult {
  isFinal: boolean;
  0: { transcript: string };
}
interface Recognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<RecognitionResult> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}
type RecognitionClass = new () => Recognition;

function recognitionClass(): RecognitionClass | null {
  if (typeof window === "undefined") return null;
  const scope = window as unknown as { SpeechRecognition?: RecognitionClass; webkitSpeechRecognition?: RecognitionClass };
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null;
}

/** `onHeard` gets the words while speaking (final = false) and once at the end (final = true). */
export function useVoiceQuestion(lang: LangCode, onHeard: (text: string, final: boolean) => void) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const recognition = useRef<Recognition | null>(null);

  useEffect(() => {
    // Known only in the browser.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSupported(recognitionClass() !== null);
    return () => recognition.current?.stop();
  }, []);

  const toggle = () => {
    if (recognition.current) {
      recognition.current.stop();
      return;
    }
    const Recognition = recognitionClass();
    if (!Recognition) return;
    const listener = new Recognition();
    listener.lang = LANGS[lang].code;
    listener.interimResults = true;
    listener.maxAlternatives = 1;
    listener.onresult = (event) => {
      const results = Array.from(event.results);
      const text = results.map((result) => result[0].transcript).join(" ");
      onHeard(text, results[results.length - 1]?.isFinal ?? false);
    };
    listener.onerror = (event) =>
      toast(event.error === "not-allowed" ? "Microphone permission blocked." : "Could not hear you. Try typing instead.");
    listener.onend = () => {
      recognition.current = null;
      setListening(false);
    };
    recognition.current = listener;
    setListening(true);
    listener.start();
  };

  return { supported, listening, toggle };
}
