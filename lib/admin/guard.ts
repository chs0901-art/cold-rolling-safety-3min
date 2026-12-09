import "server-only";
import { getCurrentUser, type CurrentUser } from "@/lib/current-user";
import { can, type Permission } from "@/lib/auth";

/**
 * 서버 액션용 권한 검사. 화면에서 버튼을 숨기는 것과 별개로 액션 안에서 반드시 다시 확인한다.
 * 로그인·최초 설정을 마치고 권한이 있으면 사용자, 아니면 null.
 */
export async function actionUser(permission: Permission): Promise<CurrentUser | null> {
  const user = await getCurrentUser();
  if (!user || !user.consentAt) return null;
  return can(user.role, permission) ? user : null;
}

export const NO_PERMISSION = "권한이 없습니다. 다시 로그인하거나 관리자에게 문의하세요.";
