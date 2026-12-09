"use client";

import { useActionState, useEffect, useState } from "react";
import PinPad from "@/components/PinPad";
import { loginDirect, loginPartner, type LoginState } from "./actions";

type Tab = "direct" | "partner";

export default function LoginForm({ companies, next }: { companies: string[]; next: string }) {
  const [tab, setTab] = useState<Tab>("direct");
  const [pin, setPin] = useState("");
  const [employeeNo, setEmployeeNo] = useState("");
  const [company, setCompany] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");

  const [directState, directAction, directPending] = useActionState<LoginState, FormData>(loginDirect, {});
  const [partnerState, partnerAction, partnerPending] = useActionState<LoginState, FormData>(loginPartner, {});
  const state = tab === "direct" ? directState : partnerState;
  const pending = directPending || partnerPending;

  // 실패하면 PIN 을 비운다
  useEffect(() => {
    if (directState.error || partnerState.error) setPin("");
  }, [directState, partnerState]);

  const switchTab = (t: Tab) => {
    setTab(t);
    setPin("");
  };

  const ready =
    pin.length === 4 &&
    (tab === "direct" ? employeeNo.length >= 4 : company !== "" && name.trim() !== "" && phone.length === 4);

  return (
    <div className="flex flex-col gap-5">
      <div role="tablist" aria-label="로그인 방식" className="grid grid-cols-2 gap-1 rounded-md border-2 border-primary p-1">
        {(
          [
            ["direct", "직영"],
            ["partner", "협력사"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            id={`tab-${key}`}
            aria-selected={tab === key}
            aria-controls="login-panel"
            onClick={() => switchTab(key)}
            className={`min-h-touch rounded-[8px] text-label ${tab === key ? "bg-primary text-white" : "bg-surface text-primary"}`}
          >
            {label}
          </button>
        ))}
      </div>

      <form
        id="login-panel"
        role="tabpanel"
        aria-labelledby={`tab-${tab}`}
        action={tab === "direct" ? directAction : partnerAction}
        className="flex flex-col gap-5"
      >
        <input type="hidden" name="next" value={next} />
        <input type="hidden" name="pin" value={pin} />

        {tab === "direct" ? (
          <div>
            <label htmlFor="employeeNo" className="field-label">
              사번
            </label>
            <input
              id="employeeNo"
              name="employeeNo"
              inputMode="numeric"
              autoComplete="username"
              maxLength={10}
              value={employeeNo}
              onChange={(e) => setEmployeeNo(e.target.value.replace(/\D/g, ""))}
              className="field tabular-nums"
              placeholder="예: 100001"
            />
          </div>
        ) : (
          <>
            <div>
              <label htmlFor="company" className="field-label">
                업체
              </label>
              <select id="company" name="company" value={company} onChange={(e) => setCompany(e.target.value)} className="field">
                <option value="">업체를 고르세요</option>
                {companies.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="name" className="field-label">
                이름
              </label>
              <input id="name" name="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className="field" />
            </div>
            <div>
              <label htmlFor="phoneLast4" className="field-label">
                휴대폰 뒷자리 4자리
              </label>
              <input
                id="phoneLast4"
                name="phoneLast4"
                inputMode="numeric"
                maxLength={4}
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 4))}
                className="field tabular-nums"
                placeholder="예: 5678"
              />
            </div>
          </>
        )}

        <PinPad value={pin} onChange={setPin} label="PIN 4자리" />

        {state.error && (
          <div
            role="alert"
            className={`flex gap-2 rounded-md border-2 p-4 text-body font-semibold ${
              state.locked ? "border-danger bg-danger-bg text-danger-text" : "border-danger bg-danger-bg text-danger-text"
            }`}
          >
            <span aria-hidden="true">⚠</span>
            <span>{state.error}</span>
          </div>
        )}

        <button type="submit" disabled={!ready || pending} className="btn-primary">
          {pending ? "확인 중…" : "로그인"}
        </button>
      </form>
    </div>
  );
}
