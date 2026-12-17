// Barkoddan ürün: Open Food Facts (ücretsiz, anahtarsız, topluluk veritabanı)

export type Product = {
  name: string;
  kcal: number; // 100 g başına
  protein: number;
  carbs: number;
  fat: number;
  serving: number | null; // paketteki porsiyon (g)
};

const num = (v: unknown) => (typeof v === "number" ? v : parseFloat(String(v ?? "").replace(",", "."))) || 0;

/** Open Food Facts cevabından ürün; kalori bilgisi yoksa null */
export function parseProduct(json: any): Product | null {
  const p = json?.product;
  if (json?.status !== 1 || !p) return null;
  const n = p.nutriments ?? {};
  // Bazı ürünlerde sadece kJ var: 1 kcal = 4,184 kJ
  const kcal = num(n["energy-kcal_100g"]) || num(n["energy_100g"]) / 4.184;
  if (!kcal) return null;
  const name = [p.brands?.split(",")[0]?.trim(), (p.product_name_tr || p.product_name || "").trim()].filter(Boolean).join(" ");
  const r1 = (x: number) => Math.round(x * 10) / 10;
  return {
    name: name || "Barkodlu ürün",
    kcal: Math.round(kcal),
    protein: r1(num(n.proteins_100g)),
    carbs: r1(num(n.carbohydrates_100g)),
    fat: r1(num(n.fat_100g)),
    serving: num(p.serving_quantity) || null,
  };
}

export async function fetchProduct(code: string): Promise<Product | null> {
  const fields = "product_name,product_name_tr,brands,nutriments,serving_quantity";
  const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${fields}`, {
    headers: { "User-Agent": "KaloriTakip/1.0 (Android)" }, // Open Food Facts uygulama adı istiyor
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Ürün veritabanına ulaşılamadı (${res.status})`);
  return parseProduct(await res.json());
}
