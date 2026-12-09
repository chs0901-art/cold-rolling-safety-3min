"use client";

import { useActionState } from "react";
import { importUsers, type ImportState } from "@/app/admin/users/actions";
import { SubmitButton } from "./SubmitButton";
import { Notice, tableCls, tdCls, thCls } from "./ui";

export function ImportForm() {
  const [state, action] = useActionState<ImportState, FormData>(importUsers, {});

  if (state.created) {
    return (
      <section className="card space-y-4 p-5">
        <Notice tone="ok">{state.created.length}명을 등록했습니다.</Notice>
        <Notice tone="error">
          아래 임시 PIN 은 지금 한 번만 보입니다. 인쇄하거나 옮겨 적어 본인에게만 전달하고, 화면을 닫으면 다시 볼 수 없습니다.
        </Notice>
        <div className="overflow-x-auto">
          <table className={tableCls} data-testid="import-result">
            <thead>
              <tr>
                <th className={thCls}>이름</th>
                <th className={thCls}>조 / 협력사</th>
                <th className={thCls}>임시 PIN</th>
              </tr>
            </thead>
            <tbody>
              {state.created.map((u) => (
                <tr key={u.id}>
                  <td className={tdCls}>{u.name}</td>
                  <td className={tdCls}>{[u.team, u.company].filter(Boolean).join(" · ") || "-"}</td>
                  <td className={`${tdCls} font-mono text-heading tracking-widest`}>{u.pin}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap gap-3 print:hidden">
          <button type="button" onClick={() => window.print()} className="btn-secondary sm:w-auto">
            인쇄
          </button>
          <a href="/admin/users" className="btn-primary inline-flex items-center justify-center sm:w-auto">
            다 옮겨 적었습니다
          </a>
        </div>
      </section>
    );
  }

  return (
    <form action={action} className="card space-y-4 p-5">
      <label className="block">
        <span className="field-label">CSV 파일</span>
        <input type="file" name="file" accept=".csv,text/csv" required className="block w-full text-body file:mr-3 file:min-h-11 file:rounded-md file:border-2 file:border-primary file:bg-surface file:px-3 file:font-bold file:text-primary" />
      </label>
      {state.error && <Notice tone="error">{state.error}</Notice>}
      {state.rowErrors && state.rowErrors.length > 0 && (
        <ul className="max-h-80 list-disc space-y-1 overflow-y-auto rounded-md border border-danger bg-danger-bg p-3 pl-8 text-caption text-danger-text">
          {state.rowErrors.map((e, i) => (
            <li key={i}>{e}</li>
          ))}
        </ul>
      )}
      <SubmitButton className="btn-primary sm:w-auto">검사하고 등록</SubmitButton>
    </form>
  );
}
