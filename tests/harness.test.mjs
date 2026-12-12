// اختبار الـ HARNESS بتاع الـ worker مباشرة على Pyodide في node: input + ملفات متعددة + turtle + خطوة بخطوة
import { readFileSync } from 'node:fs';
import { loadPyodide } from 'pyodide';

const src = readFileSync(new URL('../public/py-worker.js', import.meta.url), 'utf8');
const HARNESS = eval(src.slice(src.indexOf('`', src.indexOf('const HARNESS')), src.indexOf('`;', src.indexOf('const HARNESS')) + 1));
const py = await loadPyodide();
py.runPython(HARNESS);
const fn = py.globals.get('__pc_run');
const run = (code, tests = [], opts = {}) => JSON.parse(fn(code, JSON.stringify(tests), JSON.stringify(opts)));

let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) pass++; else { fail++; console.log('✗', name, extra ?? ''); } };

// 1) الامتحانات: input لسه مقفولة
let r = run('x = input()');
ok('exam input blocked', /RuntimeError: input\(\) مش مدعومة/.test(r.error), r.error);

// 2) الملعب: input بتاخد من stdin
r = run('n = input("اسمك؟ ")\nprint("أهلاً", n)\na = int(input())\nprint(a * 2)', [], { stdin: ['سارة', '21'] });
ok('stdin works', !r.error && r.stdout.includes('أهلاً سارة') && r.stdout.includes('42'), JSON.stringify(r));
r = run('a = input()\nb = input()', [], { stdin: ['1'] });
ok('stdin eof', /^EOFError: input\(\) طلبت قيمة.*\(سطر 2\)$/.test(r.error), r.error);
// input تفاعلي: البرنامج بيقف ويقول needInput، والبرومبت آخر حاجة في الـ stdout
r = run('print("hi")\nname = input("Enter the name: ")\nprint("Hello", name)', [], { stdin: [], interactive: true });
ok('interactive asks', r.needInput === true && !r.error && r.stdout === 'hi\nEnter the name: ', JSON.stringify(r));
r = run('print("hi")\nname = input("Enter the name: ")\nprint("Hello", name)', [], { stdin: ['Sara'], interactive: true });
ok('interactive continues', !r.needInput && r.stdout === 'hi\nEnter the name: Sara\nHello Sara\n', JSON.stringify(r));
r = run('try:\n    x = input("? ")\nexcept Exception:\n    print("caught")', [], { stdin: [], interactive: true });
ok('student except does not swallow', r.needInput === true && !r.stdout.includes('caught'), JSON.stringify(r));
const s1 = run('import random\nprint(random.randint(1, 1000000))\ninput()', [], { stdin: [], interactive: true, seed: 42 });
const s2 = run('import random\nprint(random.randint(1, 1000000))\ninput()', [], { stdin: [], interactive: true, seed: 42 });
ok('same seed = same random on replay', s1.stdout === s2.stdout, s1.stdout + ' / ' + s2.stdout);
r = run('x = input()');
ok('input blocked again after playground run', /RuntimeError/.test(r.error), r.error);

// 3) ملفات متعددة
r = run('import helpers\nprint(helpers.double(4))', [], { files: { 'helpers.py': 'def double(x):\n    return x * 2\n' } });
ok('import helper', !r.error && r.stdout.trim() === '8', JSON.stringify(r));
r = run('import helpers\nprint(helpers.double(4))', [], { files: { 'helpers.py': 'def double(x):\n    return x * 3\n' } });
ok('helper reloaded', !r.error && r.stdout.trim() === '12', JSON.stringify(r));
r = run('import helpers\nhelpers.boom()', [], { files: { 'helpers.py': 'def boom():\n    return 1 / 0\n' } });
ok('error in other file', r.error === 'ZeroDivisionError: division by zero (سطر 2 في helpers.py)', r.error);
r = run('import helpers', [], { files: { 'helpers.py': 'def f(:\n  pass\n' } });
ok('syntax error in other file', /^SyntaxError: .*\(سطر 1 في helpers\.py\)$/.test(r.error), r.error);
r = run('import helpers');
ok('old files removed', /ModuleNotFoundError/.test(r.error), r.error);
r = run('print(1)', [], { files: { '../evil.py': 'x', 'main.py': 'x' } });
ok('bad names ignored', !r.error, r.error);

// 4) turtle
r = run('import turtle\nt = turtle.Turtle()\nt.color("red")\nfor _ in range(4):\n    t.forward(100)\n    t.left(90)\nturtle.done()');
ok('turtle square', !r.error && r.turtle?.length === 4 && r.turtle[0][0] === 'line' && r.turtle[0][5] === 'red', JSON.stringify(r).slice(0, 300));
ok('turtle closes', Math.abs(r.turtle[3][3]) < 1e-6 && Math.abs(r.turtle[3][4]) < 1e-6, JSON.stringify(r.turtle?.[3]));
r = run('from turtle import *\nbgcolor("black")\nbegin_fill()\ncircle(50)\nend_fill()\npenup()\ngoto(0,-80)\nwrite("hi")\ndot(10, "yellow")');
const kinds = new Set((r.turtle || []).map((o) => o[0]));
ok('turtle module funcs', !r.error && ['bg', 'line', 'fill', 'text', 'dot'].every((k) => kinds.has(k)), r.error || [...kinds].join());
r = run('print(1)');
ok('no turtle key when unused', r.turtle === undefined);

// 5) خطوة بخطوة
r = run('def sq(x):\n    y = x * x\n    return y\ntotal = 0\nfor i in range(3):\n    total += sq(i)\nprint(total)', [], { trace: true });
ok('trace exists', !r.error && Array.isArray(r.trace) && r.trace.length > 5, JSON.stringify(r).slice(0, 300));
const last = r.trace.at(-1);
ok('trace last line', last.line === 7 && last.vars.total === '5', JSON.stringify(last));
ok('trace fn frames', r.trace.some((s) => s.fn === 'sq' && s.vars.x !== undefined), '');
ok('stdoutFull', r.stdoutFull === '5\n', JSON.stringify(r.stdoutFull));
r = run("class Dog:\n    def __init__(self, n):\n        self.n = n\nd = Dog('Rex')\nx = 1", [], { trace: true });
ok('object repr', r.trace.at(-1).vars.d === "Dog(n='Rex')", JSON.stringify(r.trace.at(-1)));
r = run('for i in range(1000):\n    pass', [], { trace: true });
ok('trace capped', r.trace.length === 400 && r.traceCut === true, r.trace?.length);

// 6) التيستات لسه شغالة
r = run('def add(a, b):\n    return a + b', [{ call: 'add(2, 3)', expected: '5' }, { call: 'add(1, 1)', expected: '3' }]);
ok('tests still work', r.passed === 1 && r.total === 2, JSON.stringify(r));

// 7) تحدي اليوم: كل إجابة «توقّع الناتج» صح، والكود المبدئي بيوقع، والحل بيعدّي
const { DAILY } = await import('../src/data/daily.js');
const SOL = {
  d02: 'def is_positive(n):\n    return n > 0',
  d04: 'def total(nums):\n    return sum(nums)',
  d06: 'def bigger(a, b):\n    return max(a, b)',
  d08: 'def count_a(text):\n    return text.count("a")',
  d10: 'def reverse(s):\n    return s[::-1]',
  d12: 'def grade(score):\n    if score >= 90:\n        return "A"\n    if score >= 75:\n        return "B"\n    return "C"',
  d14: 'def squares(n):\n    return [i * i for i in range(1, n + 1)]',
  d16: 'def first_word(s):\n    return s.split()[0]',
  d18: 'def only_positive(nums):\n    return [x for x in nums if x > 0]',
  d20: 'def fizz(n):\n    if n % 15 == 0:\n        return "FizzBuzz"\n    if n % 3 == 0:\n        return "Fizz"\n    if n % 5 == 0:\n        return "Buzz"\n    return str(n)',
};
for (const d of DAILY) {
  if (d.type === 'output') {
    r = run(d.code);
    ok('daily ' + d.id, !r.error && r.stdout.trim() === d.answer, JSON.stringify(r.stdout));
  } else {
    r = run(d.code, d.tests);
    ok('daily starter fails ' + d.id, r.passed < r.total, d.id);
    r = run(SOL[d.id], d.tests);
    ok('daily solution ' + d.id, r.passed === r.total && r.total > 1, JSON.stringify(r).slice(0, 200));
  }
}
ok('daily ids unique', new Set(DAILY.map((d) => d.id)).size === DAILY.length);

console.log(`harness: ${pass}/${pass + fail}`);
process.exit(fail ? 1 : 0);
