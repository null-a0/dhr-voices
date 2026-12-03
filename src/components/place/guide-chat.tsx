"use client";
// "Ask about this story": the guide, or the story's narrator in character, answers questions about
// the story being heard. Answers to the suggested questions are saved and shared, so they are instant.
import { useEffect, useRef, useState } from "react";
import { Mic, Play, Volume2 } from "lucide-react";
import { NARRATORS } from "@/config/app";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { hash } from "@/lib/hash";
import { splitSentences } from "@/lib/text";
import { cn } from "@/lib/utils";
import { aiAvailable } from "@/services/ai/client";
import { type GuideMode, askGuide, offlineAnswer } from "@/services/ai/guide";
import { player, type Track } from "@/services/audio/player";
import {
  type AnswerScope,
  SUGGESTIONS,
  answerKey,
  prefetchAnswers,
  saveAnswer,
  savedAnswer,
  suggestionIndex,
} from "@/services/guide/answers";
import { baseText } from "@/services/stories/ai-story-texts";
import type { ChatTurn, Place } from "@/types";
import type { StoryStudio } from "./use-story-studio";
import { useVoiceQuestion } from "./use-voice-question";

const SHOW_SECONDS_FROM = 3;

interface Message {
  id: number;
  from: "me" | "bot";
  text: string;
  /** While the answer is fetched or written: what is happening. */
  thinking?: string;
  since?: number;
}

function Thinking({ label, since }: { label: string; since: number }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setSeconds(Math.round((Date.now() - since) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [since]);
  return (
    <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
      <span className="dots" aria-hidden>
        <i />
        <i />
        <i />
      </span>
      <span>{label}</span>
      <span className="-ml-1 tabular-nums">{seconds >= SHOW_SECONDS_FROM ? ` ${seconds}s` : ""}</span>
    </span>
  );
}

export function GuideChat({ place, studio }: { place: Place; studio: StoryStudio }) {
  const [chatMode, setChatMode] = useState<GuideMode>("guide");
  const [messages, setMessages] = useState<Message[]>([]);
  const [history, setHistory] = useState<ChatTurn[]>([]);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [resume, setResume] = useState<{ track: Track; sentence: number } | null>(null);
  const chatRef = useRef<HTMLDivElement>(null);
  const nextId = useRef(1);

  const narrator = studio.mode === "ai" ? studio.aiOptions.narrator : "historian";
  const aiBase = studio.mode === "ai" && studio.current ? baseText(studio.aiStory) : null;
  const scope: AnswerScope = { placeId: place.id, mode: chatMode, narrator, lang: studio.lang, story: aiBase || place.story };
  const prefix = `${scope.placeId}|${scope.mode}|${scope.narrator}|${scope.lang}`;
  const who = chatMode === "character" ? "The narrator" : "The guide";

  useEffect(() => {
    prefetchAnswers(scope);
    // The prefix is what decides which answers are fetched.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefix]);

  useEffect(() => {
    chatRef.current?.scrollTo({ top: chatRef.current.scrollHeight });
  }, [messages]);

  const updateMessage = (id: number, patch: Partial<Message>) =>
    setMessages((list) => list.map((message) => (message.id === id ? { ...message, ...patch } : message)));

  const ask = async (raw: string) => {
    const text = raw.trim();
    if (!text || busy) return;
    if (/what happened next/i.test(text) && studio.mode === "ai" && studio.current) return studio.continueStory();

    // Voice interruption: pause the story, answer, then offer to resume.
    const playing = player.getState();
    if (playing.status === "playing" && playing.track?.key === studio.trackKey) {
      setResume({ track: playing.track, sentence: playing.sentence });
      player.pause();
    }

    const botId = nextId.current + 1;
    nextId.current += 2;
    const suggestion = suggestionIndex(text);
    // Suggested questions are answered without the chat history, so one answer fits everyone.
    const key = suggestion >= 0 ? answerKey(scope, suggestion) : null;
    setMessages((list) => [
      ...list,
      { id: botId - 1, from: "me", text },
      { id: botId, from: "bot", text: "", thinking: key ? "Looking for a saved answer…" : `${who} is thinking…`, since: Date.now() },
    ]);
    setBusy(true);

    let answer = key ? await savedAnswer(scope, key) : null;
    if (!answer && aiAvailable()) {
      updateMessage(botId, { thinking: `${who} is thinking…` });
      try {
        answer = await askGuide(
          { place, lang: studio.lang, story: studio.current?.text, history: key ? [] : history, question: text, mode: chatMode, narrator },
          (partial) => updateMessage(botId, { text: partial, thinking: undefined }),
        );
        if (key && answer) saveAnswer(key, answer);
      } catch (error) {
        console.warn(error);
      }
    }
    answer ||= offlineAnswer(text, place) + (aiAvailable() ? "" : " (Offline answer.)");
    updateMessage(botId, { text: answer, thinking: undefined });
    setHistory((turns) => [...turns, { role: "user", text }, { role: "model", text: answer }]);
    setBusy(false);
  };

  const voice = useVoiceQuestion(studio.lang, (heard, final) => {
    if (!final) return setQuestion(heard);
    setQuestion("");
    void ask(heard);
  });

  const listen = (text: string) =>
    player.play({
      key: `ans:${hash(text)}`,
      kind: "speech",
      sentences: splitSentences(text),
      lang: studio.current?.lang ?? studio.lang,
      title: "Answer",
      subtitle: chatMode === "character" ? "Narrator" : "Guide",
    });

  const resumeStory = () => {
    if (resume) player.play(resume.track, Math.max(0, resume.sentence));
    setResume(null);
  };

  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <h2>Ask about this story</h2>
        <Tabs value={chatMode} onValueChange={(value) => setChatMode(value as GuideMode)}>
          <TabsList>
            <TabsTrigger size="sm" value="guide">
              Guide
            </TabsTrigger>
            <TabsTrigger size="sm" value="character">
              Ask the narrator
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      <p className="mb-[18px] text-muted-foreground">
        {chatMode === "character"
          ? `Talk to the ${NARRATORS[narrator].label.toLowerCase()} who narrates this story (an imagined persona who only knows verified history).`
          : "The guide knows the story you're listening to. Ask anything; answers use only verified facts."}
      </p>

      <div ref={chatRef} aria-live="polite" className="mb-2.5 grid max-h-[360px] gap-2 overflow-y-auto">
        {messages.map((message) => (
          <div key={message.id} className={cn("grid max-w-[92%] gap-0.5", message.from === "me" && "justify-self-end")}>
            <p
              className={cn(
                "rounded-lg px-3.5 py-2.5 whitespace-pre-wrap",
                message.from === "me" ? "on-blue rounded-br-[4px] bg-primary text-white" : "rounded-bl-[4px] bg-tint",
              )}
            >
              {message.thinking && !message.text ? <Thinking label={message.thinking} since={message.since ?? 0} /> : message.text}
            </p>
            {message.from === "bot" && message.text && !message.thinking && (
              <Button size="inline" variant="link" className="inline-flex items-center gap-1 justify-self-start" onClick={() => listen(message.text)}>
                <Volume2 className="size-4" /> Listen
              </Button>
            )}
          </div>
        ))}
      </div>

      {resume && (
        <Button size="sm" className="mb-2.5" onClick={resumeStory}>
          <Play fill="currentColor" /> Resume the story
        </Button>
      )}

      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const text = question;
          setQuestion("");
          void ask(text);
        }}
      >
        <Input
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="Ask a question…"
          autoComplete="off"
          aria-label="Your question"
          className="flex-1"
        />
        {voice.supported && (
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            aria-label="Ask by voice"
            className={cn(voice.listening && "rec-live bg-rec text-white")}
            onClick={voice.toggle}
          >
            <Mic />
          </Button>
        )}
        <Button type="submit" disabled={busy}>
          Ask
        </Button>
      </form>

      <div className="mt-2.5 mb-3.5 flex flex-wrap gap-2">
        {SUGGESTIONS.map((suggestion) => (
          <button
            key={suggestion}
            disabled={busy}
            onClick={() => void ask(suggestion)}
            className="inline-flex min-h-10 cursor-pointer items-center rounded-full border border-line bg-card px-3.5 py-1.5 text-sm transition-colors hover:border-blue-ink disabled:cursor-progress disabled:opacity-50"
          >
            {suggestion}
          </button>
        ))}
      </div>
    </Card>
  );
}
