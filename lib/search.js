function shouldUseWebSearch(messages) {
  const latestUser = [...(messages || [])].reverse().find(m =>
    m && m.role === "user" && typeof m.content === "string" && m.content.trim()
  );
  if (!latestUser) return false;
  const text = latestUser.content.trim();

  if (/(?:لا تبحث|بدون بحث|من غير بحث|ما تبحثش|don't search|do not search|no web search)/i.test(text)) return false;
  const aboutAttachment = /(?:في الملف|في الوثيقة|في المستند|في النص المرفق|in the (?:file|document|pdf|attachment))/i.test(text);
  const wantsWeb = /(?:إنترنت|انترنت|الويب|أخبار|اخبار|مصادر)/i.test(text);
  if (aboutAttachment && !wantsWeb) return false;

  const explicit = /(?:ابحث|ابحثي|ابحث لي|ابحثلي|بحث(?:اً|ا)? عن|على الإنترنت|على الانترنت|في الإنترنت|مصادر موثوقة|آخر الأخبار|اخر الاخبار|آخر المستجدات|واش جديد|search the web|search online|look up|latest news|current price|exchange rate|match result)/i;
  if (explicit.test(text)) return true;

  const prices = /(?:شحال|قداش|كم)\s+(?:سعر|ثمن)|سعر\s+(?:الدولار|الأورو|الاورو|اليورو|الذهب|النفط|البنزين|الصرف)|صرف\s+(?:الدولار|الأورو|اليورو)|(?:bitcoin|btc|eth)\b|stock price/i;
  if (prices.test(text)) return true;

  const changing = /(?:سعر .{0,30}(?:اليوم|الآن|حاليا)|أسعار اليوم|هل .{0,20}متوفر الآن|موعد .{0,30}(?:القادم|المقبل)|نتائج .{0,20}(?:اليوم|المباراة|الماتش)|من فاز|شكون ربح|من ربح|release date|weather forecast)/i;
  if (changing.test(text)) return true;

  const recent = /(?:ما الذي حدث|ماذا حدث|ما الجديد|واش صرى|واش وقع|هل صدر|هل تم إطلاق|من فاز|من أعلن|الموسم الحالي|البطولة الحالية)/i;
  return recent.test(text);
}

module.exports = { shouldUseWebSearch };
