import "server-only";
import { prisma } from "@/lib/db";
import { checkLogWhere, reportWhere, taskWhere, userWhere, type Scope } from "@/lib/scope";

/** "카드 개선 필요" 기준: 첫 시도 정답률이 이 값 미만 */
export const CARD_IMPROVE_RATE = 80;

/**
 * 현황판 수치 (A-01)
 * - 확인 인원: 그날 범위 안에서 한 번 이상 서명한 사람 수 (대상 인원 = 범위 안의 사용 중인 작업자)
 * - 확인 건수: 그날 범위 안의 서명 기록 수
 * - 첫 시도 정답률: 그날 서명 기록 중 첫 시도에 맞힌 비율
 * - 미처리 제보: 범위 안의 완료되지 않은 제보 (날짜와 무관)
 * 개인 순위·점수는 만들지 않는다. 미확인자는 이름만 보여 준다.
 */
export async function getDashboard(scope: Scope, start: Date, end: Date) {
  const people = await prisma.user.findMany({
    where: { ...userWhere(scope), role: "WORKER", status: "ACTIVE" },
    select: { id: true, name: true, dept: true, team: true, company: true },
    orderBy: [{ team: "asc" }, { name: "asc" }],
  });

  const logs = await prisma.checkLog.findMany({
    where: { ...checkLogWhere(scope), checkedAt: { gte: start, lt: end } },
    select: { userId: true, taskId: true, firstTryCorrect: true },
  });

  const openReports = await prisma.report.count({ where: { ...reportWhere(scope), status: { not: "DONE" } } });

  const checkedIds = new Set(logs.map((l) => l.userId));
  const unchecked = people.filter((p) => !checkedIds.has(p.id));
  const checkedPeople = people.length - unchecked.length;

  const tasks = await prisma.task.findMany({
    where: { ...taskWhere(scope), published: true },
    select: { id: true, name: true, equipment: true, riskLevel: true },
    orderBy: [{ process: "asc" }, { name: "asc" }],
  });
  const byTask = new Map<string, { count: number; correct: number }>();
  for (const l of logs) {
    const t = byTask.get(l.taskId) ?? { count: 0, correct: 0 };
    t.count++;
    if (l.firstTryCorrect) t.correct++;
    byTask.set(l.taskId, t);
  }
  const taskRows = tasks.map((t) => {
    const s = byTask.get(t.id) ?? { count: 0, correct: 0 };
    const rate = s.count > 0 ? Math.round((s.correct / s.count) * 100) : null;
    return { ...t, count: s.count, rate, needsImprove: rate !== null && rate < CARD_IMPROVE_RATE };
  });

  return {
    targetPeople: people.length,
    checkedTargets: checkedPeople,
    people: checkedIds.size,
    checks: logs.length,
    rate: logs.length > 0 ? Math.round((logs.filter((l) => l.firstTryCorrect).length / logs.length) * 100) : null,
    openReports,
    unchecked,
    taskRows,
  };
}

/** 필터 선택지: 공정(작업의 공정)과 조(사용자의 조) */
export async function getFilterOptions() {
  const [procs, teams] = await Promise.all([
    prisma.task.findMany({ distinct: ["process"], select: { process: true }, orderBy: { process: "asc" } }),
    prisma.user.findMany({ where: { team: { not: null } }, distinct: ["team"], select: { team: true }, orderBy: { team: "asc" } }),
  ]);
  return { processes: procs.map((p) => p.process), teams: teams.map((t) => t.team!).filter(Boolean) };
}
