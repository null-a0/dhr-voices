"use client";
import { useState } from "react";
import { MessageCircleQuestion } from "lucide-react";
import { Button } from "@/components/ui/button";
import { langName } from "@/lib/languages";
import {
  type InterviewRequest,
  interviewQuestions,
} from "@/services/ai/interview";

/** "Recording someone else's memories?": AI questions to ask a railway worker or local while recording. */
export function InterviewHelper(props: InterviewRequest) {
  const [questions, setQuestions] = useState<string[] | null>(null);
  const [fromAi, setFromAi] = useState(false);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    const result = await interviewQuestions(props);
    setQuestions(result.questions);
    setFromAi(result.ai);
    setLoading(false);
  };

  return (
    <div className="bg-tint grid gap-2 rounded-md p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <b>Recording someone else&apos;s memories?</b>
        <Button
          type="button"
          size="sm"
          variant="outline"
          loading={loading}
          disabled={loading}
          onClick={load}
        >
          <MessageCircleQuestion />{" "}
          {questions ? "New questions" : "Suggest interview questions"}
        </Button>
      </div>
      {!questions && (
        <p className="text-muted-foreground text-sm">
          Talking to a railway worker, tea garden worker or elder? Get gentle
          questions that bring out their own stories.
        </p>
      )}
      {questions && (
        <>
          <ol className="list-decimal space-y-1 pl-5">
            {questions.map((question) => (
              <li key={question}>{question}</li>
            ))}
          </ol>
          <p className="text-muted-foreground text-xs">
            {fromAi
              ? `AI-suggested questions in ${langName(props.lang)}.`
              : "Built-in questions (AI not available right now)."}{" "}
            Ask for their permission before recording.
          </p>
        </>
      )}
    </div>
  );
}
