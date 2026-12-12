// محتوى الألعاب: «تحدّى تايكو» (صلّح الباج) و«غرفة الهروب».
// كل حاجة هنا اتجرّبت على Pyodide: الكود البايظ بيوقع في التيستات، والـ fixed بيعدّيها (tests/e2e-games.mjs).

// ───────── 🐞 تحدّى تايكو ─────────
// tyko = تايكو بيحكي عمل إيه · hint = تلميح · lesson = الدرس بعد ما يحلها · fixed = الحل (بيظهر بعد ٣ محاولات)
export const BUGS = [
  {
    id: 'b-add', title: 'آلة الجمع', level: 1,
    tyko: 'عملت دالة بتجمع رقمين… بس الآلة الحاسبة بتاعتي بتقول نتايج غريبة 🤔',
    code: 'def add(a, b):\n    return a - b\n',
    tests: [{ call: 'add(2, 3)', expected: '5' }, { call: 'add(10, -4)', expected: '6' }],
    hint: 'بص على العلامة اللي بين a و b.',
    lesson: 'الكود بيعمل اللي إنت كاتبه بالظبط، مش اللي إنت قاصده. أول حاجة تتأكد منها دايماً: العمليات نفسها.',
    fixed: 'def add(a, b):\n    return a + b\n',
  },
  {
    id: 'b-even', title: 'زوجي ولا فردي', level: 1,
    tyko: 'الدالة دي المفروض تقول True لو الرقم زوجي… بس بتقول العكس خالص 🙃',
    code: 'def is_even(n):\n    return n % 2 == 1\n',
    tests: [{ call: 'is_even(4)', expected: 'True' }, { call: 'is_even(7)', expected: 'False' }],
    hint: 'الرقم الزوجي باقي قسمته على 2 بيساوي كام؟',
    lesson: 'n % 2 هو باقي القسمة على 2: لو 0 يبقى زوجي، لو 1 يبقى فردي.',
    fixed: 'def is_even(n):\n    return n % 2 == 0\n',
  },
  {
    id: 'b-greet', title: 'تحية لازقة', level: 1,
    tyko: 'عاوز أسلّم على الناس بأسمائهم، بس الكلام طالع لازق في بعضه 😅',
    code: 'def greet(name):\n    return "Hello" + name\n',
    tests: [{ call: 'greet("Sara")', expected: '"Hello Sara"' }, { call: 'greet("Tyko")', expected: '"Hello Tyko"' }],
    hint: 'لما بتلزق نصين بـ +، بايثون مش بتحط مسافة لوحدها.',
    lesson: 'الـ + بين النصوص بتلزقهم زي ما هم. المسافة حرف زي أي حرف، لازم تكتبها بإيدك.',
    fixed: 'def greet(name):\n    return "Hello " + name\n',
  },
  {
    id: 'b-sum', title: 'المجموع الطمّاع', level: 2,
    tyko: 'بجمع أرقام اللستة… بس المجموع دايماً زيادة واحد! مين سرق الواحد ده؟ 🕵️',
    code: 'def total(nums):\n    s = 1\n    for x in nums:\n        s += x\n    return s\n',
    tests: [{ call: 'total([1, 2, 3])', expected: '6' }, { call: 'total([])', expected: '0' }],
    hint: 'المجموع بيبدأ من كام قبل ما تجمع أي حاجة؟',
    lesson: 'المتغير اللي بتجمّع فيه لازم يبدأ من 0. (ولو بتضرب، يبدأ من 1).',
    fixed: 'def total(nums):\n    s = 0\n    for x in nums:\n        s += x\n    return s\n',
  },
  {
    id: 'b-range', title: 'العدّاد الناقص', level: 2,
    tyko: 'عاوز لستة من 1 لحد n… بس آخر رقم دايماً بيهرب 🏃',
    code: 'def count_up(n):\n    return list(range(1, n))\n',
    tests: [{ call: 'count_up(3)', expected: '[1, 2, 3]' }, { call: 'count_up(1)', expected: '[1]' }],
    hint: 'range(1, n) بتقف عند n ولا قبلها؟',
    lesson: 'range(a, b) بتبدأ من a وتقف قبل b. عشان تاخد b نفسه اكتب range(a, b + 1).',
    fixed: 'def count_up(n):\n    return list(range(1, n + 1))\n',
  },
  {
    id: 'b-last', title: 'آخر واحد في الطابور', level: 2,
    tyko: 'بحاول أجيب آخر عنصر في اللستة… والكود بيضرب error 💥',
    code: 'def last(items):\n    return items[len(items)]\n',
    tests: [{ call: 'last([4, 5, 6])', expected: '6' }, { call: 'last(["a"])', expected: '"a"' }],
    hint: 'لو اللستة فيها 3 عناصر، الـ index بتاعهم إيه بالظبط؟',
    lesson: 'الـ index بيبدأ من 0، فآخر عنصر index بتاعه len - 1. وأسهل طريقة: items[-1].',
    fixed: 'def last(items):\n    return items[-1]\n',
  },
  {
    id: 'b-max', title: 'أكبر رقم… تقريباً', level: 3,
    tyko: 'الدالة بتجيب أكبر رقم وشغالة حلو… لحد ما جربتها على أرقام بالسالب 🥶',
    code: 'def biggest(nums):\n    best = 0\n    for x in nums:\n        if x > best:\n            best = x\n    return best\n',
    tests: [{ call: 'biggest([3, 9, 2])', expected: '9' }, { call: 'biggest([-5, -2, -9])', expected: '-2' }],
    hint: 'لو كل الأرقام سالبة، هل فيه رقم أكبر من best = 0؟',
    lesson: 'متبدأش بقيمة من دماغك. ابدأ بأول عنصر في اللستة: best = nums[0].',
    fixed: 'def biggest(nums):\n    best = nums[0]\n    for x in nums:\n        if x > best:\n            best = x\n    return best\n',
  },
  {
    id: 'b-vowels', title: 'عدّاد الحروف المستعجل', level: 3,
    tyko: 'بعدّ الحروف المتحركة في الكلمة… بس العدّاد بيخلص بدري أوي ⏱️',
    code: 'def count_vowels(word):\n    c = 0\n    for ch in word:\n        if ch in "aeiou":\n            c += 1\n        return c\n',
    tests: [{ call: 'count_vowels("banana")', expected: '3' }, { call: 'count_vowels("sky")', expected: '0' }],
    hint: 'الـ return موجودة جوه الـ loop ولا بعده؟ بص على المسافات.',
    lesson: 'return بتخرّج من الدالة فوراً. لو جوه الـ loop، الـ loop هيلف مرة واحدة بس.',
    fixed: 'def count_vowels(word):\n    c = 0\n    for ch in word:\n        if ch in "aeiou":\n            c += 1\n    return c\n',
  },
  {
    id: 'b-age', title: 'عيد ميلاد تايكو', level: 3,
    tyko: 'السن جاي من الفورم كنص، وعاوز أعرف السن السنة الجاية… بايثون زعلانة مني 😤',
    code: 'def next_age(age_text):\n    return age_text + 1\n',
    tests: [{ call: 'next_age("15")', expected: '16' }, { call: 'next_age("9")', expected: '10' }],
    hint: '"15" نص مش رقم. إزاي تحوّل النص لرقم؟',
    lesson: 'اللي جاي من input أو فورم بيبقى نص. حوّله بـ int() قبل ما تعمل عليه حسابات.',
    fixed: 'def next_age(age_text):\n    return int(age_text) + 1\n',
  },
  {
    id: 'b-count', title: 'عدّاد الكلمات', level: 4,
    tyko: 'بعدّ كل كلمة اتكررت كام مرة في dict… والكود بيقع من أول كلمة 🫠',
    code: 'def count_words(words):\n    counts = {}\n    for w in words:\n        counts[w] += 1\n    return counts\n',
    tests: [{ call: 'count_words(["a", "b", "a"])', expected: '{"a": 2, "b": 1}' }, { call: 'count_words([])', expected: '{}' }],
    hint: 'أول مرة تشوف الكلمة، هي موجودة في الـ dict أصلاً؟',
    lesson: 'مينفعش تزوّد على key مش موجود. استخدم counts.get(w, 0) + 1 أو اتأكد بـ if w in counts.',
    fixed: 'def count_words(words):\n    counts = {}\n    for w in words:\n        counts[w] = counts.get(w, 0) + 1\n    return counts\n',
  },
];

// ───────── 🚪 غرفة الهروب ─────────
// كل قفل بيدّي رقم. اجمع الأرقام بالترتيب وافتح باب الخروج.
// output = توقّع اللي هيتطبع · fix = صلّح الكود لحد ما التيستات تعدّي
export const ROOMS = [
  {
    id: 'lab', title: 'معمل تايكو', emoji: '🧪',
    intro: 'تايكو قفل عليك المعمل بالغلط 😬 الباب محتاج كود من ٤ أرقام. كل قفل في الأوضة بيخبّي رقم منهم.',
    locks: [
      { id: 'l1', name: 'الدرج', type: 'output', code: 'x = 3\nx = x * 2 + 1\nprint(x)', answer: '7', digit: 7 },
      { id: 'l2', name: 'الشنطة', type: 'output', code: 'word = "python"\nprint(len(word) - 2)', answer: '4', digit: 4 },
      {
        id: 'l3', name: 'الخزنة', type: 'fix', digit: 2,
        text: 'الخزنة بتفتح لما الدالة ترجّع "open" للكود 42… بس فيها غلطة.',
        code: 'def open_door(code):\n    if code = 42:\n        return "open"\n    return "locked"\n',
        tests: [{ call: 'open_door(42)', expected: '"open"' }, { call: 'open_door(7)', expected: '"locked"' }],
        fixed: 'def open_door(code):\n    if code == 42:\n        return "open"\n    return "locked"\n',
      },
      { id: 'l4', name: 'الكمبيوتر', type: 'output', code: 'total = 0\nfor i in range(4):\n    total += i\nprint(total)', answer: '6', digit: 6 },
    ],
  },
  {
    id: 'vault', title: 'خزنة الدوال', emoji: '🏦',
    intro: 'دخلت خزنة البنك عشان تجيب كنز تايكو 💎 وأول ما دخلت الباب اتقفل! محتاج ٤ أرقام تاني.',
    locks: [
      { id: 'v1', name: 'الكاشير', type: 'output', code: 'nums = [5, 1, 8]\nnums.append(3)\nprint(nums[1] + nums[-1])', answer: '4', digit: 4 },
      { id: 'v2', name: 'الآلة', type: 'output', code: 'def f(n):\n    return n * n - 1\n\nprint(f(3))', answer: '8', digit: 8 },
      {
        id: 'v3', name: 'الدولاب', type: 'fix', digit: 1,
        text: 'الدولاب بيعدّ المفاتيح اللي في الـ dict… بس الدالة بتضرب error.',
        code: 'def keys_count(d):\n    return len(d.keys)\n',
        tests: [{ call: 'keys_count({"a": 1, "b": 2})', expected: '2' }, { call: 'keys_count({})', expected: '0' }],
        fixed: 'def keys_count(d):\n    return len(d.keys())\n',
      },
      { id: 'v4', name: 'الكنز', type: 'output', code: 'count = 0\nfor ch in "banana":\n    if ch == "a":\n        count += 1\nprint(count)', answer: '3', digit: 3 },
    ],
  },
];

export const roomCode = (room) => room.locks.map((l) => l.digit).join('');
