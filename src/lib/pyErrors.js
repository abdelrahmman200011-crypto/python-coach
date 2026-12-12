// تايكو بيشرح الـ errors بالمصري — من غير Gemini (ردود جاهزة لأشهر الأخطاء في Python 3.12 / Pyodide)
// المدخل: نص الخطأ زي ما الـ runner بيرجّعه: "NameError: name 'x' is not defined (سطر 3)"
// المخرج: { id, title, body, fix?, line?, lineText?, mood }

const q = (s) => `«${s}»`;

/** بيفصل نوع الخطأ والرسالة ورقم السطر */
export function parseError(raw = '') {
  const s = String(raw).trim();
  // «(سطر 3)» أو «(سطر 3 في helpers.py)» لو الغلط في ملف تاني
  const lineM = s.match(/\(سطر (\d+)(?: في ([\w.]+))?\)\s*$/);
  const body = lineM ? s.slice(0, lineM.index).trim() : s;
  const m = body.match(/^([A-Za-z_]\w*(?:Error|Exception|Warning|Exit|Interrupt)?)\s*:\s*([\s\S]*)$/);
  return { type: m ? m[1] : '', msg: m ? m[2].trim() : body, line: lineM ? Number(lineM[1]) : null, file: lineM?.[2] || null };
}

const didYouMean = (msg) => msg.match(/Did you mean:? '([^']+)'/)?.[1];

// كل قاعدة: [id, type (أو null لأي نوع), regex على الرسالة, (match, ctx) => {title, body, fix?}]
const RULES = [
  // ── SyntaxError / IndentationError ──
  ['colon', 'SyntaxError', /expected ':'/, (m, c) => ({
    title: 'إنت نسيت النقطتين «:» يا باشا 😅',
    body: `أي سطر بيبدأ بـ if أو for أو while أو def أو class أو else لازم يخلص بـ «:».${c.lineText ? ' بص على آخر السطر ده.' : ''}`,
    fix: c.lineText && !c.lineText.trim().endsWith(':') ? c.lineText.trim() + ':' : 'if x > 5:',
  })],
  ['eq-in-if', 'SyntaxError', /Maybe you meant '==' or ':=' instead of '='|cannot assign to .*here\. Maybe you meant '=='/, (m, c) => (c.lineText != null && !/^\s*(if|elif|while)\b/.test(c.lineText) ? null : {
    title: 'في الشرط بنستخدم «==» مش «=» 🧐',
    body: '«=» معناها «خلّي المتغير ده يساوي…»، و«==» معناها «هل دول متساويين؟». في الـ if والـ while عاوز تسأل، فاستخدم ==.',
    fix: 'if x == 5:',
  })],
  ['never-closed', 'SyntaxError', /'([([{])' was never closed/, (m) => ({
    title: `فتحت ${q(m[1])} وما قفلتهاش 🙈`,
    body: `كل قوس بيتفتح لازم يتقفل. عدّ الأقواس في السطر ده: كل ${q(m[1])} محتاجة ${q({ '(': ')', '[': ']', '{': '}' }[m[1]])}.`,
    fix: 'print("أهلاً")',
  })],
  ['unmatched', 'SyntaxError', /unmatched '([)\]}])'|closing parenthesis '(.)' does not match/, (m) => ({
    title: `فيه قوس ${q(m[1] || m[2])} زيادة أو في غير مكانه`,
    body: 'فيه قوس بيتقفل من غير ما يكون اتفتح، أو اتقفل بنوع غلط (زي ما تفتح «(» وتقفل «]»).',
  })],
  ['string-open', 'SyntaxError', /unterminated (triple-quoted )?string literal|EOL while scanning string literal|EOF while scanning/, () => ({
    title: 'النص اتفتح بـ " وما اتقفلش 📝',
    body: 'أي نص (string) لازم يبدأ ويخلص بنفس العلامة: "كده" أو \'كده\'. اتأكد إن آخر النص فيه نفس علامة التنصيص.',
    fix: 'name = "Tyko"',
  })],
  ['smart-quote', 'SyntaxError', /invalid character '(.)' \(U\+(201C|201D|2018|2019|060C|061B|066B|066C|00A0)\)/, (m) => ({
    title: `فيه حرف غريب ${q(m[1])} — غالباً من الكيبورد العربي أو من الموبايل`,
    body: m[2] === '060C' || m[2] === '061B'
      ? 'دي فاصلة عربي «،». بايثون بتفهم الفاصلة الإنجليزي «,» بس — حوّل الكيبورد إنجليزي واكتبها تاني.'
      : 'علامات التنصيص المايلة “ ” دي بتيجي من الموبايل أو Word. امسحها واكتب " العادية من الكيبورد الإنجليزي.',
    fix: 'print("hi", "Tyko")',
  })],
  ['invalid-char', 'SyntaxError', /invalid character '(.)'/, (m) => ({
    title: `الحرف ${q(m[1])} مالوش مكان في الكود هنا`,
    body: 'بايثون بتقبل حروف عربي جوه النصوص "..." بس، مش في الكود نفسه. لو ده رمز اتنسخ بالغلط امسحه، ولو عاوزه يتطبع حطه جوه " ".',
  })],
  ['print-parens', 'SyntaxError', /Missing parentheses in call to '(\w+)'/, (m) => ({
    title: `${m[1]} محتاجة أقواس 👐`,
    body: `في بايثون 3، ${m[1]} دالة، فلازم تحط اللي عاوز تطبعه جوه أقواس.`,
    fix: `${m[1]}("أهلاً")`,
  })],
  ['decimal', 'SyntaxError', /invalid decimal literal/, () => ({
    title: 'رقم لازق في حروف 🔢',
    body: 'يا إما اسم متغير بيبدأ برقم (زي 1name — ممنوع، خليه name1)، يا إما نسيت علامة ضرب: 2x في بايثون بتتكتب 2 * x.',
    fix: 'name1 = 5\ny = 2 * x',
  })],
  ['comma', 'SyntaxError', /Perhaps you forgot a comma/, () => ({
    title: 'غالباً ناقصة فاصلة «,» 🤏',
    body: 'لما تكتب أكتر من حاجة جنب بعض (في print أو list أو parameters) لازم بينهم فاصلة.',
    fix: 'print("السن:", age)\nnums = [1, 2, 3]',
  })],
  ['assign-literal', 'SyntaxError', /cannot assign to (literal|expression|function call)/, (m) => ({
    title: 'الشمال بتاع «=» لازم يبقى اسم متغير',
    body: m[1] === 'function call'
      ? 'مينفعش تكتب print() = … أو f(x) = … . الاسم على الشمال والقيمة على اليمين.'
      : 'مينفعش تكتب 5 = x. المتغير دايماً على الشمال: x = 5. ولو كنت عاوز تقارن استخدم ==.',
    fix: 'x = 5',
  })],
  ['return-outside', 'SyntaxError', /'(return|yield)' outside function/, (m) => ({
    title: `${m[1]} لازم تبقى جوه function`,
    body: `${m[1]} معناها «رجّع النتيجة من الدالة». لو هي برّه def، يبقى غالباً المسافات (indentation) بتاعتها ناقصة.`,
    fix: 'def double(x):\n    return x * 2',
  })],
  ['break-outside', 'SyntaxError', /'(break|continue)' (outside|not properly in) loop/, (m) => ({
    title: `${m[1]} بتشتغل جوه loop بس 🔁`,
    body: `${m[1]} بتتحكم في for أو while. اتأكد إنها جوه الـ loop وبنفس المسافات بتاعة الكود اللي جواه.`,
  })],
  ['elif-else', 'SyntaxError', /invalid syntax/, (m, c) => (/^\s*(else|elif)\b/.test(c.lineText || '') ? {
    title: 'else / elif لازم تيجي بعد if على طول',
    body: 'else و elif لازم يبقوا بنفس مسافات الـ if بتاعتهم بالظبط، ومفيش حاجة بينهم وبين بلوك الـ if.',
    fix: 'if x > 0:\n    print("موجب")\nelse:\n    print("مش موجب")',
  } : null)],
  ['indent-expected', 'IndentationError', /expected an indented block(?: after '?(\w+)'? statement on line (\d+))?/, (m) => ({
    title: 'الكود اللي جوه البلوك محتاج مسافات ↹',
    body: `بعد ${m[1] ? q(m[1]) + ' ' : ''}اللي بيخلص بـ «:» لازم السطر اللي بعده يبدأ بـ ٤ مسافات. كده بايثون بتعرف إيه اللي «جوه».`,
    fix: 'if x > 5:\n    print("كبير")',
  })],
  ['indent-unexpected', 'IndentationError', /unexpected indent/, () => ({
    title: 'فيه مسافات زيادة في أول السطر ⬅️',
    body: 'المسافات في أول السطر في بايثون ليها معنى. السطر ده مش جوه if أو loop أو def، فامسح المسافات اللي قبله.',
  })],
  ['indent-mismatch', 'IndentationError', /unindent does not match any outer indentation level/, () => ({
    title: 'المسافات مش متظبطة على بعض 📏',
    body: 'السطر ده رجع لورا بعدد مسافات مش زي أي سطر فوقه. خلّي كل مستوى ٤ مسافات بالظبط (٤، ٨، ١٢…).',
  })],
  ['tabs', 'TabError', /inconsistent use of tabs and spaces/, () => ({
    title: 'خلطت Tab ومسافات 😵',
    body: 'بايثون بتتلخبط لو في نفس البلوك فيه Tab وفيه مسافات. امسح المسافات اللي في أول السطور واكتبها تاني بمسافات بس.',
  })],
  ['syntax-any', 'SyntaxError', /./, () => ({
    title: 'فيه حاجة مكتوبة بطريقة بايثون مش فاهماها ✍️',
    body: 'بص على السطر ده واللي قبله: قوس ناقص؟ نقطتين «:» ناقصة؟ علامة تنصيص مش مقفولة؟ كلمة مكتوبة غلط زي esle؟',
  })],

  // ── NameError ──
  ['name-bool', 'NameError', /name '(true|false|none|True_|null|nil)' is not defined/, (m) => ({
    title: `في بايثون بنكتبها ${q({ true: 'True', false: 'False', none: 'None', null: 'None', nil: 'None' }[m[1]] || m[1])} بحرف كابيتال`,
    body: 'True و False و None أول حرف فيهم كابيتال. true بحرف صغير بايثون بتفتكرها اسم متغير مش موجود.',
    fix: 'done = True',
  })],
  ['name-quotes', 'NameError', /name '(\w+)' is not defined/, (m, c) => (m[1].length > 2 && c.code && new RegExp(`print\\(\\s*${m[1]}\\s*\\)`).test(c.code) && !new RegExp(`\\b${m[1]}\\s*=`).test(c.code) ? {
    title: `${q(m[1])} محتاجة علامات تنصيص؟`,
    body: `لو قصدك تطبع الكلمة نفسها، حطها جوه " ". من غير تنصيص بايثون بتدوّر على متغير اسمه ${m[1]} ومش لاقياه.`,
    fix: `print("${m[1]}")`,
  } : null)],
  ['name', 'NameError', /name '(\w+)' is not defined/, (m) => {
    const sug = didYouMean(m.input);
    return {
      title: sug ? `قصدك ${q(sug)}؟ 🤔` : `بايثون مش عارفة مين ${q(m[1])}`,
      body: sug
        ? `كتبت ${q(m[1])} وغالباً قصدك ${q(sug)} — غلطة كتابة بسيطة. خلي بالك إن بايثون بتفرّق بين الحروف الكبيرة والصغيرة.`
        : `يا إما ${q(m[1])} مكتوبة غلط، يا إما بتستخدم المتغير قبل ما تديله قيمة. اتأكد إن فيه سطر زي ${m[1]} = … قبل السطر ده.`,
      fix: sug ? null : `${m[1]} = 0\nprint(${m[1]})`,
    };
  }],
  ['unbound', 'UnboundLocalError', /local variable '(\w+)'/, (m) => ({
    title: `${q(m[1])} جوه الدالة غير اللي برّه`,
    body: `إنت بتغيّر ${q(m[1])} جوه الدالة، فبايثون اعتبرته متغير جديد خاص بالدالة — واستخدمته قبل ما تديله قيمة. الأحسن تبعته للدالة كـ parameter وترجّع النتيجة بـ return.`,
    fix: `def add_one(${m[1]}):\n    return ${m[1]} + 1`,
  })],

  // ── TypeError ──
  ['concat-str', 'TypeError', /can only concatenate str \(not "(\w+)"\) to str/, (m) => ({
    title: `مينفعش تلزق نص في ${m[1] === 'int' ? 'رقم' : m[1]} بـ «+» 🧩`,
    body: 'الـ + بين نصين بتلزقهم، بس بين نص ورقم بايثون مش عارفة تعمل إيه. حوّل الرقم لنص بـ str()، أو أسهل: استخدم f-string.',
    fix: 'print("سنك " + str(age))\nprint(f"سنك {age}")',
  })],
  ['operand', 'TypeError', /unsupported operand type\(s\) for ([^:]+): '(\w+)' and '(\w+)'/, (m) => ({
    title: `مينفعش تعمل ${q(m[1].trim())} بين ${m[2]} و ${m[3]}`,
    body: m[2] === 'str' || m[3] === 'str'
      ? 'واحد منهم نص (str) حتى لو شكله رقم — زي "5". حوّله لرقم بـ int() أو float() الأول.'
      : m[2] === 'NoneType' || m[3] === 'NoneType'
        ? 'واحد منهم None — غالباً دالة مفيهاش return فرجّعت None.'
        : 'النوعين دول مينفعش بينهم العملية دي. اطبع type() لكل واحد عشان تشوف هو إيه.',
    fix: m[2] === 'str' || m[3] === 'str' ? 'total = int("5") + 3' : null,
  })],
  ['mul-seq', 'TypeError', /can't multiply sequence by non-int of type '(\w+)'/, (m) => ({
    title: 'بتضرب نص أو list في حاجة مش رقم صحيح',
    body: m[1] === 'str'
      ? 'الاتنين نصوص! غالباً رقم جاي من input() أو مكتوب جوه " ". حوّله بـ int() الأول.'
      : `"ها" * 3 تنفع (بتكرر)، بس مينفعش تضرب نص في ${m[1]}. لو قصدك حساب، حوّل النص لرقم الأول.`,
    fix: 'price = float("9.5") * 2',
  })],
  ['not-callable', 'TypeError', /'(\w+)' object is not callable/, (m, c) => ({
    title: `${m[1]} مش دالة عشان تحط بعده أقواس ()`,
    body: m[1] === 'list' || m[1] === 'dict' || m[1] === 'str'
      ? `غالباً قصدك تجيب عنصر: استخدم [ ] مش ( ) — يعني x[0] مش x(0).${/\b(print|list|str|input|len|sum|max|min)\s*=/.test(c.code || '') ? ' وكمان: إنت سمّيت متغير باسم دالة جاهزة (زي print = …) فبوّظتها! غيّر اسم المتغير.' : ''}`
      : m[1] === 'int' || m[1] === 'float'
        ? 'غالباً نسيت علامة الضرب: 2(3 + 4) في بايثون لازم تتكتب 2 * (3 + 4).'
        : 'غالباً متغير اسمه زي دالة، أو أقواس زيادة.',
    fix: m[1] === 'int' || m[1] === 'float' ? 'x = 2 * (3 + 4)' : 'nums[0]',
  })],
  ['missing-arg', 'TypeError', /(\w+)\(\) missing (\d+) required positional arguments?: (.+)/, (m) => ({
    title: `الدالة ${q(m[1])} مستنية حاجة ما بعتهاش`,
    body: `الدالة متعرّفة إنها بتاخد ${m[3].replace(/'/g, '')}، وإنت ندهتها من غيرهم. ابعت القيم جوه الأقواس بنفس الترتيب.`,
  })],
  ['too-many-args', 'TypeError', /(\w+)\(\) takes (\d+) positional arguments? but (\d+) (?:were|was) given/, (m) => ({
    title: `بعت لـ ${q(m[1])} حاجات أكتر من اللي بتاخدها`,
    body: Number(m[3]) === Number(m[2]) + 1
      ? 'لو دي دالة جوه class، غالباً نسيت تكتب self أول parameter: def name(self, …).'
      : `الدالة بتاخد ${m[2]} وإنت بعت ${m[3]}. راجع تعريف الدالة.`,
    fix: Number(m[3]) === Number(m[2]) + 1 ? 'class Dog:\n    def bark(self):\n        return "Woof"' : null,
  })],
  ['not-subscriptable', 'TypeError', /'(\w+)' object is not subscriptable/, (m) => ({
    title: m[1] === 'NoneType' ? 'بتجيب عنصر من None 👻' : `${m[1]} مينفعش تجيب منه عنصر بـ [ ]`,
    body: m[1] === 'NoneType'
      ? 'الحاجة دي طلعت None — غالباً دالة مفيهاش return، أو استخدمت حاجة زي x = nums.sort() (sort بترجع None وبترتب الـ list نفسها).'
      : m[1] === 'int' || m[1] === 'float'
        ? 'الأرقام مالهاش عناصر. لو عاوز رقم معيّن من رقم كبير حوّله لنص الأول: str(n)[0].'
        : 'الأقواس [ ] بتشتغل مع list و str و dict بس.',
  })],
  ['str-assign', 'TypeError', /'str' object does not support item assignment/, () => ({
    title: 'النص (str) مينفعش تغيّر حرف فيه ✋',
    body: 'النصوص في بايثون ثابتة (immutable). اعمل نص جديد بدل ما تعدّل القديم، مثلاً بـ replace أو بالتقطيع.',
    fix: 'name = "Tiko"\nname = name.replace("i", "y")',
  })],
  ['no-len', 'TypeError', /object of type '(\w+)' has no len\(\)/, (m) => ({
    title: `${m[1]} مالوش طول`,
    body: m[1] === 'int' ? 'len() بتعدّ عناصر list أو حروف نص. لو عاوز عدد أرقام رقم: len(str(n)).' : `len() مينفعش مع ${m[1]}.`,
    fix: m[1] === 'int' ? 'len(str(12345))' : null,
  })],
  ['indices', 'TypeError', /(list|string|tuple) indices must be integers or slices, not (\w+)/, (m) => ({
    title: `رقم العنصر في الـ ${m[1]} لازم يبقى رقم صحيح`,
    body: m[2] === 'str'
      ? 'إنت بتستخدم نص كـ index. لو بتلف بـ for x in nums فـ x هو العنصر نفسه مش رقمه — استخدمه على طول. ولو محتاج key يبقى عاوز dict.'
      : m[2] === 'float' ? 'القسمة / بتطلّع float دايماً (زي 4 / 2 = 2.0). استخدم // عشان يطلع رقم صحيح.' : '',
    fix: m[2] === 'float' ? 'middle = nums[len(nums) // 2]' : 'for x in nums:\n    print(x)',
  })],
  ['iterable', 'TypeError', /'(\w+)' object is not iterable/, (m) => ({
    title: `مينفعش تلف بـ for على ${m[1]}`,
    body: m[1] === 'int' ? 'عاوز تلف عدد مرات؟ استخدم range: for i in range(n).' : `${m[1]} مش مجموعة حاجات عشان تلف عليها.`,
    fix: m[1] === 'int' ? 'for i in range(5):\n    print(i)' : null,
  })],
  ['type-any', 'TypeError', /./, () => ({
    title: 'بتعمل عملية على نوع بيانات مش مناسب ليها',
    body: 'اطبع type(x) للمتغيرات اللي في السطر ده — غالباً واحد منهم نص وإنت فاكره رقم، أو None وإنت فاكره list.',
  })],

  // ── ValueError ──
  ['int-literal', 'ValueError', /invalid literal for int\(\) with base 10: '([^']*)'/, (m) => ({
    title: `int() مش عارفة تحوّل ${q(m[1])} لرقم`,
    body: /^\s*-?\d+\.\d+\s*$/.test(m[1])
      ? 'ده رقم فيه كسر! int() مش بتاخد "3.5" على طول. استخدم float() الأول، أو int(float(x)).'
      : m[1].trim() === '' ? 'النص فاضي — مفيش رقم أصلاً.' : 'النص ده فيه حروف مش أرقام. int() بتحوّل نص كله أرقام بس.',
    fix: /\./.test(m[1]) ? `int(float("${m[1]}"))` : null,
  })],
  ['float-literal', 'ValueError', /could not convert string to float: '([^']*)'/, (m) => ({
    title: `float() مش عارفة تحوّل ${q(m[1])} لرقم`,
    body: 'النص ده فيه حروف أو فاصلة. خلي بالك: بايثون بتستخدم النقطة «.» للكسور مش الفاصلة.',
  })],
  ['unpack', 'ValueError', /(too many values to unpack|not enough values to unpack) \(expected (\d+)(?:, got (\d+))?\)/, (m) => ({
    title: 'عدد المتغيرات على الشمال مش زي عدد القيم',
    body: `إنت كاتب ${m[2]} متغيرات على الشمال${m[3] ? ` والقيم ${m[3]}` : ''}. لازم يبقوا نفس العدد بالظبط — a, b = 1, 2.`,
    fix: 'a, b = 1, 2',
  })],
  ['not-in-list', 'ValueError', /(.+) is not in list|list\.remove\(x\): x not in list/, () => ({
    title: 'العنصر ده مش موجود في الـ list',
    body: 'remove() و index() بيعملوا error لو العنصر مش موجود. اتأكد الأول: if x in nums:',
    fix: 'if x in nums:\n    nums.remove(x)',
  })],

  // ── Index / Key / Attribute ──
  ['index', 'IndexError', /(list|string|tuple) index out of range/, (m) => ({
    title: `بتطلب عنصر مش موجود في الـ ${m[1]} 📦`,
    body: 'العدّ في بايثون بيبدأ من ٠! list فيها ٣ عناصر أرقامها 0 و 1 و 2 بس. آخر عنصر هو x[-1] أو x[len(x) - 1].',
    fix: 'last = nums[-1]\nfor i in range(len(nums)):',
  })],
  ['key', 'KeyError', /^'?(.*?)'?$/, (m) => ({
    title: `المفتاح ${q(m[1])} مش موجود في الـ dict 🔑`,
    body: 'اتأكد من الكتابة (كبير/صغير، مسافات)، أو استخدم .get() عشان ترجع قيمة افتراضية بدل الـ error.',
    fix: `d.get("${m[1]}", 0)`,
  })],
  ['attr', 'AttributeError', /'(\w+)' object has no attribute '(\w+)'/, (m) => {
    const known = { 'list.push': 'append', 'list.add': 'append', 'list.length': 'len(x)', 'str.length': 'len(x)', 'str.append': 'نص جديد بـ +', 'list.lenght': 'len(x)', 'dict.add': 'd[key] = value', 'set.append': 'add', 'str.toUpperCase': 'upper', 'str.toLowerCase': 'lower', 'list.size': 'len(x)' };
    const sug = didYouMean(m.input) || known[`${m[1]}.${m[2]}`];
    return {
      title: m[1] === 'NoneType' ? `بتنده ${q('.' + m[2])} على None 👻` : `الـ ${m[1]} ما عندوش ${q('.' + m[2])}`,
      body: m[1] === 'NoneType'
        ? 'المتغير ده طلع None — غالباً دالة مفيهاش return، أو كتبت x = x.append(…) (append بترجع None).'
        : sug ? `قصدك ${q(sug)}؟ ${/JavaScript|push|length|size/i.test(m[2]) ? 'الكلمة دي من لغة تانية زي JavaScript 😉' : ''}` : `اكتب dir(${m[1]}) عشان تشوف الحاجات اللي عنده.`,
      fix: m[2] === 'push' || m[2] === 'add' && m[1] === 'list' ? 'nums.append(5)' : null,
    };
  }],

  // ── حاجات تانية ──
  ['zero', 'ZeroDivisionError', /./, () => ({
    title: 'قسمة على صفر! 🚫',
    body: 'مفيش حاجة بتتقسم على صفر 😄 اتأكد إن المقام مش صفر قبل القسمة: if n != 0:',
    fix: 'avg = total / count if count != 0 else 0',
  })],
  ['recursion', 'RecursionError', /maximum recursion depth/, () => ({
    title: 'الدالة بتنده نفسها من غير ما تقف 🌀',
    body: 'الـ recursion لازم يبقى ليه شرط وقوف (base case) زي if n == 0: return 1، وكل مرة لازم تقرّب منه.',
  })],
  ['module', 'ModuleNotFoundError', /No module named '([\w.]+)'/, (m) => ({
    title: `المكتبة ${q(m[1])} مش موجودة هنا`,
    body: 'الملعب هنا فيه مكتبات بايثون الأساسية بس (math, random, datetime…). اتأكد كمان من الكتابة.',
  })],
  ['input-eof', 'EOFError', /input\(\) طلبت قيمة/, () => ({
    title: 'خلصت المدخلات ⌨️',
    body: 'الكود طلب input() أكتر من السطور اللي كتبتها في خانة «المدخلات». اكتب سطر لكل input: أول سطر لأول input، وهكذا.',
  })],
  ['input', 'RuntimeError', /input\(\) مش مدعومة/, () => ({
    title: 'input() مش شغالة هنا ⌨️',
    body: 'هنا مفيش حد يكتب وإنت بتشغّل. حط القيمة في متغير على طول بدل input، أو خلّي الدالة تاخدها parameter.',
    fix: 'name = "Ahmed"  # بدل input()',
  })],
  ['timeout', null, /أخد وقت أطول من المسموح/, () => ({
    title: 'الكود فضل يلف ومش راضي يخلص ♾️',
    body: 'غالباً while من غير ما المتغير بتاعها يتغير، فالشرط فضل True على طول. اتأكد إن جوه الـ loop فيه سطر بيقرّبه من النهاية (زي i += 1).',
    fix: 'i = 0\nwhile i < 5:\n    print(i)\n    i += 1',
  })],
];

// شرح عام لأي نوع ملوش قاعدة
const GENERIC = {
  NameError: 'اسم مش متعرّف', TypeError: 'نوع بيانات غلط', ValueError: 'قيمة مش مناسبة', IndexError: 'رقم عنصر برّه الحدود',
  KeyError: 'مفتاح مش موجود', AttributeError: 'حاجة مش موجودة في الـ object', ZeroDivisionError: 'قسمة على صفر',
  SyntaxError: 'كتابة غلط', IndentationError: 'مسافات غلط',
};

/** @returns {{id,title,body,fix,line,lineText,type,mood}|null} */
export function explainError(raw, code = '') {
  if (!raw) return null;
  const { type, msg, line } = parseError(raw);
  const lines = String(code || '').split('\n');
  const lineText = line && lines[line - 1] != null ? lines[line - 1] : null;
  const ctx = { code, line, lineText, type };
  for (const [id, t, re, say] of RULES) {
    // Pyodide ساعات بيرجّع IndentationError على إنها SyntaxError
    if (t && t !== type && !(t === 'IndentationError' && type === 'SyntaxError')) continue;
    if (!t && type && !re.test(raw)) continue;
    const m = (t ? msg : raw).match(re);
    if (!m) continue;
    const out = say(m, ctx);
    if (!out) continue;
    return { id, type, line, lineText, mood: id === 'zero' || id === 'recursion' ? 'surprised' : 'wink', ...out };
  }
  return {
    id: 'generic', type, line, lineText, mood: 'thinking',
    title: type ? `${type}${GENERIC[type] ? ' — يعني ' + GENERIC[type] : ''}` : 'حصل خطأ',
    body: `${msg ? `الرسالة بتقول: ${q(msg.slice(0, 140))}. ` : ''}${line ? `بص على سطر ${line}` : 'بص على آخر حاجة غيّرتها'}، وجرّب تطبع المتغيرات قبله بـ print عشان تشوف قيمتها إيه.`,
  };
}
