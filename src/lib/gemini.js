// الاتصال بـ Gemini (Google AI Studio) من موبايل/جهاز الكوتش مباشرة.
// المفتاح محفوظ في agent/config (قواعد الأمان: الكوتش بس يقراه).
// ⚠️ مابنبعتش أي بيانات شخصية للطلاب — بس أسماء مواضيع ونسب.
const BASE = 'https://generativelanguage.googleapis.com/v1beta';
export const FALLBACK_MODEL = 'gemini-2.5-flash';

export class GeminiError extends Error {
  constructor(status, msg) { super(msg); this.status = status; }
}

function arabicError(status, raw) {
  const m = String(raw || '');
  if (status === 400 && /API key not valid|API_KEY_INVALID/i.test(m)) return 'المفتاح مش صحيح — انسخه تاني من Google AI Studio';
  if (status === 403) return 'المفتاح مالوش صلاحية على Gemini API (اتأكد إنه من aistudio.google.com)';
  if (status === 429) return 'وصلت للحد المجاني لـ Gemini دلوقتي — استنى دقيقة وجرّب تاني';
  if (status >= 500) return 'سيرفر Gemini مشغول — جرّب تاني كمان شوية';
  return `Gemini رجّع خطأ (${status || 'شبكة'}): ${m.slice(0, 160)}`;
}

async function call(key, path, init = {}) {
  let res;
  try {
    res = await fetch(BASE + path, { ...init, headers: { 'x-goog-api-key': key, ...(init.body ? { 'Content-Type': 'application/json' } : {}) } });
  } catch (e) { throw new GeminiError(0, 'مفيش اتصال بالنت أو Gemini مش راضي يرد'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new GeminiError(res.status, arabicError(res.status, data?.error?.message));
  return data;
}

/** أحسن موديل Flash متاح للمفتاح ده (من غير lite/tts/live/image) */
export async function pickModel(key) {
  const data = await call(key, '/models?pageSize=200');
  const ok = (data.models || []).filter((m) => (m.supportedGenerationMethods || []).includes('generateContent'))
    .map((m) => m.name.replace(/^models\//, ''))
    .filter((id) => /^gemini-[\d.]+-flash(-preview[\w-]*)?$/.test(id) || /^gemini-[\d.]+-flash$/.test(id));
  const ver = (id) => parseFloat(id.match(/gemini-([\d.]+)/)?.[1] || '0');
  ok.sort((a, b) => ver(b) - ver(a) || (a.includes('preview') ? 1 : 0) - (b.includes('preview') ? 1 : 0));
  return ok[0] || FALLBACK_MODEL;
}

/**
 * @param {{key, model, prompt, system?, json?, search?, audio?: {data: base64, mime}, maxTokens?}} o
 * @returns {Promise<{text: string, truncated: boolean, searched: boolean}>}
 */
export async function generate(o) {
  const parts = [{ text: o.prompt }];
  if (o.audio) parts.push({ inline_data: { mime_type: o.audio.mime, data: o.audio.data } });
  const body = {
    contents: [{ role: 'user', parts }],
    generationConfig: { maxOutputTokens: o.maxTokens || 16000, ...(o.json ? { responseMimeType: 'application/json' } : {}) },
  };
  if (o.system) body.systemInstruction = { parts: [{ text: o.system }] };
  if (o.search) body.tools = [{ google_search: {} }];

  for (let attempt = 0; ; attempt++) {
    try {
      const data = await call(o.key, `/models/${encodeURIComponent(o.model)}:generateContent`, { method: 'POST', body: JSON.stringify(body) });
      const c = data.candidates?.[0];
      const text = (c?.content?.parts || []).filter((p) => p.text && !p.thought).map((p) => p.text).join('');
      if (!text) throw new GeminiError(200, 'Gemini رجّع رد فاضي' + (c?.finishReason ? ` (${c.finishReason})` : ''));
      return { text, truncated: c?.finishReason === 'MAX_TOKENS', searched: !!c?.groundingMetadata };
    } catch (e) {
      // الحد المجاني أو ضغط على السيرفر: نستنى ونحاول تاني (لحد ٣ مرات)
      if ((e.status === 429 || e.status >= 500) && attempt < 3) { await new Promise((r) => setTimeout(r, 15000 * (attempt + 1))); continue; }
      throw e;
    }
  }
}

/** تجربة المفتاح: بيرجع اسم الموديل اللي هيتستخدم */
export async function testKey(key) {
  const model = await pickModel(key);
  await generate({ key, model, prompt: 'رد بكلمة واحدة: تمام', maxTokens: 2000 });
  return model;
}
