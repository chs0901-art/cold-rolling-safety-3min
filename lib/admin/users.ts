import "server-only";
import { randomInt } from "node:crypto";
import { z } from "zod";
import { isWeakPin } from "@/lib/pin";
import { ROLES, ROLE_LABEL, type Role } from "@/lib/types";

/** 쉬운 번호(1111, 1234 등)를 피한 임시 PIN 4자리 */
export function generatePin(): string {
  for (;;) {
    const pin = String(randomInt(0, 10000)).padStart(4, "0");
    if (!isWeakPin(pin)) return pin;
  }
}

export const IMPORT_HEADER = ["사번", "이름", "소속", "조", "협력사", "휴대폰 뒷4자리", "역할"] as const;
export const IMPORT_MAX_ROWS = 1000;

/** "작업자" / "WORKER" 둘 다 받는다. 비어 있으면 작업자 */
export function parseRole(v: string): Role | null {
  const s = v.trim();
  if (!s) return "WORKER";
  const upper = s.toUpperCase();
  if ((ROLES as readonly string[]).includes(upper)) return upper as Role;
  const hit = (Object.entries(ROLE_LABEL) as [Role, string][]).find(([, label]) => label === s);
  return hit ? hit[0] : null;
}

const opt = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `${max}자 이내여야 합니다.`)
    .transform((v) => (v === "" ? null : v));

export const importRowSchema = z
  .object({
    employeeNo: z
      .string()
      .trim()
      .max(20)
      .refine((v) => v === "" || /^[A-Za-z0-9-]{3,20}$/.test(v), "사번은 영문·숫자 3~20자입니다.")
      .transform((v) => (v === "" ? null : v)),
    name: z.string().trim().min(1, "이름이 비어 있습니다.").max(30, "이름은 30자 이내입니다."),
    dept: z.string().trim().min(1, "소속이 비어 있습니다.").max(40),
    team: opt(20),
    company: opt(40),
    phoneLast4: z
      .string()
      .trim()
      .refine((v) => v === "" || /^\d{4}$/.test(v), "휴대폰 뒷자리는 숫자 4자리입니다.")
      .transform((v) => (v === "" ? null : v)),
    role: z.enum(ROLES),
  })
  .refine((r) => r.employeeNo || (r.company && r.phoneLast4), {
    message: "직영은 사번, 협력사는 협력사명과 휴대폰 뒷4자리가 있어야 합니다.",
  });
export type ImportRow = z.infer<typeof importRowSchema>;
