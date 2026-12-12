// بيشغّل أكواد غلط حقيقية على Pyodide (نفس اللي في التطبيق) ويتأكد إن تايكو بيشرح كل واحد بالرد الصح
// تشغيل: npm run dev:emulator (أو dev) ، وبعدين node tests/e2e-errors.mjs
import { chromium } from 'playwright-core';

const CASES = [
  ['colon', 'if x > 5\n    print(x)'],
  ['colon', 'def f(x)\n    return x'],
  ['eq-in-if', 'x = 5\nif x = 5:\n    print(x)'],
  ['never-closed', 'print("hi"'],
  ['unmatched', 'print("hi"))'],
  ['string-open', 'name = "Tyko\nprint(name)'],
  ['smart-quote', 'print(“hi”)'],
  ['smart-quote', 'print(1، 2)'],
  ['print-parens', 'print "hi"'],
  ['decimal', '1name = 5'],
  ['comma', 'print("a" "b" x)'],
  ['assign-literal', '5 = x'],
  ['return-outside', 'return 5'],
  ['break-outside', 'break'],
  ['indent-expected', 'if True:\nprint(1)'],
  ['indent-unexpected', 'x = 1\n    y = 2'],
  ['indent-mismatch', 'if True:\n        x = 1\n    y = 2'],
  ['name-bool', 'done = true'],
  ['name-quotes', 'print(hello)'],
  ['name', 'prnt("hi")'],
  ['name', 'x = 5\nprint(y)'],
  ['unbound', 'n = 0\ndef f():\n    n = n + 1\nf()'],
  ['concat-str', 'age = 5\nprint("age " + age)'],
  ['operand', 'print(5 + "3")'],
  ['mul-seq', 'print("3" * "2")'],
  ['not-callable', 'x = 2(3 + 4)'],
  ['not-callable', 'nums = [1, 2]\nprint(nums(0))'],
  ['missing-arg', 'def f(a, b):\n    return a\nf(1)'],
  ['too-many-args', 'class D:\n    def bark():\n        return 1\nD().bark()'],
  ['not-subscriptable', 'n = 5\nprint(n[0])'],
  ['not-subscriptable', 'x = [3, 1].sort()\nprint(x[0])'],
  ['str-assign', 's = "abc"\ns[0] = "z"'],
  ['no-len', 'print(len(5))'],
  ['indices', 'nums = [1, 2]\nprint(nums["a"])'],
  ['indices', 'nums = [1, 2, 3]\nprint(nums[3 / 2])'],
  ['iterable', 'for i in 5:\n    print(i)'],
  ['int-literal', 'int("abc")'],
  ['int-literal', 'int("3.5")'],
  ['float-literal', 'float("3,5")'],
  ['unpack', 'a, b = 1, 2, 3'],
  ['unpack', 'a, b, c = 1, 2'],
  ['not-in-list', '[1, 2].remove(5)'],
  ['index', 'nums = [1, 2, 3]\nprint(nums[3])'],
  ['index', 'print("abc"[5])'],
  ['key', 'd = {"a": 1}\nprint(d["b"])'],
  ['attr', 'nums = []\nnums.push(1)'],
  ['attr', 'x = [1].append(2)\nx.append(3)'],
  ['zero', 'print(1 / 0)'],
  ['recursion', 'def f(n):\n    return f(n + 1)\nf(0)'],
  ['module', 'import numpyy'],
  ['input', 'name = input("name? ")'],
  ['timeout', 'while True:\n    pass'],
];

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage();
await page.goto('http://localhost:5180/', { waitUntil: 'domcontentloaded', timeout: 90000 });
const results = await page.evaluate(async (cases) => {
  const { runCode, preloadPython } = await import('/src/lib/runner.js');
  const { explainError } = await import('/src/lib/pyErrors.js');
  await preloadPython();
  const out = [];
  for (const [want, code] of cases) {
    const r = await runCode(code, [], want === 'timeout' ? 2500 : 6000);
    const e = explainError(r.error, code);
    out.push({ want, got: e?.id, raw: r.error, title: e?.title, hasLine: e?.lineText != null });
  }
  return out;
}, CASES);

let bad = 0;
for (const r of results) {
  const ok = r.want === r.got;
  if (!ok) bad++;
  console.log(`${ok ? '✔' : '✖'} ${r.want.padEnd(18)} ${ok ? '' : `→ got ${r.got}  `}| ${r.raw}${ok ? '' : `\n     ${r.title}`}`);
}
console.log(`\n${results.length - bad}/${results.length} matched`);
await browser.close();
process.exit(bad ? 1 : 0);
