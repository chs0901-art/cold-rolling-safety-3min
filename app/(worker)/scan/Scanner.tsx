"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type Status = "starting" | "scanning" | "denied" | "nocamera" | "insecure" | "foreign";

/** QR 내용에서 이 앱의 작업 토큰을 꺼낸다. 다른 사이트 주소는 열지 않는다. */
function extractToken(text: string): string | null {
  const raw = text.trim();
  if (/^[A-Za-z0-9_-]{16,64}$/.test(raw)) return raw; // 토큰만 담긴 QR
  try {
    const url = new URL(raw);
    if (url.origin !== window.location.origin) return null;
    const m = /^\/t\/([A-Za-z0-9_-]{16,64})\/?$/.exec(url.pathname);
    return m ? m[1] : null;
  } catch {
    return null;
  }
}

export default function Scanner() {
  const router = useRouter();
  const [status, setStatus] = useState<Status>("starting");
  const doneRef = useRef(false);

  useEffect(() => {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setStatus("insecure");
      return;
    }
    let scanner: import("html5-qrcode").Html5Qrcode | null = null;
    let cancelled = false;

    (async () => {
      const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import("html5-qrcode");
      if (cancelled) return;
      scanner = new Html5Qrcode("qr-reader", { formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE], verbose: false });
      try {
        await scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: (w, h) => ({ width: Math.min(w, h) * 0.7, height: Math.min(w, h) * 0.7 }) },
          (text) => {
            if (doneRef.current) return;
            const token = extractToken(text);
            if (!token) {
              setStatus("foreign");
              return;
            }
            doneRef.current = true;
            if (navigator.vibrate) navigator.vibrate(80);
            scanner?.stop().catch(() => {});
            router.push(`/t/${token}`);
          },
          () => {},
        );
        if (!cancelled) setStatus("scanning");
      } catch (e) {
        const msg = String((e as Error)?.name ?? e) + String((e as Error)?.message ?? "");
        setStatus(/NotAllowed|Permission|denied/i.test(msg) ? "denied" : "nocamera");
      }
    })();

    return () => {
      cancelled = true;
      if (scanner?.isScanning) scanner.stop().catch(() => {});
    };
  }, [router]);

  const problem =
    status === "denied"
      ? "카메라 사용이 허용되지 않았습니다. 휴대폰 설정에서 이 사이트의 카메라 권한을 켜거나, 아래 작업 목록에서 작업을 고르세요."
      : status === "nocamera"
        ? "카메라를 켤 수 없습니다. 다른 앱이 카메라를 쓰고 있는지 확인하거나, 작업 목록에서 고르세요."
        : status === "insecure"
          ? "이 주소에서는 앱 안 카메라를 쓸 수 없습니다. 휴대폰 기본 카메라 앱으로 QR을 찍거나, 작업 목록에서 고르세요."
          : null;

  return (
    <div className="flex flex-col gap-4">
      {problem ? (
        <div role="alert" className="flex flex-col gap-2 rounded-md border-2 border-danger bg-danger-bg p-4 text-danger-text">
          <p className="text-heading">
            <span aria-hidden="true">⚠ </span>QR을 읽을 수 없습니다
          </p>
          <p className="text-body">{problem}</p>
        </div>
      ) : (
        <>
          <div id="qr-reader" className="aspect-square w-full overflow-hidden rounded-lg bg-black" />
          <p role="status" className="text-center text-body font-semibold">
            {status === "starting" ? "카메라를 켜는 중…" : "작업 장소의 QR을 네모 안에 맞추세요"}
          </p>
          {status === "foreign" && (
            <p role="alert" className="rounded-md border-2 border-danger bg-danger-bg p-3 text-body font-semibold text-danger-text">
              ⚠ 등록되지 않은 QR입니다. 작업 장소에 붙은 안전 QR을 찍어 주세요.
            </p>
          )}
        </>
      )}
      <Link href="/" className={`${problem ? "btn-primary" : "btn-secondary"} flex items-center justify-center`}>
        작업 목록에서 고르기
      </Link>
    </div>
  );
}
