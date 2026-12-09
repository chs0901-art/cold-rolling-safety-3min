import { z } from "zod";
import { CASE_TYPES, RISK_LEVELS } from "@/lib/types";

/** 업로드 사진 또는 기본 그림 주소만 허용 (lib/uploads.ts PHOTO_URL_RE 와 같은 규칙, 클라이언트에서도 쓰려고 따로 둔다) */
export const PHOTO_RE = /^\/(files\/(cards|cases|reports)\/[a-f0-9]{32}\.(jpg|png|webp)|images\/[a-z0-9/_-]+\.(svg|png|jpg))$/;
export const DEFAULT_STEP_PHOTO = "/images/placeholder/step.svg";

const item = (max: number) => z.string().trim().min(1, "빈 항목이 있습니다.").max(max, `${max}자 이내로 적어 주세요.`);

export const taskSchema = z.object({
  name: item(60),
  process: item(40),
  equipment: item(60),
  riskLevel: z.enum(RISK_LEVELS),
  published: z.boolean(),
});

export const cardSchema = z.object({
  keyRisks: z.array(item(80)).length(3, "핵심 위험은 정확히 3개여야 저장됩니다."),
  ppe: z.array(item(40)).max(10, "보호구는 10개까지입니다."),
  preActions: z.array(item(120)).max(10, "작업 전 조치는 10개까지입니다."),
  steps: z
    .array(z.object({ photoUrl: z.string().regex(PHOTO_RE, "사진 주소가 올바르지 않습니다."), text: item(200) }))
    .min(1, "작업 순서를 1단계 이상 적어 주세요.")
    .max(8, "작업 순서는 8단계까지입니다."),
  prohibited: z.array(item(120)).max(10, "금지 행동은 10개까지입니다."),
});
export type CardInput = z.infer<typeof cardSchema>;

/** 검수 요청·승인 때는 더 엄격하게: 핵심 위험 정확히 3개, 작업 순서 5~8단계, 보호구 1개 이상 */
export const cardReadySchema = cardSchema.extend({
  keyRisks: z.array(item(80)).length(3, "핵심 위험은 정확히 3개여야 합니다."),
  ppe: z.array(item(40)).min(1, "보호구를 1개 이상 적어 주세요.").max(10, "보호구는 10개까지입니다."),
  steps: cardSchema.shape.steps.min(5, "작업 순서는 5단계 이상이어야 합니다."),
});

export const quizSchema = z
  .array(
    z
      .object({
        question: item(200),
        options: z.array(item(100)).min(2, "보기는 2개 이상입니다.").max(4, "보기는 4개까지입니다."),
        answerIndex: z.number().int().min(0),
        explanation: item(300),
      })
      .refine((q) => q.answerIndex < q.options.length, { message: "정답 번호가 보기 범위를 벗어났습니다." })
      .refine((q) => new Set(q.options).size === q.options.length, { message: "같은 보기가 두 번 있습니다." }),
  )
  .min(2, "확인 문제는 2~3개여야 합니다.")
  .max(3, "확인 문제는 2~3개여야 합니다.");
export type QuizInput = z.infer<typeof quizSchema>;

export const caseSchema = z.object({
  occurredAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "날짜를 골라 주세요."),
  type: z.enum(CASE_TYPES),
  what: item(300),
  cause: item(300),
  action: item(300),
  photoUrl: z.union([z.literal(""), z.string().regex(PHOTO_RE, "사진 주소가 올바르지 않습니다.")]),
});

/** 확인 문제 최소 개수 (승인 전 확인) */
export const MIN_QUIZ = 2;
