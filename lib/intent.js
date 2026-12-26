"use strict";
const TASK_MODES = new Set(["teacher","writer","programmer","translator","study","research","project","planner","ocr","visual"]);
function users(messages) { return (Array.isArray(messages) ? messages : []).filter(m => m && m.role === "user"); }
function textOf(m) { return String(m && (m.content || m.text) || "").toLowerCase().trim(); }
function classifyText(text) {
  const t = String(text || "").toLowerCase();
  if (/(ترجم|ترجمة|ترجملي|ترجم لي|translate|translation|into (arabic|english|french)|to (arabic|english|french))/i.test(t)) return "translator";
  if (/(برمج|برمجة|كود|شفرة|debug|programming|write code|code review|javascript|python|html|css|sql)/i.test(t)) return "programmer";
  if (/(ابحث|بحث موثق|بحث موثّق|مصادر|مراجع|دراسات حديثة|آخر الأبحاث|latest research|sources for|research about|find sources|cite sources)/i.test(t)) return "research";
  if (/(خطة|خطّة|خطط لي|حوّل.*خطة|حول.*خطة|جدول زمني|مراحل المشروع|milestones|roadmap|action plan|make a plan|plan my)/i.test(t)) return "planner";
  if (/(المشروع|مشروعي|مشروعنا|مشروع حوار|مشروع hiwar|نكمل مشروع|نكمل المشروع|نكملو المشروع|تقدم المشروع|وين وصلنا|الخطوة التالية|project status|continue the project|project context)/i.test(t)) return "project";
  if (/(اشرح|فسر|فهمني|علمني|علّم|درس|محاضرة|تمرين|حل التمرين|اشرحلي|شرحلي|explain|teach me|walk me through|solve this exercise)/i.test(t)) return "teacher";
  if (/(لخص|لخّص|ملخص|ملخّص|بطاقات مراجعة|اسئلة للمراجعة|أسئلة للمراجعة|اختبرني|study guide|summari[sz]e.*chapter|flashcards|quiz me)/i.test(t)) return "study";
  if (/(اكتب|صياغة|صغ لي|حرر|حرّر|حسّن النص|اعد صياغة|أعد صياغة|منشور|اعلان|إعلان|رسالة|بريد إلكتروني|ايميل|email|write (me|a|an)|draft|rewrite|polish this)/i.test(t)) return "writer";
  if (/(اقرأ النص في الصورة|استخرج النص|استخرج الكتابة|ماذا مكتوب|ما المكتوب|اقرأ ما في الصورة|ocr|read the text|extract text)/i.test(t)) return "ocr";
  return "general";
}
function isFollowUp(text) {
  return /^(و|ثم|كذلك|أيضا|ايضا|الآن|دابا|زيد|زيدي|اكمل|أكمل|كمّل|كملي|اختصر|لخصها|فصل أكثر|بالتفصيل|مثال آخر|اجعلها|خليها|صححها|عدّلها|عدلها|make it|shorter|longer|continue|go on|also|and then|give me another|revise it|expand it)/i.test(String(text || "").trim());
}
function detectTaskMode(messages, hasUserImage, requestedMode) {
  if (requestedMode && requestedMode !== "auto" && TASK_MODES.has(requestedMode)) return requestedMode;
  const history = users(messages);
  const currentText = textOf(history[history.length - 1]);
  const current = classifyText(currentText);
  if (current !== "general") return current;
  if (hasUserImage) return "visual";
  if (isFollowUp(currentText) && history.length > 1) {
    const previous = classifyText(textOf(history[history.length - 2]));
    if (previous !== "general") return previous;
  }
  return "general";
}
module.exports = { TASK_MODES, classifyText, detectTaskMode, isFollowUp };
