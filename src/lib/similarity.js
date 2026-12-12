// 🕵️ كشف تشابه أكواد الطلاب — مقاوم لتغيير أسماء المتغيرات والمسافات والكومنتات.
// بنحوّل الكود لـ tokens، أي اسم متغير بيبقى «ID»، وبعدين نقارن مجموعات الـ 5-grams (Jaccard).
const KW = new Set(('False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield '
  + 'print len range int str float list dict set tuple sum max min sorted abs round input enumerate zip append split join').split(' '));

export function tokens(code = '') {
  const out = [];
  const src = String(code).replace(/#[^\n]*/g, ''); // الكومنتات
  const re = /("""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|([A-Za-z_]\w*)|(\d+(?:\.\d+)?)|(==|!=|<=|>=|\/\/|\*\*|[-+*/%<>=()[\]{}:,.])/g;
  let m;
  while ((m = re.exec(src))) {
    if (m[1]) out.push('STR');
    else if (m[2]) out.push(KW.has(m[2]) ? m[2] : 'ID');
    else if (m[3]) out.push('NUM');
    else out.push(m[4]);
  }
  return out;
}

const grams = (t, k = 5) => {
  const s = new Set();
  for (let i = 0; i + k <= t.length; i++) s.add(t.slice(i, i + k).join(' '));
  return s;
};

export function similarity(a, b) {
  const ga = grams(tokens(a)), gb = grams(tokens(b));
  if (!ga.size || !gb.size) return 0;
  let inter = 0;
  for (const g of ga) if (gb.has(g)) inter++;
  return inter / (ga.size + gb.size - inter);
}

// entries: [{ who, code }] → أزواج متشابهة. بنتجاهل الأكواد القصيرة (أي حل لسؤال سهل هيبقى شبه التاني)
// وبنتجاهل اللي شبه الكود المبدئي أو الحل النموذجي (يعني الكل كتب نفس الحل الطبيعي)
export function similarPairs(entries, { threshold = 0.8, minTokens = 25, starter = '', model = '' } = {}) {
  const ok = entries.filter((e) => tokens(e.code).length >= minTokens && similarity(e.code, starter) < 0.9);
  const pairs = [];
  for (let i = 0; i < ok.length; i++) {
    for (let j = i + 1; j < ok.length; j++) {
      const score = similarity(ok[i].code, ok[j].code);
      if (score < threshold) continue;
      // لو الاتنين شبه الحل النموذجي جداً، غالباً ده الحل الوحيد المنطقي — مش غش
      if (model && similarity(ok[i].code, model) >= 0.9 && similarity(ok[j].code, model) >= 0.9) continue;
      pairs.push({ a: ok[i], b: ok[j], score });
    }
  }
  return pairs.sort((x, y) => y.score - x.score);
}
