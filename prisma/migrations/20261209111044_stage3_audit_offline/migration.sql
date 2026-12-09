-- AlterTable
ALTER TABLE "CheckLog" ADD COLUMN "clientId" TEXT;

-- AlterTable
ALTER TABLE "Report" ADD COLUMN "clientId" TEXT;
ALTER TABLE "Report" ADD COLUMN "process" TEXT;

-- CreateTable
CREATE TABLE "CardComment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "cardId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CardComment_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "SafetyCard" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CardComment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actorId" TEXT,
    "actorName" TEXT,
    "action" TEXT NOT NULL,
    "targetType" TEXT NOT NULL,
    "targetId" TEXT,
    "detail" TEXT NOT NULL DEFAULT '{}'
);

-- CreateIndex
CREATE INDEX "CardComment_cardId_createdAt_idx" ON "CardComment"("cardId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_at_idx" ON "AuditLog"("at");

-- CreateIndex
CREATE INDEX "AuditLog_targetType_targetId_idx" ON "AuditLog"("targetType", "targetId");

-- CreateIndex
CREATE UNIQUE INDEX "CheckLog_clientId_key" ON "CheckLog"("clientId");

-- CreateIndex
CREATE UNIQUE INDEX "Report_clientId_key" ON "Report"("clientId");

-- CreateIndex
CREATE INDEX "Report_process_status_idx" ON "Report"("process", "status");

-- CreateIndex
CREATE INDEX "User_dept_team_idx" ON "User"("dept", "team");


-- 감사 기록은 추가만 가능: 수정·삭제를 DB 수준에서 막는다
-- (PostgreSQL 로 옮길 때는 README 의 트리거 예시를 쓴다)
CREATE TRIGGER "AuditLog_no_update" BEFORE UPDATE ON "AuditLog"
BEGIN
  SELECT RAISE(ABORT, 'AuditLog is append-only');
END;

CREATE TRIGGER "AuditLog_no_delete" BEFORE DELETE ON "AuditLog"
BEGIN
  SELECT RAISE(ABORT, 'AuditLog is append-only');
END;
