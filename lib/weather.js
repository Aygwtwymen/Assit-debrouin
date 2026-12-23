const { fetchT } = require("./http");

const ALIASES = [
  [/تاجنانت|تاجننت|تاجنانة/i, "Tadjenanet"],
  [/شلغوم\s*العيد/i, "Chelghoum El Aid"],
  [/فرجيوة/i, "Ferdjioua"],
  [/الخروب/i, "El Khroub"],
  [/قسنطينة|constantine/i, "Constantine"],
  [/الجزائر(?:\s*العاصمة)?|algiers/i, "Algiers"],
  [/وهران|\boran\b/i, "Oran"],
  [/عنابة|annaba/i, "Annaba"],
  [/سطيف|s[eé]tif/i, "Setif"],
  [/باتنة|batna/i, "Batna"],
  [/جيجل|jijel/i, "Jijel"],
  [/ميلة|mila\b/i, "Mila"]
];

const NOT_A_PLACE = /^(شكرا|شكراً|صحيت|merci|thanks|thank you|ok|okay|تمام|واش|نعم|لا|أه|hi|hello|السلام|سلام)$/i;

function weatherCodeArabic(code) {
  if (code === 0) return "سماء صافية";
  if ([1, 2, 3].includes(code)) return "غائم جزئياً إلى غائم";
  if ([45, 48].includes(code)) return "ضباب";
  if ([51, 53, 55, 56, 57].includes(code)) return "رذاذ";
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return "أمطار";
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "ثلوج";
  if ([95, 96, 99].includes(code)) return "عواصف رعدية";
  return "حالة جوية متغيرة";
}

function isWeatherQuestion(text) {
  const value = text || "";
  if (/(طقس|الطقس|الجو اليوم|الجو تاع|\bweather\b|forecast)/i.test(value)) return true;
  if (/(درجة\s*الحرارة|الحرارة اليوم|temperature)/i.test(value) && /(اليوم|الآن|حاليا|غدا|غدًا|forecast|today|tonight)/i.test(value)) return true;
  return false;
}

function userTexts(messages) {
  return (messages || []).filter(m => m && m.role === "user" && typeof m.content === "string").map(m => m.content);
}

function aliasOf(text) {
  for (const [pattern, name] of ALIASES) if (pattern.test(text)) return name;
  return "";
}

function cleanupPlace(place) {
  return String(place || "")
    .replace(/[؟?].*$/, "")
    .replace(/(?:اليوم|حالياً|حاليا|الآن|الان|من فضلك|لو سمحت|please|now|today).*$/i, "")
    .trim();
}

function getWeatherLocation(messages) {
  const texts = userTexts(messages);
  for (let i = texts.length - 1; i >= 0; i--) {
    const alias = aliasOf(texts[i]);
    if (alias) return alias;
  }
  for (let i = texts.length - 1; i >= 0; i--) {
    const match = texts[i].match(/(?:في|بمدينة|بولاية|تاع|ديال)\s+([\p{L}][\p{L}\s'’-]{1,50})/u);
    if (!match) continue;
    const place = cleanupPlace(match[1]);
    if (place && place.length >= 2 && !/^(الطقس|الجو|درجة الحرارة)$/i.test(place)) return place;
  }
  const last = cleanupPlace((texts[texts.length - 1] || "").trim());
  if (last && /^[\p{L}\s'’-]{2,40}$/u.test(last) && !isWeatherQuestion(last) && !NOT_A_PLACE.test(last)) return last;
  return "";
}

function weatherFollowUp(messages) {
  const texts = userTexts(messages);
  const latest = texts[texts.length - 1];
  if (!latest) return false;
  if (isWeatherQuestion(latest)) return true;
  const previous = texts[texts.length - 2];
  if (!previous || !isWeatherQuestion(previous)) return false;
  const short = latest.trim();
  return short.length <= 40 && !/[?]/.test(short) && !NOT_A_PLACE.test(cleanupPlace(short));
}

async function fetchWeather(location) {
  const geoUrl = "https://geocoding-api.open-meteo.com/v1/search?name=" + encodeURIComponent(location) + "&count=1&language=ar&format=json";
  const geoResponse = await fetchT(geoUrl, {}, 8000);
  if (!geoResponse.ok) throw new Error("Weather geocoding unavailable");
  const geoData = await geoResponse.json();
  const place = geoData && geoData.results && geoData.results[0];
  if (!place) return null;

  const params = new URLSearchParams({
    latitude: String(place.latitude),
    longitude: String(place.longitude),
    current: "temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m",
    daily: "temperature_2m_max,temperature_2m_min,precipitation_probability_max",
    forecast_days: "1",
    timezone: "auto"
  });
  const weatherResponse = await fetchT("https://api.open-meteo.com/v1/forecast?" + params.toString(), {}, 8000);
  if (!weatherResponse.ok) throw new Error("Weather forecast unavailable");
  const data = await weatherResponse.json();
  if (!data.current) throw new Error("Weather data missing");
  const current = data.current;
  const daily = data.daily || {};
  const name = [place.name, place.admin1, place.country].filter(Boolean).join("، ");
  const currentTime = String(current.time || "").replace("T", " ");
  const max = daily.temperature_2m_max && daily.temperature_2m_max[0];
  const min = daily.temperature_2m_min && daily.temperature_2m_min[0];
  const rain = daily.precipitation_probability_max && daily.precipitation_probability_max[0];
  return [
    "الموقع: " + name,
    "الحرارة الحالية: " + current.temperature_2m + "°م",
    "الحالة: " + weatherCodeArabic(current.weather_code),
    "المحسوسة: " + current.apparent_temperature + "°م",
    "أعلى اليوم: " + (max == null ? "غير متاحة" : max + "°م"),
    "أدنى اليوم: " + (min == null ? "غير متاحة" : min + "°م"),
    "احتمال المطر اليوم: " + (rain == null ? "غير متاح" : rain + "%"),
    "الرطوبة: " + current.relative_humidity_2m + "%",
    "الرياح: " + current.wind_speed_10m + " كم/س",
    "وقت القراءة: " + currentTime + " بالتوقيت المحلي",
    "المصدر: Open-Meteo"
  ].join("\n");
}

module.exports = {
  isWeatherQuestion,
  getWeatherLocation,
  weatherFollowUp,
  fetchWeather,
  weatherCodeArabic
};
