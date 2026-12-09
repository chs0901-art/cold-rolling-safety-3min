/**
 * 냉연 안전 3분 — 시드 데이터
 *
 * ※ 이 파일의 모든 데이터(사람 이름, 사번, 협력사명, 작업, 안전카드, 사고사례)는
 *    개발·시연용으로 만든 "가상 데이터"이다. 실제 인물·사건·설비와 관계가 없다.
 *
 * 실행: npx prisma db seed  (기존 데이터를 지우고 다시 넣는다)
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";

const prisma = new PrismaClient();

const STEP_PHOTO = "/images/placeholder/step.svg"; // 가상 placeholder 이미지
const CASE_PHOTO = "/images/placeholder/case.svg"; // 가상 placeholder 이미지
const PROCESS = "산세";

const qrToken = () => randomBytes(24).toString("base64url"); // 32자, 추측 불가
const j = (v: unknown) => JSON.stringify(v);
const steps = (texts: string[]) => j(texts.map((text) => ({ photoUrl: STEP_PHOTO, text })));

type QuizSeed = { q: string; o: [string, string, string]; a: number; e: string };
type CaseSeed = { at: string; type: string; what: string; cause: string; action: string };
type TaskSeed = {
  name: string;
  equipment: string;
  risk: "HIGH" | "MID" | "LOW";
  keyRisks: [string, string, string];
  ppe: string[];
  preActions: string[];
  steps: string[];
  prohibited: string[];
  quizzes: [QuizSeed, QuizSeed];
  cases: CaseSeed[];
  /** 카드 버전과 개정 시점 (기본: 1판, 60일 전) — "NEW" 배지·재서명 시연용 */
  version?: number;
  revisedDaysAgo?: number;
};

// ───────────── 가상 작업 10개 (공정: 산세) ─────────────
const TASKS: TaskSeed[] = [
  {
    name: "산세 탱크 점검",
    equipment: "산세 탱크 1~3번",
    risk: "HIGH",
    keyRisks: ["염산 흄 흡입", "탱크 개구부 추락", "산 튐에 의한 화학 화상"],
    ppe: ["방독마스크(산성가스용)", "보안면", "내산 장갑", "내산 장화", "내산 앞치마"],
    preActions: ["순환 펌프 정지 및 LOTO", "배기 팬 가동 확인", "가스 농도 측정"],
    steps: [
      "운전실에 점검 시작을 알리고 순환 펌프를 정지한다",
      "펌프 전원 차단 후 잠금장치와 꼬리표를 건다",
      "배기 팬이 돌고 있는지 확인하고 흄 농도를 측정한다",
      "점검 발판 위에서만 이동하며 탱크 라이닝 상태를 본다",
      "이상 부위를 사진으로 남기고 점검표에 적는다",
      "잠금 해제 전 인원 철수를 확인하고 운전실에 알린다",
    ],
    prohibited: ["탱크 커버 위 올라서기", "보안면 없이 탱크 들여다보기", "단독 점검"],
    quizzes: [
      { q: "산세 탱크 점검 전 가장 먼저 할 일은?", o: ["라이닝 사진 촬영", "순환 펌프 정지 및 LOTO", "점검표 작성"], a: 1, e: "펌프를 멈추고 잠그지 않으면 산이 튀거나 흘러나올 수 있습니다." },
      { q: "탱크 위에서 이동할 수 있는 곳은?", o: ["탱크 커버 위", "점검 발판 위", "배관 위"], a: 1, e: "커버와 배관은 체중을 견디도록 만들어지지 않았습니다." },
    ],
    cases: [
      { at: "2024-05-14", type: "약품", what: "탱크 점검 중 순환 펌프가 재가동되어 산이 튀어 얼굴 일부에 닿았다", cause: "펌프 전원 차단 후 잠금장치를 걸지 않음", action: "펌프 LOTO 필수화, 보안면 착용 확인 절차 추가" },
    ],
  },
  {
    name: "롤 교체",
    equipment: "텐션 브라이들 롤",
    risk: "HIGH",
    version: 2, // 3일 전 개정 → "NEW" 배지, 어제 1판으로 한 서명은 다시 해야 함
    revisedDaysAgo: 3,
    keyRisks: ["회전 롤 끼임", "인양 중 롤 낙하", "중량물 취급 요통"],
    ppe: ["안전모", "안전화", "베임방지 장갑", "보안경"],
    preActions: ["라인 정지 및 구동 모터 LOTO", "크레인 줄걸이 용구 점검", "신호수 지정"],
    steps: [
      "라인 정지를 확인하고 구동 모터 전원을 차단·잠금한다",
      "롤 고정 볼트를 풀고 베어링 하우징을 분리한다",
      "줄걸이 용구를 롤 양 끝에 걸고 신호수 신호로 들어 올린다",
      "새 롤을 같은 방법으로 넣고 수평을 맞춘다",
      "볼트를 지정 토크로 조이고 회전부 주변 공구를 치운다",
      "잠금 해제 후 저속으로 시운전한다",
    ],
    prohibited: ["회전 중 롤에 손 넣기", "인양물 아래 들어가기", "신호수 없이 크레인 운전"],
    quizzes: [
      { q: "롤을 들어 올릴 때 지켜야 할 것은?", o: ["빨리 옮긴다", "신호수 신호에 따라 움직인다", "혼자 손으로 잡아 균형을 맞춘다"], a: 1, e: "인양 중에는 신호수 한 사람의 신호만 따릅니다." },
      { q: "시운전은 언제 하나?", o: ["볼트를 조이기 전", "공구를 치우고 잠금을 푼 뒤", "롤을 넣자마자"], a: 1, e: "회전부 주변에 공구나 사람이 없는지 먼저 확인합니다." },
    ],
    cases: [
      { at: "2023-11-02", type: "끼임", what: "롤 교체 후 시운전 중 장갑이 롤 사이에 말려 들어갔다", cause: "회전 중 롤 표면 이물을 손으로 제거하려 함", action: "회전부 접근 금지 표지 부착, 이물 제거는 정지 후 실시" },
      { at: "2022-08-19", type: "충돌", what: "인양 중이던 롤이 흔들려 옆 작업자 어깨에 부딪혔다", cause: "유도 로프 없이 인양, 신호수 미지정", action: "유도 로프 사용 및 신호수 지정 의무화" },
    ],
  },
  {
    name: "코일 운반 크레인 신호",
    equipment: "천장 크레인 10t",
    risk: "HIGH",
    keyRisks: ["코일 낙하", "크레인과 작업자 충돌", "신호 착오"],
    ppe: ["안전모", "안전화", "형광 조끼", "무전기"],
    preActions: ["훅·와이어 외관 점검", "이동 경로 출입 통제", "운전원과 신호 방법 확인"],
    steps: [
      "운전원과 무전 채널과 수신호를 맞춘다",
      "이동 경로 아래에 사람이 없도록 통제한다",
      "코일 집게(텅)가 코일 중심에 물렸는지 확인한다",
      "지면에서 조금 들어 정지 후 흔들림을 확인한다",
      "운전원이 볼 수 있는 위치에서 이동 신호를 준다",
      "내려놓을 때 받침대 위치를 확인하고 정지 신호를 준다",
    ],
    prohibited: ["인양 중인 코일 아래 통행", "두 사람이 동시에 신호", "코일 위에 올라타기"],
    quizzes: [
      { q: "크레인 신호는 누가 주나?", o: ["주변에 있는 누구나", "지정된 신호수 한 사람", "운전원 본인"], a: 1, e: "신호가 여러 곳에서 오면 착오가 생깁니다." },
      { q: "코일을 처음 들어 올린 뒤 할 일은?", o: ["바로 목적지로 이동", "조금 들고 멈춰 흔들림 확인", "속도를 높인다"], a: 1, e: "잠깐 멈춰 물림 상태와 흔들림을 확인해야 낙하를 막습니다." },
    ],
    cases: [
      { at: "2024-02-07", type: "충돌", what: "이동 중인 코일이 통로를 지나던 작업자 옆 기둥에 부딪혔다", cause: "이동 경로 출입 통제 미실시", action: "이동 경로 차단봉 설치, 경고음 사용" },
    ],
  },
  {
    name: "스트립 통판",
    equipment: "입측 언코일러 ~ 산세 탱크",
    risk: "HIGH",
    keyRisks: ["스트립과 롤 사이 끼임", "스트립 끝단 베임", "산 탱크 구간 화학 화상"],
    ppe: ["안전모", "베임방지 장갑", "보안경", "내산 장갑(탱크 구간)", "안전화"],
    preActions: ["인칭(저속) 모드 전환", "구간별 담당자 배치", "비상정지 버튼 위치 확인"],
    steps: [
      "운전실에 통판 시작을 알리고 인칭 모드로 바꾼다",
      "구간별 담당자가 자리에 섰는지 무전으로 확인한다",
      "스트립 끝단을 리더 플레이트에 연결한다",
      "저속으로 보내며 각 롤 입구에서 정렬을 본다",
      "산 탱크 구간에서는 탱크 밖에서만 상태를 확인한다",
      "출측 도착 후 장력을 걸고 통판 완료를 알린다",
    ],
    prohibited: ["롤 입구에 손으로 스트립 밀어 넣기", "스트립 끝단 맨손 취급", "정상 속도로 통판"],
    quizzes: [
      { q: "통판할 때 라인 속도는?", o: ["정상 속도", "인칭(저속) 모드", "최대 속도"], a: 1, e: "저속이어야 이상이 있을 때 바로 멈출 수 있습니다." },
      { q: "스트립이 롤에 잘 안 들어갈 때 올바른 행동은?", o: ["손으로 밀어 넣는다", "정지 후 도구로 정렬한다", "속도를 올린다"], a: 1, e: "롤 입구는 대표적인 끼임 위치입니다." },
    ],
    cases: [],
  },
  {
    name: "사이드 트리머 칼날 교체",
    equipment: "사이드 트리머",
    risk: "HIGH",
    keyRisks: ["칼날 베임", "트리머 헤드 끼임", "칼날 낙하로 발 부상"],
    ppe: ["베임방지 장갑(5등급)", "안전화", "보안경", "팔토시"],
    preActions: ["트리머 구동 LOTO", "칼날 운반 케이스 준비", "작업대 정리"],
    steps: [
      "라인 정지 후 트리머 구동 전원을 차단·잠금한다",
      "칼날 고정 너트를 풀고 전용 지그로 칼날을 분리한다",
      "분리한 칼날은 바로 운반 케이스에 넣는다",
      "새 칼날을 지그로 장착하고 간격을 게이지로 맞춘다",
      "고정 너트를 조이고 공구 수량을 확인한다",
      "잠금 해제 후 저속으로 시운전한다",
    ],
    prohibited: ["맨손으로 칼날 잡기", "칼날을 바닥에 내려놓기", "간격 맞춤 중 구동"],
    quizzes: [
      { q: "분리한 칼날은 어디에 두나?", o: ["작업대 위", "바로 운반 케이스", "바닥"], a: 1, e: "칼날을 잠시라도 노출해 두면 베임 사고가 납니다." },
      { q: "칼날 교체 때 끼는 장갑은?", o: ["면장갑", "베임방지 장갑(5등급)", "고무장갑"], a: 1, e: "칼날 취급에는 베임방지 등급이 높은 장갑이 필요합니다." },
    ],
    cases: [
      { at: "2023-06-21", type: "기타", what: "칼날을 작업대에 올려 두었다가 팔꿈치로 쳐 떨어지며 손등이 베였다", cause: "운반 케이스 없이 칼날 임시 보관", action: "칼날 전용 케이스 비치, 작업대 칼날 임시 보관 금지" },
    ],
  },
  {
    name: "산 보충",
    equipment: "산 저장 탱크 · 이송 펌프",
    risk: "HIGH",
    keyRisks: ["염산 누출 화학 화상", "산성 가스 흡입", "호스 이탈"],
    ppe: ["방독마스크(산성가스용)", "보안면", "내산 장갑", "내산 장화", "내산복"],
    preActions: ["호스·커플링 체결 상태 확인", "비상 샤워·세안기 작동 확인", "방류벽 밸브 닫힘 확인"],
    steps: [
      "비상 샤워와 세안기가 작동하는지 확인한다",
      "탱크로리 호스를 커플링에 끝까지 체결한다",
      "이송 펌프를 저속으로 시작하고 누출을 본다",
      "액위계를 보며 정해진 높이까지 보충한다",
      "펌프 정지 후 호스 잔류 산을 회수한다",
      "호스를 분리하고 주변을 물로 씻는다",
    ],
    prohibited: ["보안면 없이 커플링 분리", "보충 중 자리 비우기", "물을 산에 붓기"],
    quizzes: [
      { q: "산 보충 전에 확인할 안전설비는?", o: ["비상 샤워·세안기", "형광등", "환풍기 리모컨"], a: 0, e: "산이 튀면 바로 씻어야 하므로 먼저 작동을 확인합니다." },
      { q: "보충 중 펌프 시작 속도는?", o: ["최대", "저속으로 시작", "상관없음"], a: 1, e: "저속에서 누출을 먼저 확인합니다." },
    ],
    cases: [
      { at: "2024-09-03", type: "약품", what: "호스 분리 중 잔류 산이 흘러 장화 안으로 들어갔다", cause: "호스 잔류 산 회수 없이 분리", action: "분리 전 잔류 산 회수 절차 추가, 바지 밑단을 장화 밖으로" },
    ],
  },
  {
    name: "용접기 전극 교체",
    equipment: "입측 용접기",
    risk: "MID",
    keyRisks: ["뜨거운 전극 화상", "용접기 클램프 끼임", "감전"],
    ppe: ["내열 장갑", "보안경", "안전화", "절연 장갑"],
    preActions: ["용접기 전원 차단 및 LOTO", "전극 냉각 확인", "클램프 유압 해제"],
    steps: [
      "용접기 전원을 차단하고 잠금장치를 건다",
      "클램프 유압을 빼고 압력계가 0인지 확인한다",
      "전극이 식었는지 온도계로 확인한다",
      "전극을 분리하고 새 전극을 장착한다",
      "정렬 상태를 확인하고 공구를 치운다",
      "잠금 해제 후 시험 용접을 한다",
    ],
    prohibited: ["유압이 남은 상태에서 클램프 사이에 손 넣기", "뜨거운 전극 맨손 취급"],
    quizzes: [
      { q: "전극 분리 전 확인할 것은?", o: ["유압 0, 전극 냉각", "용접 속도", "라인 속도"], a: 0, e: "유압이 남으면 클램프가 움직이고, 전극이 뜨거우면 화상을 입습니다." },
      { q: "용접기 작업 전 전원 조치는?", o: ["켜둔다", "차단 후 잠금장치", "대기 모드"], a: 1, e: "차단만으로는 다른 사람이 다시 켤 수 있어 잠금이 필요합니다." },
    ],
    cases: [],
  },
  {
    name: "루퍼 카 점검",
    equipment: "입측 루퍼",
    risk: "MID",
    keyRisks: ["루퍼 카 이동 충돌", "고소 추락", "스트립 끝단 베임"],
    ppe: ["안전모", "안전대", "안전화", "베임방지 장갑"],
    preActions: ["루퍼 카 정지 및 LOTO", "안전대 걸이 위치 확인", "2인 1조 편성"],
    steps: [
      "루퍼 카를 정위치에 세우고 구동을 차단·잠금한다",
      "점검 통로 입구에서 안전대를 건다",
      "와이어·시브 마모 상태를 본다",
      "레일 위 이물과 볼트 풀림을 확인한다",
      "점검 결과를 기록하고 함께 철수한다",
    ],
    prohibited: ["루퍼 카 이동 중 통로 진입", "안전대 없이 고소 이동", "단독 점검"],
    quizzes: [
      { q: "루퍼 점검은 몇 명이 하나?", o: ["혼자", "2인 1조", "상관없음"], a: 1, e: "고소·이동설비 점검은 서로 지켜볼 사람이 필요합니다." },
      { q: "점검 통로에 들어가기 전 할 일은?", o: ["안전대 걸기", "휴대폰 확인", "장갑 벗기"], a: 0, e: "통로 입구에서 안전대를 걸고 들어갑니다." },
    ],
    cases: [
      { at: "2022-12-12", type: "추락", what: "점검 통로 발판이 미끄러워 넘어지며 1m 아래로 떨어질 뻔했다", cause: "발판 오일 오염, 안전대 미착용", action: "발판 미끄럼 방지 패드 설치, 안전대 착용 확인" },
    ],
  },
  {
    name: "스크랩 배출",
    equipment: "스크랩 초퍼 · 스크랩 박스",
    risk: "MID",
    keyRisks: ["스크랩 베임", "박스 교체 중 지게차 충돌", "초퍼 끼임"],
    ppe: ["베임방지 장갑", "팔토시", "안전화", "형광 조끼"],
    preActions: ["초퍼 정지 확인", "지게차 동선 통제", "박스 고정 확인"],
    steps: [
      "초퍼가 정지했는지 운전실에 확인한다",
      "지게차 이동 구역에 차단봉을 세운다",
      "가득 찬 박스를 지게차로 빼낸다",
      "빈 박스를 넣고 고정핀을 꽂는다",
      "차단봉을 치우고 운전실에 완료를 알린다",
    ],
    prohibited: ["손으로 스크랩 밀어 넣기", "초퍼 가동 중 박스 교체", "지게차 포크 위 탑승"],
    quizzes: [
      { q: "박스 교체 전 확인할 것은?", o: ["초퍼 정지", "박스 색깔", "날씨"], a: 0, e: "초퍼가 돌면 스크랩이 계속 떨어집니다." },
      { q: "스크랩이 걸렸을 때 올바른 행동은?", o: ["손으로 뺀다", "정지 후 도구로 뺀다", "발로 민다"], a: 1, e: "스크랩 끝단은 칼날처럼 날카롭습니다." },
    ],
    cases: [],
  },
  {
    name: "배기 스크러버 필터 점검",
    equipment: "흄 스크러버",
    risk: "LOW",
    keyRisks: ["산성 세정수 접촉", "점검구 개방 시 흄 노출", "사다리 미끄러짐"],
    ppe: ["방독마스크(산성가스용)", "보안경", "내산 장갑", "안전화"],
    preActions: ["순환 펌프 정지", "사다리 고정 확인", "점검구 주변 환기"],
    steps: [
      "스크러버 순환 펌프를 정지한다",
      "점검구를 천천히 열고 흄이 빠질 때까지 기다린다",
      "필터 막힘과 노즐 상태를 본다",
      "점검구를 닫고 펌프를 다시 켠다",
      "차압계 값을 점검표에 적는다",
    ],
    prohibited: ["점검구 바로 앞에서 얼굴 대기", "사다리 맨 위 칸 딛기"],
    quizzes: [
      { q: "점검구를 연 직후 할 일은?", o: ["바로 얼굴을 넣어 본다", "흄이 빠질 때까지 기다린다", "물을 붓는다"], a: 1, e: "안에 남은 산성 흄을 먼저 빼야 합니다." },
      { q: "점검 전 정지할 설비는?", o: ["순환 펌프", "조명", "크레인"], a: 0, e: "펌프가 돌면 세정수가 튈 수 있습니다." },
    ],
    cases: [],
  },
];

async function main() {
  // 다시 실행해도 같은 결과가 나오도록 기존 데이터를 지운다 (자식 테이블부터)
  // ※ AuditLog 는 추가만 가능한 테이블이라 지우지 않는다 (DB 트리거가 막음). 완전히 비우려면 npm run db:reset
  await prisma.cardComment.deleteMany();
  await prisma.cardFeedback.deleteMany();
  await prisma.checkLog.deleteMany();
  await prisma.report.deleteMany();
  await prisma.quiz.deleteMany();
  await prisma.case.deleteMany();
  await prisma.safetyCard.deleteMany();
  await prisma.task.deleteMany();
  await prisma.user.deleteMany();

  // ───────────── 가상 계정 (초기 PIN 1234, 첫 로그인 때 새 PIN 설정) ─────────────
  const pinHash = await bcrypt.hash("1234", 10);

  const admin = await prisma.user.create({
    data: { employeeNo: "100003", name: "박안전", dept: "안전보건팀", role: "SAFETY_ADMIN", pinHash },
  });
  const worker = await prisma.user.create({
    data: { employeeNo: "100001", name: "김현장", dept: PROCESS, team: "A조", role: "WORKER", pinHash },
  });
  await prisma.user.create({
    data: { employeeNo: "100002", name: "이감독", dept: PROCESS, team: "A조", role: "SUPERVISOR", pinHash },
  });
  await prisma.user.create({
    data: { employeeNo: null, name: "홍길동", dept: PROCESS, team: "A조", company: "OO기공", phoneLast4: "5678", role: "WORKER", pinHash },
  });
  // 현황판 "미확인자" 시연용 가상 작업자 (A조 2명, B조 2명)
  for (const [no, name, team] of [
    ["100004", "최라인", "A조"],
    ["100005", "정압연", "A조"],
    ["100006", "한교대", "B조"],
    ["100007", "오설비", "B조"],
  ] as const) {
    await prisma.user.create({ data: { employeeNo: no, name, dept: PROCESS, team, role: "WORKER", pinHash } });
  }

  // ───────────── 가상 작업 · 안전카드 · 확인 문제 · 사고사례 ─────────────
  const createdTasks = [];
  for (const t of TASKS) {
    const task = await prisma.task.create({
      data: {
        name: t.name,
        process: PROCESS,
        equipment: t.equipment,
        riskLevel: t.risk,
        qrToken: qrToken(),
        published: true,
        cards: {
          create: {
            version: t.version ?? 1,
            revisedAt: new Date(Date.now() - (t.revisedDaysAgo ?? 60) * 86400_000),
            keyRisks: j(t.keyRisks),
            ppe: j(t.ppe),
            preActions: j(t.preActions),
            steps: steps(t.steps),
            prohibited: j(t.prohibited),
            status: "APPROVED",
            approvedBy: admin.id,
          },
        },
        quizzes: {
          create: t.quizzes.map((q) => ({
            question: q.q,
            options: j(q.o),
            answerIndex: q.a,
            explanation: q.e,
          })),
        },
        cases: {
          create: t.cases.map((c) => ({
            occurredAt: new Date(c.at),
            type: c.type,
            what: c.what,
            cause: c.cause,
            action: c.action,
            photoUrl: CASE_PHOTO,
          })),
        },
      },
    });
    createdTasks.push(task);
  }

  // ───────────── 가상 확인 기록 (홈 화면 "최근 확인"·"오늘 완료" 시연용) ─────────────
  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 3600_000);
  const demoLogs: [number, Date][] = [
    [2, hoursAgo(0.2)], // 코일 운반 크레인 신호 — 방금(오늘 완료 배지)
    [1, hoursAgo(26)], // 롤 교체 — 어제
    [0, hoursAgo(50)], // 산세 탱크 점검 — 그제
  ];
  for (const [idx, at] of demoLogs) {
    await prisma.checkLog.create({
      data: { userId: worker.id, taskId: createdTasks[idx].id, cardVersion: 1, checkedAt: at, firstTryCorrect: true, device: "seed" },
    });
  }

  // ───────────── 가상 제보 ("내 제보" 처리 결과 시연용) ─────────────
  await prisma.report.create({
    data: {
      userId: worker.id,
      deviceId: "seed-device",
      type: "HAZARD",
      process: PROCESS,
      location: `${PROCESS} · 산세 탱크 1~3번`,
      content: "2번 탱크 점검 발판 난간 고정 볼트 풀림",
      photos: j([CASE_PHOTO]),
      status: "DONE",
      actionNote: "난간 볼트 4개 교체 및 풀림 방지 와셔 추가",
      handledBy: admin.id,
      handledAt: hoursAgo(20),
      createdAt: hoursAgo(30),
    },
  });
  await prisma.report.create({
    data: {
      userId: worker.id,
      deviceId: "seed-device",
      type: "NEAR_MISS",
      process: PROCESS,
      location: `${PROCESS} · 천장 크레인 10t`,
      content: "코일 인양 중 신호 무전이 끊겨 크레인이 늦게 멈춤",
      photos: j([CASE_PHOTO]),
      status: "IN_PROGRESS",
      actionNote: "무전기 배터리 교체 주기 점검 중",
      createdAt: hoursAgo(5),
    },
  });

  console.log(`시드 완료: 계정 8명, 작업 ${createdTasks.length}개, 확인 기록 ${demoLogs.length}건, 제보 2건 (모두 가상 데이터)`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
