/** 게시된 작업의 QR 주소 목록을 출력한다. 사용: npm run qr:list [-- http://192.168.0.10:3000] */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");

async function main() {
  const tasks = await prisma.task.findMany({
    where: { published: true },
    select: { name: true, riskLevel: true, qrToken: true },
    orderBy: { name: "asc" },
  });
  for (const t of tasks) console.log(`${base}/t/${t.qrToken}	${t.riskLevel}	${t.name}`);
}

main().finally(() => prisma.$disconnect());
