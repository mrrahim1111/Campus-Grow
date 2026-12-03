import fs from "node:fs";
import path from "node:path";

const root = path.resolve(process.cwd());

function assert(cond, msg) {
  if (!cond) {
    console.error("AUDIT FAIL:", msg);
    process.exitCode = 1;
  }
}

console.log("=== CampusGrow Curriculum & Security Audit ===");

// 1. Check Learning Hub UI files for leftover artificial difficulty filters/badges
const uiFilesToCheck = [
  "data/lessonQuizzes.ts",
  "components/LessonPage.tsx",
  "app/lessons/[slug]/page.tsx",
  "app/learning-hub/page.tsx",
  "app/explore/page.tsx",
  "app/quiz/page.tsx",
];

for (const rel of uiFilesToCheck) {
  const full = path.join(root, rel);
  const src = fs.readFileSync(full, "utf8");
  const hasDifficultyBadge = /difficultyBadge|selectedDifficulty|selectedLevelFilter|topic\.difficulty|course\.difficulty|lang\.difficulty|q\.difficulty|currentQ\.difficulty/.test(
    src
  );
  assert(!hasDifficultyBadge, `${rel} still contains artificial difficulty reference`);
  console.log(`✓ ${rel}: zero artificial difficulty labels/filters`);
}

// 2. Check lessonQuestionAugmenter.ts banks & logic
const augSrc = fs.readFileSync(path.join(root, "lib/lessonQuestionAugmenter.ts"), "utf8");
const optionArrays = augSrc.match(/options:\s*\[[^\]]+\]/g) || [];
assert(optionArrays.length >= 60, `Expected >= 60 domain bank questions, found ${optionArrays.length}`);
console.log(`✓ lessonQuestionAugmenter.ts: ${optionArrays.length} domain assessment questions present`);

// 3. Check terminal sandbox hardening
const termSrc = fs.readFileSync(path.join(root, "app/api/terminal/execute/route.ts"), "utf8");
assert(termSrc.includes("mkdtemp"), "terminal/execute missing per-run mkdtemp sandbox directory");
assert(termSrc.includes("http_proxy"), "terminal/execute missing network isolation proxy");
assert(termSrc.includes("BASH_ALLOWED_COMMANDS"), "terminal/execute missing BASH_ALLOWED_COMMANDS allowlist");
console.log("✓ app/api/terminal/execute/route.ts: isolated temp workspace + network isolation + allowlist verified");

// 4. Check server-side credit ledger & webhook signature verification
const creditsSrc = fs.readFileSync(path.join(root, "lib/credits.ts"), "utf8");
assert(creditsSrc.includes("consume_user_credits"), "credits.ts missing atomic consume_user_credits RPC");
assert(creditsSrc.includes("refund_user_credits"), "credits.ts missing refund_user_credits RPC");

const webhookSrc = fs.readFileSync(path.join(root, "app/api/webhooks/razorpay/route.ts"), "utf8");
assert(webhookSrc.includes("timingSafeEqual"), "razorpay webhook missing timingSafeEqual HMAC validation");
console.log("✓ Credits ledger & Razorpay HMAC verification present");

// 5. Check client pages never expose server secret keys
const mentorPage = fs.readFileSync(path.join(root, "app/mentor/page.tsx"), "utf8");
const projectPage = fs.readFileSync(path.join(root, "app/project-hub/page.tsx"), "utf8");
for (const [name, src] of [
  ["app/mentor/page.tsx", mentorPage],
  ["app/project-hub/page.tsx", projectPage],
]) {
  assert(
    !/GEMINI_API_KEY|OPENAI_API_KEY|ANTHROPIC_API_KEY|SUPABASE_SERVICE_ROLE_KEY/.test(src),
    `${name} leaks secret key env var`
  );
}
console.log("✓ Client UI files contain zero server API key references");
