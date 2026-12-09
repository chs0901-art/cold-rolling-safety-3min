"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import { signCheck, type SignState } from "../actions";

type AnswerResult = { correct: boolean; explanation: string } | { error: string };

async function answerQuiz(token: string, quizId: string, choice: number, retry: boolean): Promise<AnswerResult> {
  try {
    const res = await fetch(`/t/${token}/quiz/answer`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ quizId, choice, retry }),
    });
    return (await res.json()) as AnswerResult;
  } catch {
    return { error: "연결이 끊겼습니다. 다시 눌러 주세요." };
  }
}

type Props = {
  token: string;
  quizId: string;
  question: string;
  options: { idx: number; text: string }[];
  retry: boolean;
  userName: string;
};

const LETTERS = ["①", "②", "③"];

export default function QuizClient({ token, quizId, question, options, retry, userName }: Props) {
  const [choice, setChoice] = useState<number | null>(null);
  const [result, setResult] = useState<AnswerResult | null>(null);
  const [checking, startCheck] = useTransition();
  const [signState, signAction, signing] = useActionState<SignState, FormData>(signCheck.bind(null, token), {});

  const answered = result !== null && !("error" in result);

  const submitAnswer = () => {
    if (choice === null) return;
    startCheck(async () => setResult(await answerQuiz(token, quizId, choice, retry)));
  };

  return (
    <div className="flex flex-col gap-5">
      <p className="text-[1.375rem] font-bold leading-8">{question}</p>

      <div role="radiogroup" aria-label="보기" className="flex flex-col gap-3">
        {options.map((o, i) => {
          const selected = choice === o.idx;
          return (
            <button
              key={o.idx}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={answered || checking}
              onClick={() => setChoice(o.idx)}
              className={`flex min-h-[64px] items-center gap-3 rounded-md border-2 px-4 py-3 text-left text-body font-semibold ${
                selected ? "border-primary bg-primary text-white" : "border-border bg-surface text-text"
              } disabled:opacity-90`}
            >
              <span className="text-[1.5rem]" aria-hidden="true">
                {LETTERS[i]}
              </span>
              <span>{o.text}</span>
            </button>
          );
        })}
      </div>

      {!answered && (
        <>
          {result && "error" in result && (
            <p role="alert" className="text-body font-semibold text-danger-text">
              ⚠ {result.error}
            </p>
          )}
          {result && "error" in result && result.error.startsWith("연결") && (
            // 전파가 끊겼으면 기기에 저장된 카드로 계속한다 (서명은 대기열에 저장 후 자동 전송)
            <a href={`/offline?t=${token}`} className="btn-secondary flex items-center justify-center">
              오프라인으로 계속하기
            </a>
          )}
          <button type="button" onClick={submitAnswer} disabled={choice === null || checking} className="btn-primary">
            {checking ? "채점 중…" : choice === null ? "보기를 하나 고르세요" : "답 확인"}
          </button>
        </>
      )}

      {answered && !result.correct && (
        <div role="alert" className="flex flex-col gap-3">
          <div className="rounded-md border-2 border-danger bg-danger-bg p-4 text-danger-text">
            <p className="text-heading">
              <span aria-hidden="true">✕ </span>틀렸습니다
            </p>
            <p className="mt-2 text-body">{result.explanation}</p>
          </div>
          <Link href={`/t/${token}?retry=1`} className="btn-primary flex items-center justify-center">
            카드 다시 보기
          </Link>
        </div>
      )}

      {answered && result.correct && (
        <div className="flex flex-col gap-3">
          <div role="status" className="rounded-md border-2 border-safe bg-safe-bg p-4 text-safe-text">
            <p className="text-heading">
              <span aria-hidden="true">✓ </span>정답입니다
            </p>
            <p className="mt-2 text-body">{result.explanation}</p>
          </div>
          <form action={signAction} className="flex flex-col gap-2">
            {signState.error && (
              <p role="alert" className="text-body font-semibold text-danger-text">
                ⚠ {signState.error}
              </p>
            )}
            <button type="submit" disabled={signing} className="flex min-h-[64px] w-full items-center justify-center rounded-md bg-safe px-5 text-[1.25rem] font-extrabold text-white active:bg-safe-text">
              {signing ? "서명 중…" : "확인했습니다"}
            </button>
            <p className="text-center text-caption text-text-sub">누르면 {userName}님 이름으로 오늘 이 작업의 안전 확인 서명이 남습니다.</p>
          </form>
        </div>
      )}
    </div>
  );
}
