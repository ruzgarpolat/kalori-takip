// "1 porsiyon pilav, çeyrek avuç fındık" gibi bir metni yemeklere ve gramlara ayırır.
// Tamamen cihazda çalışır; internet veya yapay zekâ kullanmaz.

export type Food = {
  name: string;
  aliases: string[];
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  units: Record<string, number>;
  groups?: string[]; // tarifteki malzeme grupları (çift saymayı önlemek için)
};

/** "salçalı", "cevizli" gibi sıfatlar: 100 g yemeğe eklenen besin değerleri */
export type Modifier = {
  word: string;
  key: string;
  group: string | null;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
};

export type ParsedItem = {
  text: string; // kullanıcının yazdığı parça
  food: Food | null; // tanınamadıysa null
  alternatives: Food[]; // "bunu mu demek istedin?"
  extras: Modifier[]; // yemeğe eklenen sıfatlar
  quantity: number;
  unit: string | null; // ör. "porsiyon", "yemek kaşığı", "gram"
  grams: number;
};

/** Küçük harf + Türkçe karakterleri sadeleştir: "Çiğ Köfte" → "cig kofte" */
export function fold(s: string): string {
  return s
    .replace(/İ/g, "i")
    .replace(/I/g, "ı")
    .toLowerCase()
    .replace(/[ıîï]/g, "i")
    .replace(/ş/g, "s")
    .replace(/ğ/g, "g")
    .replace(/[üû]/g, "u")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/â/g, "a")
    .replace(/[^a-z0-9./\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const NUMBER_WORDS: Record<string, number> = {
  yarim: 0.5, ceyrek: 0.25, bir: 1, iki: 2, uc: 3, dort: 4, bes: 5,
  alti: 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10, birkac: 2, biraz: 0.5, az: 0.5,
};

// [eşleşecek kelime kalıpları, birim adı]; uzun kalıplar önce denenir
const UNIT_PATTERNS: [RegExp[], string][] = [
  [[/^yemek$/, /^kas/], "yemek kaşığı"],
  [[/^tatli$/, /^kas/], "tatlı kaşığı"],
  [[/^cay$/, /^kas/], "çay kaşığı"],
  [[/^su$/, /^barda/], "bardak"],
  [[/^cay$/, /^barda/], "çay bardağı"],
  [[/^porsiyon/], "porsiyon"],
  [[/^kase/], "kase"],
  [[/^tabak/], "tabak"],
  [[/^(adet|tane)/], "adet"],
  [[/^dilim/], "dilim"],
  [[/^avuc/], "avuç"],
  [[/^barda/], "bardak"],
  [[/^fincan/], "fincan"],
  [[/^kupa/], "kupa"],
  [[/^kutu/], "kutu"],
  [[/^sise/], "şişe"],
  [[/^salkim/], "salkım"],
  [[/^kare/], "kare"],
  [[/^topu?$/], "top"],
  [[/^kulah/], "külah"],
  [[/^paket/], "paket"],
  [[/^kibrit/], "kibrit"],
  [[/^tava/], "tava"],
  [[/^yaprak/], "yaprak"],
  [[/^kadeh/], "kadeh"],
  [[/^tek$/], "tek"],
  [[/^duble/], "duble"],
  [[/^kup$/], "küp"],
  [[/^kasik/], "yemek kaşığı"],
  [[/^yk$/], "yemek kaşığı"],
  [[/^tk$/], "tatlı kaşığı"],
  [[/^ck$/], "çay kaşığı"],
  [[/^(g|gr|gram)$/], "gram"],
  [[/^ml$/], "gram"],
  [[/^(kg|kilo)$/], "kg"],
  [[/^(l|lt|litre)$/], "kg"],
];

// Yemeğin kendi birimi yoksa kullanılan ortalama gramlar
const GENERIC_GRAMS: Record<string, number> = {
  kase: 200, tabak: 300, bardak: 200, "çay bardağı": 100, fincan: 70, kupa: 250,
  kutu: 330, şişe: 500, avuç: 30, dilim: 30, "yemek kaşığı": 15, "tatlı kaşığı": 10,
  "çay kaşığı": 5, paket: 40, kadeh: 150, top: 50,
};

const FILLER = new Set([
  "yedim", "ictim", "yemistim", "icmistim", "aldim", "yiyorum", "iciyorum",
  "de", "da", "ayrica", "bir de", "kadar", "civari", "falan", "ve",
]);

function parseNumber(token: string): number | null {
  if (/^\d+(\.\d+)?$/.test(token)) return parseFloat(token);
  const frac = token.match(/^(\d+)\/(\d+)$/);
  if (frac && Number(frac[2]) > 0) return Number(frac[1]) / Number(frac[2]);
  return NUMBER_WORDS[token] ?? null;
}

/** Birim yazılmadığında kullanılan birimin adı */
export function defaultUnit(food: Food): string {
  return food.units.adet != null ? "adet" : food.units.porsiyon != null ? "porsiyon" : (Object.keys(food.units)[0] ?? "porsiyon");
}

/** Bir yemeğin varsayılan bir birimlik gramı: adet > porsiyon > ilk birim > 100 g */
export function defaultGrams(food: Food): number {
  return food.units.adet ?? food.units.porsiyon ?? Object.values(food.units)[0] ?? 100;
}

export function gramsFor(food: Food, unit: string | null, quantity: number): number {
  let perUnit: number;
  if (unit === "gram") perUnit = 1;
  else if (unit === "kg") perUnit = 1000;
  else if (unit && food.units[unit] != null) perUnit = food.units[unit];
  else if (unit && unit !== "porsiyon" && GENERIC_GRAMS[unit] != null) perUnit = GENERIC_GRAMS[unit];
  else perUnit = unit === "porsiyon" ? (food.units.porsiyon ?? defaultGrams(food)) : defaultGrams(food);
  return Math.round(perUnit * quantity);
}

function levenshtein(a: string, b: string): number {
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return prev[b.length];
}

// "pilavı" ~ "pilav", "kofte" ~ "koftesi": biri diğerinin başı ya da 1 harf farklı
const tokenMatch = (a: string, b: string) =>
  a === b ||
  (Math.min(a.length, b.length) >= 3 && (a.startsWith(b) || b.startsWith(a))) ||
  (a.length >= 4 && levenshtein(a, b) <= 1);

function score(query: string, name: string): number {
  if (query === name) return 100;
  const q = query.split(" ");
  const n = name.split(" ");
  const qMatched = q.every((t) => n.some((u) => tokenMatch(t, u)));
  const nMatched = n.every((u) => q.some((t) => tokenMatch(t, u)));
  if (qMatched && nMatched) return 90;
  if (qMatched) return 70 - 5 * (n.length - q.length);
  const dist = levenshtein(query, name);
  if (dist <= Math.max(1, Math.floor(query.length / 5))) return 60 - 10 * dist;
  // Kısmi: "annemin gözlemesi" → gözleme. Sadece öneri olur, otomatik seçilmez.
  const partial = q.filter((t) => !GENERIC_WORDS.has(t) && n.some((u) => tokenMatch(t, u))).length;
  return partial ? 10 + Math.round((20 * partial) / q.length) : 0;
}

// Kısmi eşleşmede tek başına anlam taşımayan kelimeler
const GENERIC_WORDS = new Set(["yemek", "yemegi", "sade", "haslanmis", "taze", "kuru", "et", "etli"]);
const CONFIDENT = 40;

function rankFoods(query: string, foods: Food[]) {
  const q = fold(query);
  if (!q) return [];
  return foods
    .map((food) => ({
      food,
      s: Math.max(...[food.name, ...food.aliases].map((n) => score(q, fold(n)))),
    }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.food.name.length - b.food.name.length);
}

/** Arama: en iyi eşleşmeler (en iyisi başta) */
export function searchFoods(query: string, foods: Food[], limit = 5): Food[] {
  return rankFoods(query, foods)
    .slice(0, limit)
    .map((x) => x.food);
}

type Tok = { raw: string; f: string };
type Qty = { quantity: number; unit: string | null; raw: string[] };
type Part = { raw: string[]; food: Food | null; alternatives: Food[]; extras: Modifier[]; qty?: Qty; qtyFirst?: boolean };

/** Yemeğin 100 g değeri + sıfatların eklediği değerler */
export function per100(food: Food, extras: Modifier[] = []) {
  return extras.reduce(
    (a, m) => ({ kcal: a.kcal + m.kcal, protein: a.protein + m.protein, carbs: a.carbs + m.carbs, fat: a.fat + m.fat }),
    { kcal: food.kcal, protein: food.protein, carbs: food.carbs, fat: food.fat },
  );
}

/** Yemeğe katılan kelimelerden sıfatları bulur; tarifte aynı gruptan malzeme varsa eklemez */
function extrasFor(food: Food, words: string[], modifiers: Modifier[]): Modifier[] {
  const found = modifiers.filter((m) => words.some((w) => w === m.key || (w.length >= 5 && levenshtein(w, m.key) <= 1)));
  return found.filter((m, i) => !(m.group && food.groups?.includes(m.group)) && found.indexOf(m) === i);
}

/** i. kelimeden başlayan miktar + birim grubunu okur: "1 kase", "bir buçuk porsiyon", "100g", "az" */
function readQuantity(toks: Tok[], i: number): { qty: Qty; next: number } | null {
  const glued = toks[i].f.match(/^(\d+(?:\.\d+)?)(g|gr|gram|ml|kg)$/);
  if (glued) {
    return { qty: { quantity: parseFloat(glued[1]), unit: glued[2] === "kg" ? "kg" : "gram", raw: [toks[i].raw] }, next: i + 1 };
  }
  let n = parseNumber(toks[i].f);
  if (n === null) return null;
  const raw = [toks[i].raw];
  let j = i + 1;
  if (toks[j]?.f === "bucuk") {
    n += 0.5;
    raw.push(toks[j++].raw);
  }
  // Birim sadece miktarın hemen ardından gelirse sayılır ("yaprak sarma" gibi adlar bozulmasın)
  let unit: string | null = null;
  for (const [patterns, name] of UNIT_PATTERNS) {
    if (patterns.every((p, k) => toks[j + k] !== undefined && p.test(toks[j + k].f))) {
      unit = name;
      raw.push(...toks.slice(j, j + patterns.length).map((t) => t.raw));
      j += patterns.length;
      break;
    }
  }
  return { qty: { quantity: n, unit, raw }, next: j };
}

// "cevizli", "salçalı": arkasından başka kelime geliyorsa yemek değil, sıfattır
const isAdjective = (t: string) => t.length > 4 && /l[iu]$/.test(t);

/**
 * Miktarsız bir kelime dizisini yemeklere böler: "pilav cacık" → Pilav + Cacık,
 * "salçalı bulgur pilavı" → Bulgur pilavı (sıfat yemeğe katılır).
 */
function splitRun(toks: Tok[], foods: Food[], modifiers: Modifier[]): Part[] {
  const n = toks.length;
  type Best = { v: number; spans: { start: number; end: number; food: Food; alternatives: Food[] }[] };
  const best: Best[] = [{ v: 0, spans: [] }];
  for (let j = 1; j <= n; j++) {
    let cand = best[j - 1]; // j-1. kelimeyi atla (sıfat/dolgu olarak yemeğe katılır)
    for (let i = Math.max(0, j - 4); i < j; i++) {
      const span = toks.slice(i, j).map((t) => t.f);
      if (span.every((t) => GENERIC_WORDS.has(t))) continue;
      if (span.length === 1 && j < n && isAdjective(span[0])) continue;
      const ranked = rankFoods(span.join(" "), foods);
      if (!ranked[0] || ranked[0].s < 60) continue;
      // Uzun eşleşme kısa parçalardan iyidir: "bulgur pilavı" tek yemek, "bulgur" + "pilavı" değil
      const v = best[i].v + (j - i) * (j - i) * 100 + ranked[0].s;
      if (v > cand.v) {
        const alternatives = ranked.slice(1, 4).map((x) => x.food);
        cand = { v, spans: [...best[i].spans, { start: i, end: j, food: ranked[0].food, alternatives }] };
      }
    }
    best[j] = cand;
  }

  const spans = best[n].spans;
  if (spans.length === 0) {
    // Hiç net eşleşme yok: tüm metni tek yemek say, en yakınları öner
    const ranked = rankFoods(toks.map((t) => t.f).join(" "), foods).slice(0, 4);
    const food = ranked[0] && ranked[0].s >= CONFIDENT ? ranked[0].food : null;
    const alternatives = ranked.map((x) => x.food).filter((f) => f !== food);
    return [{ raw: toks.map((t) => t.raw), food, alternatives, extras: [] }];
  }
  // Eşleşmeyen kelimeler (sıfatlar) gösterim için bir sonraki yemeğe, sondakiler sonuncuya eklenir
  return spans.map((sp, k) => {
    const from = k === 0 ? 0 : spans[k - 1].end;
    const to = k === spans.length - 1 ? n : sp.end;
    const absorbed = toks.slice(from, to).filter((_, i) => from + i < sp.start || from + i >= sp.end);
    return {
      raw: toks.slice(from, to).map((t) => t.raw),
      food: sp.food,
      alternatives: sp.alternatives,
      extras: extrasFor(sp.food, absorbed.map((t) => t.f), modifiers),
    };
  });
}

function parseSegment(text: string, foods: Food[], modifiers: Modifier[]): ParsedItem[] {
  const toks = text
    .split(/\s+/)
    .map((raw) => ({ raw, f: fold(raw) }))
    .filter((t) => t.f && !FILLER.has(t.f));

  // Metni miktar grupları ve aradaki kelime dizileri olarak sırala
  const seq: (Part | Qty)[] = [];
  let run: Tok[] = [];
  for (let i = 0; i < toks.length; ) {
    const q = readQuantity(toks, i);
    if (!q) {
      run.push(toks[i++]);
      continue;
    }
    if (run.length) seq.push(...splitRun(run, foods, modifiers));
    run = [];
    seq.push(q.qty);
    i = q.next;
  }
  if (run.length) seq.push(...splitRun(run, foods, modifiers));

  // Miktarları yemeklere bağla. Metin yemekle başlıyorsa "pilav 1 porsiyon" düzeni:
  // miktar öncekine gider; önceki doluysa ya da yoksa sonrakine ("3 adet baklava").
  const isPart = (e: Part | Qty | undefined): e is Part => !!e && "food" in e;
  const postfix = isPart(seq[0]);
  seq.forEach((e, i) => {
    if (isPart(e)) return;
    const prev = seq[i - 1];
    const next = seq[i + 1];
    const prevFree = isPart(prev) && !prev.qty;
    const nextFree = isPart(next) && !next.qty;
    if (prevFree && (postfix || !nextFree)) prev.qty = e;
    else if (nextFree) Object.assign(next, { qty: e, qtyFirst: true });
  });

  return seq.filter(isPart).map((p) => {
    const quantity = p.qty?.quantity ?? 1;
    const unit = p.qty?.unit ?? null;
    const words = p.qtyFirst ? [...p.qty!.raw, ...p.raw] : [...p.raw, ...(p.qty?.raw ?? [])];
    return {
      text: words.join(" "),
      food: p.food,
      alternatives: p.alternatives,
      extras: p.extras,
      quantity,
      unit,
      grams: p.food ? gramsFor(p.food, unit, quantity) : 0,
    };
  });
}

/** Metni virgül, satır, "ve", "ile" gibi ayraçlardan böler ve her parçayı çözümler. */
export function parseMeal(text: string, foods: Food[], modifiers: Modifier[] = []): ParsedItem[] {
  return text
    .replace(/(\d),(\d)/g, "$1.$2") // "1,5" ondalık sayıdır, ayraç değil
    .split(/[,;\n+]|\s(?:ve|ile|bir de|sonra|ayrıca|ayrica)\s/i)
    .flatMap((part) => parseSegment(part, foods, modifiers));
}
