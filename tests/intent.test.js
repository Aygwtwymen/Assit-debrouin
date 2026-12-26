const test = require("node:test");
const assert = require("node:assert/strict");
const { classifyText, detectTaskMode } = require("../lib/intent");

test("classifies common Arabic and English tasks", () => {
  assert.equal(classifyText("ترجم هذا النص إلى الإنجليزية"), "translator");
  assert.equal(classifyText("اكتب لي كود JavaScript"), "programmer");
  assert.equal(classifyText("ابحث عن مصادر موثوقة حول الطاقة الشمسية"), "research");
  assert.equal(classifyText("حوّل فكرتي إلى خطة عمل"), "planner");
  assert.equal(classifyText("نكمل مشروع حوار"), "project");
  assert.equal(classifyText("اشرح لي هذه المحاضرة"), "teacher");
  assert.equal(classifyText("لخص الفصل في نقاط"), "study");
  assert.equal(classifyText("اكتب إعلاناً قصيراً"), "writer");
});

test("automatically changes skill between consecutive requests", () => {
  const history = [
    { role: "user", content: "خطط لي مشروعي" },
    { role: "assistant", content: "هذه خطة المشروع..." },
    { role: "user", content: "اكتب إعلاناً للمشروع" }
  ];
  assert.equal(detectTaskMode(history, false, "auto"), "writer");
});

test("short follow-ups inherit the prior skill but new tasks switch immediately", () => {
  const history = [
    { role: "user", content: "اكتب رسالة رسمية للجامعة" },
    { role: "assistant", content: "..." },
    { role: "user", content: "اجعلها أقصر" }
  ];
  assert.equal(detectTaskMode(history, false, "auto"), "writer");
  history.push({ role: "assistant", content: "..." }, { role: "user", content: "اشرح لي معنى التضخم" });
  assert.equal(detectTaskMode(history, false, "auto"), "teacher");
});

test("image tasks select visual analysis and OCR when requested", () => {
  assert.equal(detectTaskMode([{ role: "user", content: "ما رأيك؟" }], true, "auto"), "visual");
  assert.equal(detectTaskMode([{ role: "user", content: "استخرج النص من الصورة" }], true, "auto"), "ocr");
});

test("explicit legacy mode remains a deliberate override", () => {
  assert.equal(detectTaskMode([{ role: "user", content: "مرحبا" }], false, "teacher"), "teacher");
});
