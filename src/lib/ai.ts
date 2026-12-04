// Öğün metnini Google Gemini (ücretsiz katman) ile çözümler.
// Anahtar koda yazılmaz; kullanıcı Ayarlar'dan girer, sadece telefonda saklanır.
import type { Meal } from "./meal"; // sadece tip: testler bu dosyayı node ile doğrudan yüklüyor
import type { ParsedItem } from "./parse";

// Biri yoğunsa (503) ya da kotası dolduysa (429) sıradakine geçilir; hepsi ücretsiz katmanda
export const GEMINI_MODELS = ["gemini-3.5-flash-lite", "gemini-3.6-flash", "gemini-3.1-flash-lite"];
const URL = "https://generativelanguage.googleapis.com/v1beta/interactions";

const num = { type: "number" };
const SCHEMA = {
  type: "object",
  properties: {
    items: {
      type: "array",
      items: {
        type: "object",
        properties: { text: { type: "string" }, name: { type: "string" }, grams: num, kcal: num, protein: num, carbs: num, fat: num },
        required: ["text", "name", "grams", "kcal", "protein", "carbs", "fat"],
      },
    },
    // Kullanıcı öğünü söylediyse; söylemediyse boş
    meal: { type: "string", enum: ["kahvalti", "ogle", "aksam", "ara", ""] },
  },
  required: ["items"],
};

/** Fotoğraf ya da ses kaydı: base64 (önünde "data:" olmadan) */
export type Media = { type: "image" | "audio"; data: string; mime_type: string };

const SOURCE = {
  text: "Türkçe olarak ne yediğini yazdı",
  image: "yediklerinin fotoğrafını gönderdi; fotoğraftaki yemekleri ve porsiyonları tahmin et",
  audio: "ne yediğini Türkçe sesli söyledi; ses kaydını dinle",
};

const prompt = (meal: string, media?: Media) => `Sen bir diyetisyensin. Kullanıcı ${SOURCE[media?.type ?? "text"]}.
Her yemeği/içeceği ayrı bir öğe yap. Miktar yoksa Türkiye'deki ortalama porsiyonu varsay.
"tereyağlı", "ton balıklı", "cevizli" gibi içerikleri o yemeğin kalorisine kat.
Her öğe için: text = kullanıcının yazdığı/söylediği ilgili parça (fotoğrafta: gördüğün yemeğin kısa tarifi), name = kısa Türkçe yemek adı (içerikler dahil),
grams = tahmini toplam gram, kcal/protein/carbs/fat = o gramın TOPLAM değerleri (g cinsinden).
meal: kullanıcı öğünü AÇIKÇA söylediyse ("kahvaltıda", "öğle yemeği olarak", "akşam", "ara öğün") kahvalti/ogle/aksam/ara yaz. Söylemediyse MUTLAKA boş bırak; yemeğin türünden öğün tahmin etme.
Yemek değilse boş liste döndür.

${meal.trim() ? `Kullanıcının ${media ? "notu" : "yazdığı"}: ${JSON.stringify(meal)}` : ""}`;

// "ıspanak" → "Ispanak", "işkembe" → "İşkembe" (Türkçe i/ı)
const capitalize = (t: string) => (t[0] === "i" ? "İ" : t[0] === "ı" ? "I" : (t[0] ?? "").toUpperCase()) + t.slice(1);

/** API yanıtındaki JSON'u uygulamanın satırlarına çevirir; bozuk öğeleri atar */
export function toItems(json: unknown): ParsedItem[] {
  const items = (json as { items?: unknown[] })?.items;
  if (!Array.isArray(items)) throw new Error("Yapay zekâ beklenmeyen bir yanıt verdi.");
  return items.flatMap((x: any) => {
    const grams = Number(x?.grams);
    const vals = [x?.kcal, x?.protein, x?.carbs, x?.fat].map(Number);
    if (!(grams > 0) || vals.some((v) => !(v >= 0)) || typeof x.name !== "string") return [];
    const [kcal, protein, carbs, fat] = vals.map((v) => (v / grams) * 100); // 100 g'a çevir: gram değişince orantılı güncellensin
    return [{
      text: String(x.text ?? x.name),
      food: { name: capitalize(x.name.trim()), aliases: [], kcal, protein, carbs, fat, units: { porsiyon: grams } },
      alternatives: [],
      extras: [],
      quantity: grams,
      unit: "gram",
      grams: Math.round(grams),
    }];
  });
}

/** Interactions API yanıtından metni çıkarır */
export function outputText(res: any): string {
  if (typeof res?.output_text === "string") return res.output_text;
  if (Array.isArray(res?.outputs)) return res.outputs.map((o: any) => (o?.type === "text" ? o.text : "")).join(""); // eski revizyon
  return (res?.steps ?? [])
    .filter((s: any) => s?.type === "model_output")
    .flatMap((s: any) => s.content ?? [])
    .map((c: any) => (c?.type === "text" ? c.text : ""))
    .join("");
}

export type AiResult = { items: ParsedItem[]; meal: Meal | null };

export async function aiParseMeal(meal: string, apiKey: string, media?: Media): Promise<AiResult> {
  let lastError = new Error("Yapay zekâ yanıt vermedi.");
  // Yoğunluk anlık olur: hepsi meşgulse 2 sn bekleyip bir tur daha dene
  for (let round = 0; round < 2; round++) {
    if (round) await new Promise((r) => setTimeout(r, 2000));
    for (const model of GEMINI_MODELS) {
      try {
        return await callModel(model, meal, apiKey, media);
      } catch (e) {
        lastError = e as Error;
        if (!(e as { retry?: boolean }).retry) throw e; // anahtar hatası vb.: diğer modeli denemek boşuna
      }
    }
  }
  throw lastError;
}

async function callModel(model: string, meal: string, apiKey: string, media?: Media): Promise<AiResult> {
  const res = await fetch(URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
      // Google tarayıcıdan (web önizleme) bu başlığa CORS izni vermiyor; telefonda gönderilir
      ...(typeof document !== "undefined" ? {} : { "Api-Revision": "2026-05-20" }),
    },
    body: JSON.stringify({
      model,
      input: media ? [{ type: "text", text: prompt(meal, media) }, media] : prompt(meal),
      response_format: { type: "text", mime_type: "application/json", schema: SCHEMA },
    }),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const err = Array.isArray(body) ? body[0]?.error : body?.error; // Google hatayı bazen dizi içinde döndürüyor
    const msg = err?.status === "INVALID_ARGUMENT" && /api key/i.test(err.message) ? "API anahtarı geçersiz" : err?.message ?? `HTTP ${res.status}`;
    const retry = res.status === 429 || res.status >= 500 || res.status === 404; // yoğun / kota / model yok
    throw Object.assign(new Error(res.status === 429 ? "Ücretsiz kota doldu, sonra tekrar dene." : res.status >= 500 ? "Google şu an çok yoğun, birazdan tekrar dene." : msg), { retry });
  }
  const json = JSON.parse(outputText(body));
  const aiMeal = ["kahvalti", "ogle", "aksam", "ara"].includes(json?.meal) ? (json.meal as Meal) : null;
  return { items: toItems(json), meal: aiMeal };
}
