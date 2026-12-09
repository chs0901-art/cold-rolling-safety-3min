"use client";

import { useActionState, useEffect, useState } from "react";
import PinPad from "@/components/PinPad";
import { isWeakPin } from "@/lib/pin";
import { completeSetup, type SetupState } from "./actions";

type Step = "consent" | "pin" | "confirm";

export default function SetupForm({ name, next }: { name: string; next: string }) {
  const [step, setStep] = useState<Step>("consent");
  const [agreed, setAgreed] = useState(false);
  const [pin, setPin] = useState("");
  const [pinConfirm, setPinConfirm] = useState("");
  const [state, action, pending] = useActionState<SetupState, FormData>(completeSetup, {});

  // 서버에서 PIN 오류가 오면 PIN 단계로 되돌린다
  useEffect(() => {
    if (state.step === "pin") {
      setPin("");
      setPinConfirm("");
      setStep("pin");
    }
  }, [state]);

  const stepNo = step === "consent" ? 1 : step === "pin" ? 2 : 3;

  return (
    <form action={action} className="flex flex-col gap-5">
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="consent" value={agreed ? "yes" : ""} />
      <input type="hidden" name="pin" value={pin} />
      <input type="hidden" name="pinConfirm" value={pinConfirm} />

      <p className="text-label text-text-sub">
        {name}님, 처음 사용하시네요 · {stepNo}/3 단계
      </p>

      {step === "consent" && (
        <>
          <h1 className="text-title">개인정보 수집·이용 동의</h1>
          <section className="card flex flex-col gap-3 p-4 text-body">
            <div>
              <h2 className="text-label">수집 항목</h2>
              <p>이름, 사번(직영) 또는 업체명·휴대폰 뒷자리 4자리(협력사), 소속 공정·조, 작업 확인 기록(작업명, 확인 시각, 사용 기기)</p>
            </div>
            <div>
              <h2 className="text-label">이용 목적</h2>
              <p>작업 전 안전 확인 여부 관리, 위험 제보 처리</p>
            </div>
            <div>
              <h2 className="text-label">보관 기간</h2>
              <p>퇴직·계약 종료 후 회사 안전보건 기록 보관 기준에 따름</p>
            </div>
            <p className="rounded-md border-2 border-safe bg-safe-bg p-3 font-bold text-safe-text">
              확인 기록은 안전관리 목적으로만 쓰며 인사 평가에 쓰지 않습니다.
            </p>
          </section>
          <label className="flex min-h-touch cursor-pointer items-center gap-3 rounded-md border-2 border-border bg-surface px-4">
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              className="h-7 w-7 rounded border-2 border-primary text-primary"
            />
            <span className="text-label">위 내용을 읽었고 동의합니다</span>
          </label>
          <button type="button" disabled={!agreed} onClick={() => setStep("pin")} className="btn-primary">
            다음: 새 PIN 정하기
          </button>
        </>
      )}

      {step === "pin" && (
        <>
          <h1 className="text-title">새 PIN 정하기</h1>
          <p className="text-body text-text-sub">처음 받은 PIN 대신 나만 아는 4자리 숫자로 바꿉니다. 1111, 1234처럼 쉬운 번호는 안 됩니다.</p>
          <PinPad value={pin} onChange={setPin} label="새 PIN 4자리" />
          {pin.length === 4 && isWeakPin(pin) ? (
            <ErrorBox msg="1111, 1234처럼 쉬운 PIN은 쓸 수 없습니다. 다른 번호를 누르세요." />
          ) : (
            state.error && pin.length === 0 && <ErrorBox msg={state.error} />
          )}
          <button type="button" disabled={pin.length !== 4 || isWeakPin(pin)} onClick={() => setStep("confirm")} className="btn-primary">
            다음: 한 번 더 입력
          </button>
        </>
      )}

      {step === "confirm" && (
        <>
          <h1 className="text-title">새 PIN 한 번 더</h1>
          <PinPad value={pinConfirm} onChange={setPinConfirm} label="같은 PIN을 다시 입력하세요" />
          {state.error && !state.step && <ErrorBox msg={state.error} />}
          <button type="submit" disabled={pinConfirm.length !== 4 || pending} className="btn-primary">
            {pending ? "저장 중…" : "저장하고 시작하기"}
          </button>
          <button
            type="button"
            onClick={() => {
              setPin("");
              setPinConfirm("");
              setStep("pin");
            }}
            className="btn-secondary"
          >
            PIN 다시 정하기
          </button>
        </>
      )}
    </form>
  );
}

function ErrorBox({ msg }: { msg: string }) {
  return (
    <div role="alert" className="flex gap-2 rounded-md border-2 border-danger bg-danger-bg p-4 text-body font-semibold text-danger-text">
      <span aria-hidden="true">⚠</span>
      <span>{msg}</span>
    </div>
  );
}
