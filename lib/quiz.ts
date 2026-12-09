import "server-only";
import { randomInt } from "node:crypto";

/** 문제 고르기: 이번 진입에서 아직 안 낸 문제를 우선, 다 냈으면 직전 문제만 피한다 */
export function pickQuiz<T extends { id: string }>(quizzes: T[], tried: string[]): T | null {
  if (quizzes.length === 0) return null;
  const fresh = quizzes.filter((q) => !tried.includes(q.id));
  const last = tried[tried.length - 1];
  const pool = fresh.length > 0 ? fresh : quizzes.length > 1 ? quizzes.filter((q) => q.id !== last) : quizzes;
  return pool[randomInt(pool.length)];
}

/** 보기 순서를 섞는다. 원래 번호(idx)를 같이 넘겨 정답 번호는 클라이언트로 보내지 않는다. */
export function shuffleOptions(options: string[]): { idx: number; text: string }[] {
  const arr = options.map((text, idx) => ({ idx, text }));
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
