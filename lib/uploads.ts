import "server-only";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * 업로드 사진 저장소. public 폴더 밖(storage/uploads/<종류>/)에 두고 /files/<종류>/<이름> 으로만 내보낸다.
 * - 로그인한 사용자만 볼 수 있고, 파일 이름은 추측 불가한 랜덤 값
 * - 이미지(JPEG/PNG/WebP)만, 파일 앞부분(매직 바이트)으로 실제 형식을 확인
 * 운영 서버를 여러 대로 늘리면 S3 같은 객체 저장소로 바꾼다. 백업 대상: storage/ 폴더 전체.
 */
export const UPLOAD_ROOT = path.join(process.cwd(), "storage", "uploads");
export const UPLOAD_KINDS = ["reports", "cards", "cases"] as const;
export type UploadKind = (typeof UPLOAD_KINDS)[number];
export const MAX_PHOTO_BYTES = 400 * 1024; // 브라우저에서 300KB 이하로 줄여 보내므로 여유를 둔다
export const NAME_RE = /^[a-f0-9]{32}\.(jpg|png|webp)$/;

const TYPES = [
  { ext: "jpg", mime: "image/jpeg", magic: [0xff, 0xd8, 0xff] },
  { ext: "png", mime: "image/png", magic: [0x89, 0x50, 0x4e, 0x47] },
  { ext: "webp", mime: "image/webp", magic: [0x52, 0x49, 0x46, 0x46] },
] as const;

export function isUploadKind(v: string): v is UploadKind {
  return (UPLOAD_KINDS as readonly string[]).includes(v);
}

function sniff(buf: Buffer) {
  const t = TYPES.find((t) => t.magic.every((b, i) => buf[i] === b));
  // WebP 는 RIFF....WEBP 까지 확인
  if (t?.ext === "webp" && buf.subarray(8, 12).toString("ascii") !== "WEBP") return null;
  return t ?? null;
}

export async function saveUpload(kind: UploadKind, file: File): Promise<string> {
  if (file.size === 0 || file.size > MAX_PHOTO_BYTES) throw new Error("사진 용량이 너무 큽니다. (400KB 이하)");
  const buf = Buffer.from(await file.arrayBuffer());
  const type = sniff(buf);
  if (!type) throw new Error("사진 파일(JPEG·PNG·WebP)만 올릴 수 있습니다.");
  const dir = path.join(UPLOAD_ROOT, kind);
  await mkdir(dir, { recursive: true });
  const name = `${randomBytes(16).toString("hex")}.${type.ext}`;
  await writeFile(path.join(dir, name), buf);
  return `/files/${kind}/${name}`;
}

/** 이전 이름 유지 (2단계 코드 호환) */
export const saveReportPhoto = (file: File) => saveUpload("reports", file);

export async function readUpload(kind: string, name: string) {
  if (!isUploadKind(kind) || !NAME_RE.test(name)) return null;
  try {
    const data = await readFile(path.join(UPLOAD_ROOT, kind, name));
    const ext = name.split(".").pop();
    return { data, mime: TYPES.find((t) => t.ext === ext)!.mime };
  } catch {
    return null;
  }
}

/** 카드·사례 사진 주소로 허용하는 형식 (업로드 파일 또는 기본 placeholder) */
export const PHOTO_URL_RE = /^\/(files\/(cards|cases|reports)\/[a-f0-9]{32}\.(jpg|png|webp)|images\/[a-z0-9/_-]+\.(svg|png|jpg))$/;
