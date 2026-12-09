"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { compressImage, getDeviceId } from "@/lib/image-client";
import { REPORT_STATUS_LABEL, REPORT_TYPE_LABEL, type ReportStatus, type ReportType } from "@/lib/types";
import { enqueue, newClientId } from "@/lib/offline/store";
import { flushQueue } from "@/lib/offline/sync";
import { getMyReports, submitReport, type MyReport } from "./actions";

/** 오프라인 화면에서 제보 양식을 그릴 수 있게 위치 목록·사용자를 기기에 적어 둔다 */
export const REPORT_CTX_KEY = "ns3_report_ctx";

type Photo = { blob: Blob; url: string };
type Tab = "new" | "mine";

const MAX_PHOTOS = 3;

export default function ReportClient({
  places,
  userId,
  initialTab,
  offlineOnly = false,
}: {
  places: Record<string, string[]>;
  userId: string;
  initialTab: Tab;
  offlineOnly?: boolean;
}) {
  const processes = Object.keys(places);
  const [tab, setTab] = useState<Tab>(initialTab);

  // ── 제보 입력 상태 ──
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [shrinking, setShrinking] = useState(false);
  const [process, setProcess] = useState(processes[0] ?? "");
  const [equipment, setEquipment] = useState("");
  const [type, setType] = useState<ReportType>("HAZARD");
  const [content, setContent] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentMsg, setSentMsg] = useState<string | null>(null);
  const [submitting, startSubmit] = useTransition();
  const cameraRef = useRef<HTMLInputElement>(null);
  const albumRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!offlineOnly) localStorage.setItem(REPORT_CTX_KEY, JSON.stringify({ userId, places }));
  }, [offlineOnly, userId, places]);

  // ── 내 제보 ──
  const [mine, setMine] = useState<MyReport[] | null>(null);
  const loadMine = useCallback(async () => {
    try {
      setMine(await getMyReports(getDeviceId()));
    } catch {
      setMine([]);
    }
  }, []);
  useEffect(() => {
    if (tab === "mine") loadMine();
  }, [tab, loadMine]);

  // 미리보기 주소 정리
  useEffect(() => () => photos.forEach((p) => URL.revokeObjectURL(p.url)), []); // eslint-disable-line react-hooks/exhaustive-deps

  const addFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError(null);
    setShrinking(true);
    try {
      const room = MAX_PHOTOS - photos.length;
      const picked = Array.from(files).slice(0, room);
      const added: Photo[] = [];
      for (const f of picked) {
        if (!f.type.startsWith("image/")) continue;
        const blob = await compressImage(f);
        added.push({ blob, url: URL.createObjectURL(blob) });
      }
      setPhotos((p) => [...p, ...added].slice(0, MAX_PHOTOS));
      if (files.length > room) setError(`사진은 ${MAX_PHOTOS}장까지만 넣을 수 있습니다.`);
    } catch (e) {
      setError((e as Error).message || "사진을 읽지 못했습니다.");
    } finally {
      setShrinking(false);
      if (cameraRef.current) cameraRef.current.value = "";
      if (albumRef.current) albumRef.current.value = "";
    }
  };

  const removePhoto = (i: number) =>
    setPhotos((p) => {
      URL.revokeObjectURL(p[i].url);
      return p.filter((_, j) => j !== i);
    });

  const missing = photos.length === 0 ? "사진" : !equipment ? "위치" : content.trim().length < 2 ? "내용" : null;

  const submit = () => {
    if (missing) return;
    setError(null);
    const fd = new FormData();
    fd.set("deviceId", getDeviceId());
    fd.set("type", type);
    fd.set("process", process);
    fd.set("equipment", equipment);
    fd.set("content", content.trim());
    fd.set("anonymous", anonymous ? "1" : "0");
    photos.forEach((p, i) => fd.append("photos", new File([p.blob], `photo-${i + 1}.jpg`, { type: "image/jpeg" })));
    const reset = () => {
      setPhotos([]);
      setContent("");
      setEquipment("");
    };
    // 전파가 없으면 기기 대기열에 넣고, 연결되면 자동 전송 (clientId 로 중복 방지)
    const queueIt = async () => {
      await enqueue({
        kind: "report",
        clientId: newClientId(),
        userId,
        createdAt: new Date().toISOString(),
        status: "pending",
        label: `${REPORT_TYPE_LABEL[type]} · ${equipment}`,
        payload: { deviceId: getDeviceId(), type, process, equipment, content: content.trim(), anonymous },
        photos: photos.map((p) => p.blob),
      });
      photos.forEach((p) => URL.revokeObjectURL(p.url));
      reset();
      setSentMsg("전파가 없어 휴대폰에 저장했습니다. 연결되면 자동으로 보냅니다.");
      flushQueue().catch(() => undefined);
    };
    startSubmit(async () => {
      if (offlineOnly || !navigator.onLine) {
        await queueIt();
        return;
      }
      let res;
      try {
        res = await submitReport(fd);
      } catch {
        await queueIt();
        return;
      }
      if ("error" in res) {
        setError(res.error);
        return;
      }
      photos.forEach((p) => URL.revokeObjectURL(p.url));
      reset();
      setSentMsg(anonymous ? "익명으로 제보했습니다. 이 휴대폰의 '내 제보'에서 처리 결과를 볼 수 있습니다." : "제보했습니다. 처리 결과는 '내 제보'에서 볼 수 있습니다.");
      setTab("mine");
    });
  };

  return (
    <div className="flex flex-col gap-5">
      <div role="tablist" aria-label="제보 화면" className="grid grid-cols-2 gap-1 rounded-md border-2 border-primary p-1">
        {(
          [
            ["new", "제보하기"],
            ["mine", "내 제보"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={`min-h-touch rounded-[8px] text-label ${tab === k ? "bg-primary text-white" : "bg-surface text-primary"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {sentMsg && (
        <p role="status" className="flex gap-2 rounded-md border-2 border-safe bg-safe-bg p-4 text-body font-semibold text-safe-text">
          <span aria-hidden="true">✓</span>
          {sentMsg}
        </p>
      )}

      {tab === "new" && (
        <div className="flex flex-col gap-6">
          {/* 1. 사진 */}
          <fieldset className="flex flex-col gap-3">
            <legend className="field-label">
              ① 사진 {photos.length}/{MAX_PHOTOS} <span className="text-danger-text">(필수)</span>
            </legend>
            {photos.length > 0 && (
              <ul className="grid grid-cols-3 gap-2">
                {photos.map((p, i) => (
                  <li key={p.url} className="relative">
                    <img src={p.url} alt={`제보 사진 ${i + 1}`} className="aspect-square w-full rounded-md border border-border-soft object-cover" />
                    <button
                      type="button"
                      onClick={() => removePhoto(i)}
                      className="mt-1 min-h-touch w-full rounded-md border-2 border-border bg-surface text-[1rem] font-bold"
                      aria-label={`사진 ${i + 1} 빼기`}
                    >
                      빼기
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {photos.length < MAX_PHOTOS && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => cameraRef.current?.click()}
                  disabled={shrinking}
                  className="flex min-h-[64px] items-center justify-center gap-2 rounded-md bg-primary text-label text-white disabled:bg-disabled disabled:text-text-sub"
                >
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
                    <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
                    <circle cx="12" cy="13" r="3.5" />
                  </svg>
                  사진 찍기
                </button>
                <button type="button" onClick={() => albumRef.current?.click()} disabled={shrinking} className="btn-secondary min-h-[64px]">
                  앨범에서
                </button>
              </div>
            )}
            {shrinking && (
              <p role="status" className="text-body text-text-sub">
                사진을 줄이는 중…
              </p>
            )}
            <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => addFiles(e.target.files)} />
            <input ref={albumRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => addFiles(e.target.files)} />
          </fieldset>

          {/* 2. 위치 */}
          <fieldset className="flex flex-col gap-3">
            <legend className="field-label">② 위치</legend>
            {processes.length > 1 && (
              <select
                aria-label="공정"
                value={process}
                onChange={(e) => {
                  setProcess(e.target.value);
                  setEquipment("");
                }}
                className="field"
              >
                {processes.map((p) => (
                  <option key={p} value={p}>
                    {p} 공정
                  </option>
                ))}
              </select>
            )}
            <select aria-label="설비" value={equipment} onChange={(e) => setEquipment(e.target.value)} className="field">
              <option value="">{process} 공정 — 설비를 고르세요</option>
              {(places[process] ?? []).map((eq) => (
                <option key={eq} value={eq}>
                  {eq}
                </option>
              ))}
            </select>
          </fieldset>

          {/* 3. 유형 */}
          <fieldset className="flex flex-col gap-3">
            <legend className="field-label">③ 유형</legend>
            <div role="radiogroup" className="grid grid-cols-2 gap-2">
              {(["HAZARD", "NEAR_MISS"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  role="radio"
                  aria-checked={type === t}
                  onClick={() => setType(t)}
                  className={`min-h-touch rounded-md border-2 text-label ${type === t ? "border-danger bg-danger text-white" : "border-border bg-surface"}`}
                >
                  {type === t && <span aria-hidden="true">✓ </span>}
                  {REPORT_TYPE_LABEL[t]}
                </button>
              ))}
            </div>
          </fieldset>

          {/* 4. 내용 */}
          <div>
            <label htmlFor="content" className="field-label">
              ④ 내용 한 줄
            </label>
            <input
              id="content"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              maxLength={100}
              className="field"
              placeholder="예: 통로 바닥 오일 누유로 미끄러움"
              enterKeyHint="done"
            />
          </div>

          {/* 5. 익명 */}
          <label className="flex min-h-touch cursor-pointer items-center justify-between gap-3 rounded-md border-2 border-border bg-surface px-4 py-2">
            <span>
              <span className="block text-label">익명으로 제보</span>
              <span className="block text-caption text-text-sub">이름을 남기지 않고, 이 휴대폰에서만 결과를 볼 수 있습니다</span>
            </span>
            <input
              type="checkbox"
              role="switch"
              checked={anonymous}
              onChange={(e) => setAnonymous(e.target.checked)}
              className="h-8 w-8 shrink-0 rounded border-2 border-primary text-primary"
            />
          </label>

          {error && (
            <p role="alert" className="flex gap-2 rounded-md border-2 border-danger bg-danger-bg p-4 text-body font-semibold text-danger-text">
              <span aria-hidden="true">⚠</span>
              {error}
            </p>
          )}

          <button type="button" onClick={submit} disabled={!!missing || submitting || shrinking} className="btn-primary min-h-[64px] text-[1.25rem]">
            {submitting ? "보내는 중…" : missing ? `${missing}을(를) 넣어 주세요` : "제보 보내기"}
          </button>
        </div>
      )}

      {tab === "mine" && <MyReports reports={mine} />}
    </div>
  );
}

const STATUS_STYLE: Record<ReportStatus, string> = {
  RECEIVED: "bg-disabled text-text",
  IN_PROGRESS: "bg-caution text-text",
  DONE: "bg-safe text-white",
};
const STATUS_ICON: Record<ReportStatus, string> = { RECEIVED: "●", IN_PROGRESS: "◐", DONE: "✓" };

function MyReports({ reports }: { reports: MyReport[] | null }) {
  if (reports === null) return <p className="text-body text-text-sub">불러오는 중…</p>;
  if (reports.length === 0) return <p className="card p-4 text-body text-text-sub">아직 낸 제보가 없습니다.</p>;
  return (
    <ul className="flex flex-col gap-3">
      {reports.map((r) => {
        const st = (r.status in STATUS_STYLE ? r.status : "RECEIVED") as ReportStatus;
        return (
          <li key={r.id} className="card flex gap-3 p-3">
            {r.photos[0] && <img src={r.photos[0]} alt="제보 사진" loading="lazy" className="h-20 w-20 shrink-0 rounded-md object-cover" />}
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-full px-3 py-0.5 text-[1rem] font-bold ${STATUS_STYLE[st]}`}>
                  <span aria-hidden="true">{STATUS_ICON[st]} </span>
                  {REPORT_STATUS_LABEL[st]}
                </span>
                <span className="text-caption text-text-sub">
                  {REPORT_TYPE_LABEL[r.type as ReportType] ?? r.type}
                  {r.anonymous ? " · 익명" : ""}
                </span>
              </div>
              <p className="text-label">{r.content}</p>
              <p className="text-caption text-text-sub">
                {r.location} · {new Date(r.createdAt).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false })}
              </p>
              {r.actionNote && (
                <p className="mt-1 rounded-md bg-bg p-2 text-body">
                  <b>조치</b> {r.actionNote}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
