// 📅 تحدي اليوم — تحدي صغير كل يوم (بيتلف كل ٢١ يوم). كل الإجابات متجربة على Pyodide في tests/harness.test.mjs
// type 'output': توقّع الناتج · type 'write': اكتب الدالة لحد ما التيستات تعدّي
const W = (name, args) => `def ${name}(${args}):\n    # اكتب الكود هنا\n    pass\n`;

export const DAILY = [
  { id: 'd01', type: 'output', title: 'العدّاد', code: 'x = 5\nx += 3\nprint(x * 2)', answer: '16' },
  { id: 'd02', type: 'write', title: 'موجب ولا لأ؟', prompt: 'اكتب دالة is_positive(n) ترجع True لو الرقم أكبر من صفر، وFalse غير كده.', code: W('is_positive', 'n'),
    tests: [{ call: 'is_positive(5)', expected: 'True' }, { call: 'is_positive(-3)', expected: 'False' }, { call: 'is_positive(0)', expected: 'False' }] },
  { id: 'd03', type: 'output', title: 'أول وآخر حرف', code: 's = "Python"\nprint(s[0] + s[-1])', answer: 'Pn' },
  { id: 'd04', type: 'write', title: 'المجموع', prompt: 'اكتب دالة total(nums) ترجع مجموع الأرقام اللي في الـ list (ولو فاضية ترجع 0).', code: W('total', 'nums'),
    tests: [{ call: 'total([1, 2, 3])', expected: '6' }, { call: 'total([])', expected: '0' }, { call: 'total([10, -4])', expected: '6' }] },
  { id: 'd05', type: 'output', title: 'append', code: 'nums = [3, 1, 2]\nnums.append(5)\nprint(len(nums), nums[-1])', answer: '4 5' },
  { id: 'd06', type: 'write', title: 'الأكبر', prompt: 'اكتب دالة bigger(a, b) ترجع الرقم الأكبر فيهم.', code: W('bigger', 'a, b'),
    tests: [{ call: 'bigger(3, 9)', expected: '9' }, { call: 'bigger(10, 2)', expected: '10' }, { call: 'bigger(4, 4)', expected: '4' }] },
  { id: 'd07', type: 'output', title: 'مربعات', code: 'for i in range(3):\n    print(i * i)', answer: '0\n1\n4' },
  { id: 'd08', type: 'write', title: 'عدّ الـ a', prompt: 'اكتب دالة count_a(text) ترجع عدد مرات حرف "a" في الكلمة.', code: W('count_a', 'text'),
    tests: [{ call: 'count_a("banana")', expected: '3' }, { call: 'count_a("hello")', expected: '0' }] },
  { id: 'd09', type: 'output', title: 'القاموس', code: 'd = {"a": 1, "b": 2}\nd["c"] = 3\nprint(sum(d.values()))', answer: '6' },
  { id: 'd10', type: 'write', title: 'اقلب الكلمة', prompt: 'اكتب دالة reverse(s) ترجع الكلمة مقلوبة.', code: W('reverse', 's'),
    tests: [{ call: 'reverse("abc")', expected: '"cba"' }, { call: 'reverse("")', expected: '""' }, { call: 'reverse("Tyko")', expected: '"okyT"' }] },
  { id: 'd11', type: 'output', title: 'القسمة', code: 'print(7 // 2, 7 % 2)', answer: '3 1' },
  { id: 'd12', type: 'write', title: 'التقدير', prompt: 'اكتب دالة grade(score) ترجع "A" لو 90 أو أكتر، و"B" لو 75 أو أكتر، وغير كده "C".', code: W('grade', 'score'),
    tests: [{ call: 'grade(95)', expected: '"A"' }, { call: 'grade(90)', expected: '"A"' }, { call: 'grade(80)', expected: '"B"' }, { call: 'grade(50)', expected: '"C"' }] },
  { id: 'd13', type: 'output', title: 'نفس الـ list', code: 'x = [1, 2, 3]\ny = x\ny.append(4)\nprint(x)', answer: '[1, 2, 3, 4]' },
  { id: 'd14', type: 'write', title: 'المربعات', prompt: 'اكتب دالة squares(n) ترجع list فيها مربعات الأرقام من 1 لحد n.', code: W('squares', 'n'),
    tests: [{ call: 'squares(3)', expected: '[1, 4, 9]' }, { call: 'squares(0)', expected: '[]' }] },
  { id: 'd15', type: 'output', title: 'ضرب الكلام', code: 'print("ha" * 3)', answer: 'hahaha' },
  { id: 'd16', type: 'write', title: 'أول كلمة', prompt: 'اكتب دالة first_word(s) ترجع أول كلمة في الجملة.', code: W('first_word', 's'),
    tests: [{ call: 'first_word("hello world")', expected: '"hello"' }, { call: 'first_word("python")', expected: '"python"' }] },
  { id: 'd17', type: 'output', title: 'قيمة افتراضية', code: 'def f(a, b=2):\n    return a * b\n\nprint(f(3), f(3, 3))', answer: '6 9' },
  { id: 'd18', type: 'write', title: 'الموجب بس', prompt: 'اكتب دالة only_positive(nums) ترجع list فيها الأرقام الأكبر من صفر بس.', code: W('only_positive', 'nums'),
    tests: [{ call: 'only_positive([-1, 2, 0, 5])', expected: '[2, 5]' }, { call: 'only_positive([-3])', expected: '[]' }] },
  { id: 'd19', type: 'output', title: 'صح ولا غلط؟', code: 'print(len("مرحبا"), bool(""), bool("0"))', answer: '5 False True' },
  { id: 'd20', type: 'write', title: 'FizzBuzz', prompt: 'اكتب دالة fizz(n): ترجع "FizzBuzz" لو بيقبل القسمة على 3 و5، و"Fizz" لو على 3 بس، و"Buzz" لو على 5 بس، وغير كده الرقم كـ string.', code: W('fizz', 'n'),
    tests: [{ call: 'fizz(9)', expected: '"Fizz"' }, { call: 'fizz(10)', expected: '"Buzz"' }, { call: 'fizz(30)', expected: '"FizzBuzz"' }, { call: 'fizz(7)', expected: '"7"' }] },
  { id: 'd21', type: 'output', title: 'while', code: 'count = 0\nwhile count < 10:\n    count += 3\nprint(count)', answer: '12' },
];

// اليوم بتوقيت الجهاز (مصر) كـ YYYY-MM-DD
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayNum = (d = new Date()) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
export const todaysDaily = (d = new Date()) => DAILY[dayNum(d) % DAILY.length];
export const yesterdayKey = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dayKey(d); };

// السلسلة اللي تتعرض: لو آخر حل النهارده أو امبارح لسه ماشية، غير كده صفر
export function dailyStreak(daily) {
  if (!daily?.last) return 0;
  return daily.last === dayKey() || daily.last === yesterdayKey() ? daily.streak || 0 : 0;
}

// بعد ما يحل تحدي النهارده
export function nextDaily(daily) {
  const today = dayKey();
  if (daily?.last === today) return null; // اتحسب خلاص
  const streak = daily?.last === yesterdayKey() ? (daily.streak || 0) + 1 : 1;
  const done = Object.fromEntries(Object.entries({ ...(daily?.done || {}), [today]: Date.now() }).sort().slice(-60));
  return { last: today, streak, best: Math.max(streak, daily?.best || 0), done };
}
