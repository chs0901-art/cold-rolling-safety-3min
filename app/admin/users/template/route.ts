import type { NextRequest } from "next/server";
import { requireApiUser } from "@/lib/api";
import { csvResponse, toCsv } from "@/lib/admin/csv";
import { IMPORT_HEADER } from "@/lib/admin/users";

/** 사용자 일괄 등록 양식 (예시 두 줄: 직영·협력사) */
export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req, "user:manage");
  if (auth.res) return auth.res;
  const csv = toCsv(
    [...IMPORT_HEADER],
    [
      ["200001", "홍길동", "냉연1공정", "B조", "", "", "작업자"],
      ["", "김협력", "냉연1공정", "", "OO기공", "5678", "작업자"],
    ],
  );
  return csvResponse("사용자등록_양식.csv", csv);
}
