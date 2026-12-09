"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";
import { ROLES, USER_STATUSES } from "@/lib/types";
import { actionUser, NO_PERMISSION } from "@/lib/admin/guard";
import { decodeCsv, parseCsv } from "@/lib/admin/csv";
import { generatePin, IMPORT_MAX_ROWS, importRowSchema, parseRole, type ImportRow } from "@/lib/admin/users";

const idSchema = z.string().min(1).max(64);

export type ResetState = { error?: string; pin?: string; name?: string };

/** PIN 초기화: 임시 PIN 을 한 번만 보여 주고, 다음 로그인 때 새 PIN 으로 바꾸게 한다 */
export async function resetPin(_prev: ResetState, fd: FormData): Promise<ResetState> {
  const admin = await actionUser("user:manage");
  if (!admin) return { error: NO_PERMISSION };
  const id = idSchema.safeParse(fd.get("id"));
  if (!id.success) return { error: "잘못된 요청입니다." };
  const target = await prisma.user.findUnique({ where: { id: id.data }, select: { id: true, name: true, status: true } });
  if (!target) return { error: "사용자를 찾을 수 없습니다." };
  if (target.id === admin.id) return { error: "자기 PIN 은 여기서 초기화할 수 없습니다." };

  const pin = generatePin();
  const pinHash = await bcrypt.hash(pin, 10);
  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: target.id },
      data: { pinHash, pinFailCount: 0, consentAt: null, ...(target.status === "LOCKED" ? { status: "ACTIVE" } : {}) },
    });
    // 임시 PIN 자체는 기록하지 않는다
    await audit(admin, "user.resetPin", "User", target.id, { unlocked: target.status === "LOCKED" }, tx);
  });
  revalidatePath("/admin/users");
  return { pin, name: target.name };
}

/** 잠금 해제 (PIN 5회 오류) — PIN 은 그대로 두고 틀린 횟수만 지운다 */
export async function unlockUser(fd: FormData): Promise<void> {
  const admin = await actionUser("user:manage");
  const id = idSchema.safeParse(fd.get("id"));
  if (!admin || !id.success) return;
  const target = await prisma.user.findUnique({ where: { id: id.data }, select: { id: true, status: true } });
  if (!target || target.status !== "LOCKED") return;
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: target.id }, data: { status: "ACTIVE", pinFailCount: 0 } });
    await audit(admin, "user.unlock", "User", target.id, {}, tx);
  });
  revalidatePath("/admin/users");
}

const statusSchema = z.object({ id: idSchema, status: z.enum(USER_STATUSES).exclude(["LOCKED"]) });

/** 사용 중지 / 다시 사용 */
export async function setUserStatus(fd: FormData): Promise<void> {
  const admin = await actionUser("user:manage");
  const parsed = statusSchema.safeParse({ id: fd.get("id"), status: fd.get("status") });
  if (!admin || !parsed.success) return;
  const { id, status } = parsed.data;
  if (id === admin.id) return; // 자기 계정은 막지 않는다
  const target = await prisma.user.findUnique({ where: { id }, select: { id: true, status: true } });
  if (!target || target.status === status) return;
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id }, data: { status, ...(status === "ACTIVE" ? { pinFailCount: 0 } : {}) } });
    await audit(admin, "user.status", "User", id, { from: target.status, to: status }, tx);
  });
  revalidatePath("/admin/users");
}

const roleSchema = z.object({ id: idSchema, role: z.enum(ROLES) });

/** 역할 변경 (권한 변경은 감사 기록에 남는다) */
export async function setUserRole(fd: FormData): Promise<void> {
  const admin = await actionUser("user:manage");
  const parsed = roleSchema.safeParse({ id: fd.get("id"), role: fd.get("role") });
  if (!admin || !parsed.success) return;
  const { id, role } = parsed.data;
  if (id === admin.id) return; // 자기 역할은 바꿀 수 없다 (안전관리자가 0명이 되는 것 방지)
  const target = await prisma.user.findUnique({ where: { id }, select: { id: true, role: true } });
  if (!target || target.role === role) return;
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id }, data: { role } });
    await audit(admin, "user.role", "User", id, { from: target.role, to: role }, tx);
  });
  revalidatePath("/admin/users");
}

/* ───────────── CSV 일괄 등록 ───────────── */

export type ImportState = {
  error?: string;
  rowErrors?: string[];
  created?: { name: string; id: string; pin: string; team: string | null; company: string | null }[];
};

const MAX_FILE = 512 * 1024;

/**
 * CSV 일괄 등록. 한 줄이라도 틀리면 아무것도 저장하지 않는다 (전부 아니면 전무).
 * UTF-8 과 EUC-KR(엑셀 기본) 모두 읽는다. 임시 PIN 은 결과 화면에서 한 번만 보여 준다.
 */
export async function importUsers(_prev: ImportState, fd: FormData): Promise<ImportState> {
  const admin = await actionUser("user:manage");
  if (!admin) return { error: NO_PERMISSION };
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "CSV 파일을 골라 주세요." };
  if (file.size > MAX_FILE) return { error: "파일이 너무 큽니다. (512KB 이하)" };

  const rows = parseCsv(decodeCsv(await file.arrayBuffer()));
  if (rows.length < 2) return { error: "등록할 줄이 없습니다. 첫 줄은 제목 줄입니다." };
  const header = rows[0].map((h) => h.trim());
  if (!header[0]?.startsWith("사번") || header[1] !== "이름") return { error: "제목 줄이 양식과 다릅니다. 양식을 내려받아 사용해 주세요." };
  const body = rows.slice(1);
  if (body.length > IMPORT_MAX_ROWS) return { error: `한 번에 ${IMPORT_MAX_ROWS}명까지 등록할 수 있습니다.` };

  const errors: string[] = [];
  const valid: ImportRow[] = [];
  body.forEach((cells, i) => {
    const line = i + 2;
    const role = parseRole(cells[6] ?? "");
    if (!role) {
      errors.push(`${line}번째 줄: 역할은 작업자·관리감독자·안전관리자 중 하나여야 합니다.`);
      return;
    }
    const parsed = importRowSchema.safeParse({
      employeeNo: cells[0] ?? "",
      name: cells[1] ?? "",
      dept: cells[2] ?? "",
      team: cells[3] ?? "",
      company: cells[4] ?? "",
      phoneLast4: (cells[5] ?? "").replace(/^'/, ""),
      role,
    });
    if (!parsed.success) errors.push(`${line}번째 줄: ${parsed.error.issues[0]?.message}`);
    else valid.push(parsed.data);
  });

  // 파일 안 중복
  const seenNo = new Map<string, number>();
  const seenKey = new Map<string, number>();
  valid.forEach((r, i) => {
    if (r.employeeNo) {
      if (seenNo.has(r.employeeNo)) errors.push(`사번 ${r.employeeNo} 이(가) 파일 안에 두 번 있습니다.`);
      seenNo.set(r.employeeNo, i);
    } else {
      const k = `${r.company}|${r.name}|${r.phoneLast4}`;
      if (seenKey.has(k)) errors.push(`${r.company} ${r.name}(${r.phoneLast4}) 이(가) 파일 안에 두 번 있습니다.`);
      seenKey.set(k, i);
    }
  });

  // DB 와 중복
  const nos = [...seenNo.keys()];
  if (nos.length) {
    const dup = await prisma.user.findMany({ where: { employeeNo: { in: nos } }, select: { employeeNo: true } });
    dup.forEach((d) => errors.push(`사번 ${d.employeeNo} 은(는) 이미 등록되어 있습니다.`));
  }
  const contractors = valid.filter((r) => !r.employeeNo);
  if (contractors.length) {
    const existing = await prisma.user.findMany({
      where: { OR: contractors.map((r) => ({ company: r.company, name: r.name, phoneLast4: r.phoneLast4 })) },
      select: { company: true, name: true, phoneLast4: true },
    });
    existing.forEach((d) => errors.push(`${d.company} ${d.name}(${d.phoneLast4}) 은(는) 이미 등록되어 있습니다.`));
  }

  if (errors.length) return { error: `${errors.length}건의 문제가 있어 아무도 등록하지 않았습니다. 고친 뒤 다시 올려 주세요.`, rowErrors: errors.slice(0, 100) };

  // 해시는 트랜잭션 밖에서 미리 만든다 (SQLite 쓰기 잠금을 오래 잡지 않도록)
  const withPins: (ImportRow & { pin: string; pinHash: string })[] = [];
  for (const r of valid) {
    const pin = generatePin();
    withPins.push({ ...r, pin, pinHash: await bcrypt.hash(pin, 10) });
  }

  try {
    const created = await prisma.$transaction(
      async (tx) => {
        const out: { id: string; name: string; pin: string; team: string | null; company: string | null }[] = [];
        for (const r of withPins) {
          const u = await tx.user.create({
            data: {
              employeeNo: r.employeeNo,
              name: r.name,
              dept: r.dept,
              team: r.team,
              company: r.company,
              phoneLast4: r.phoneLast4,
              role: r.role,
              pinHash: r.pinHash,
              status: "ACTIVE",
              consentAt: null,
            },
            select: { id: true, name: true, team: true, company: true },
          });
          out.push({ ...u, pin: r.pin });
        }
        await audit(admin, "user.import", "User", null, { count: out.length, userIds: out.map((o) => o.id), fileName: file.name.slice(0, 100) }, tx);
        return out;
      },
      { timeout: 60_000 },
    );
    revalidatePath("/admin/users");
    return { created };
  } catch {
    return { error: "저장 중 문제가 생겨 아무도 등록하지 않았습니다. 다시 시도해 주세요." };
  }
}
