-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "employeeNo" TEXT,
    "name" TEXT NOT NULL,
    "dept" TEXT NOT NULL,
    "team" TEXT,
    "company" TEXT,
    "phoneLast4" TEXT,
    "role" TEXT NOT NULL DEFAULT 'WORKER',
    "pinHash" TEXT NOT NULL,
    "consentAt" DATETIME,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "pinFailCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Task" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "process" TEXT NOT NULL,
    "equipment" TEXT NOT NULL,
    "riskLevel" TEXT NOT NULL,
    "qrToken" TEXT NOT NULL,
    "published" BOOLEAN NOT NULL DEFAULT false
);

-- CreateTable
CREATE TABLE "SafetyCard" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "taskId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "keyRisks" TEXT NOT NULL,
    "ppe" TEXT NOT NULL,
    "preActions" TEXT NOT NULL,
    "steps" TEXT NOT NULL,
    "prohibited" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "approvedBy" TEXT,
    "revisedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SafetyCard_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Quiz" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "taskId" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "options" TEXT NOT NULL,
    "answerIndex" INTEGER NOT NULL,
    "explanation" TEXT NOT NULL,
    CONSTRAINT "Quiz_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Case" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "taskId" TEXT NOT NULL,
    "occurredAt" DATETIME NOT NULL,
    "type" TEXT NOT NULL,
    "what" TEXT NOT NULL,
    "cause" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "photoUrl" TEXT,
    CONSTRAINT "Case_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CheckLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "cardVersion" INTEGER NOT NULL,
    "checkedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "firstTryCorrect" BOOLEAN NOT NULL,
    "device" TEXT,
    CONSTRAINT "CheckLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "CheckLog_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Report" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT,
    "deviceId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "photos" TEXT NOT NULL DEFAULT '[]',
    "status" TEXT NOT NULL DEFAULT 'RECEIVED',
    "actionNote" TEXT,
    "handledBy" TEXT,
    "handledAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Report_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "User_employeeNo_key" ON "User"("employeeNo");

-- CreateIndex
CREATE INDEX "User_company_name_phoneLast4_idx" ON "User"("company", "name", "phoneLast4");

-- CreateIndex
CREATE UNIQUE INDEX "Task_qrToken_key" ON "Task"("qrToken");

-- CreateIndex
CREATE INDEX "Task_process_idx" ON "Task"("process");

-- CreateIndex
CREATE INDEX "SafetyCard_taskId_status_idx" ON "SafetyCard"("taskId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "SafetyCard_taskId_version_key" ON "SafetyCard"("taskId", "version");

-- CreateIndex
CREATE INDEX "Quiz_taskId_idx" ON "Quiz"("taskId");

-- CreateIndex
CREATE INDEX "Case_taskId_idx" ON "Case"("taskId");

-- CreateIndex
CREATE INDEX "CheckLog_userId_checkedAt_idx" ON "CheckLog"("userId", "checkedAt");

-- CreateIndex
CREATE INDEX "CheckLog_taskId_checkedAt_idx" ON "CheckLog"("taskId", "checkedAt");

-- CreateIndex
CREATE INDEX "Report_status_createdAt_idx" ON "Report"("status", "createdAt");
