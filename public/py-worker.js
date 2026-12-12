/* Python runner — Pyodide inside a Web Worker */
// Pyodide متخزّن على الموقع نفسه (public/pyodide) عشان الملعب يشتغل من غير نت — لازم يفضل 0.29.5 (شرح الأخطاء متظبط عليها؛ 0.27.2 كان بيقع على كروم أندرويد ١٥٨ بـ exit(1))
const PY_URL = new URL('pyodide/0.29.5/', self.location).href;
let bootErr = null;
try { importScripts(PY_URL + 'pyodide.js'); } catch (e) { bootErr = 'script: ' + String((e && e.message) || e); }

const HARNESS = `
import sys, io, os, ast, json, builtins, traceback, importlib, math, re

def __pc_input_blocked(*a, **k):
    raise RuntimeError("input() مش مدعومة هنا — الدالة بتاخد القيم كـ parameters")
builtins.input = __pc_input_blocked

def __pc_err(e):
    return type(e).__name__ + ": " + str(e)

# ───────── turtle خفيف: بيسجّل أوامر الرسم والتطبيق بيرسمها على canvas ─────────
__pc_ops = []

# input() في الملعب التفاعلي: لما الإجابات تخلص بنوقف البرنامج ونسأل الطالب في الـ console، وبعدين نعيد التشغيل بالإجابات
# BaseException عشان «except Exception» في كود الطالب ماتمسكهاش
class _PcNeedInput(BaseException):
    pass
__PC_MAX_OPS = 20000

def _pc_op(*a):
    if len(__pc_ops) < __PC_MAX_OPS:
        __pc_ops.append(list(a))

def _pc_color(c):
    if len(c) == 1:
        c = c[0]
    if isinstance(c, (tuple, list)) and len(c) == 3:
        k = 255 if all(isinstance(v, (int, float)) and v <= 1 for v in c) else 1
        return "rgb(%d,%d,%d)" % tuple(int(v * k) for v in c)
    return str(c)

class __PcTurtle:
    def __init__(self):
        self.x = 0.0; self.y = 0.0; self.h = 0.0
        self.down = True; self.pc = "black"; self.fc = "black"; self.w = 2
        self.filling = False; self.poly = []; self.visible = True
    def _to(self, x, y):
        if self.down:
            _pc_op("line", self.x, self.y, float(x), float(y), self.pc, self.w)
        self.x, self.y = float(x), float(y)
        if self.filling:
            self.poly.append([self.x, self.y])
    def forward(self, d):
        r = math.radians(self.h)
        self._to(self.x + d * math.cos(r), self.y + d * math.sin(r))
    fd = forward
    def backward(self, d): self.forward(-d)
    bk = back = backward
    def left(self, a): self.h = (self.h + a) % 360
    lt = left
    def right(self, a): self.h = (self.h - a) % 360
    rt = right
    def setheading(self, a): self.h = float(a) % 360
    seth = setheading
    def heading(self): return self.h
    def goto(self, x, y=None):
        if y is None:
            x, y = x
        self._to(x, y)
    setpos = setposition = goto
    def setx(self, x): self._to(x, self.y)
    def sety(self, y): self._to(self.x, y)
    def position(self): return (round(self.x, 2), round(self.y, 2))
    pos = position
    def xcor(self): return self.x
    def ycor(self): return self.y
    def home(self):
        self._to(0, 0); self.h = 0.0
    def penup(self): self.down = False
    pu = up = penup
    def pendown(self): self.down = True
    pd = down = pendown
    def isdown(self): return self.down
    def pensize(self, w=None):
        if w is None:
            return self.w
        self.w = w
    width = pensize
    def pencolor(self, *c):
        if not c:
            return self.pc
        self.pc = _pc_color(c)
    def fillcolor(self, *c):
        if not c:
            return self.fc
        self.fc = _pc_color(c)
    def color(self, *c):
        if not c:
            return (self.pc, self.fc)
        if len(c) == 2 and not all(isinstance(v, (int, float)) for v in c):
            self.pc = _pc_color((c[0],)); self.fc = _pc_color((c[1],))
        else:
            self.pc = self.fc = _pc_color(c)
    def begin_fill(self):
        self.filling = True; self.poly = [[self.x, self.y]]
    def end_fill(self):
        if self.filling and len(self.poly) > 2:
            _pc_op("fill", self.poly, self.fc)
        self.filling = False; self.poly = []
    def circle(self, radius, extent=360, steps=None):
        steps = steps or max(12, int(abs(extent) / 6))
        step = extent / steps
        length = 2 * math.pi * abs(radius) * abs(extent) / 360 / steps
        sign = 1 if radius >= 0 else -1
        self.left(sign * step / 2)
        for _ in range(steps):
            self.forward(length)
            self.left(sign * step)
        self.left(-sign * step / 2)
    def dot(self, size=None, *c):
        _pc_op("dot", self.x, self.y, size or max(self.w + 4, 2 * self.w), _pc_color(c) if c else self.pc)
    def write(self, text, move=False, align="left", font=None):
        _pc_op("text", self.x, self.y, str(text), self.pc, (font[1] if font and len(font) > 1 else 12))
    def speed(self, *a): pass
    def shape(self, *a): pass
    def hideturtle(self): self.visible = False
    ht = hideturtle
    def showturtle(self): self.visible = True
    st = showturtle
    def clear(self): _pc_op("clear")
    reset = clear

class __PcScreen:
    def bgcolor(self, *c): _pc_op("bg", _pc_color(c))
    def title(self, *a): pass
    def setup(self, *a, **k): pass
    def tracer(self, *a, **k): pass
    def update(self): pass
    def exitonclick(self): pass
    def mainloop(self): pass
    done = mainloop

def __pc_make_turtle_module():
    import types
    m = types.ModuleType("turtle")
    st = {"t": None, "s": __PcScreen()}
    def default():
        if st["t"] is None:
            st["t"] = __PcTurtle()
        return st["t"]
    m.Turtle = m.Pen = m.RawTurtle = __PcTurtle
    m.Screen = lambda: st["s"]
    for name in dir(__PcTurtle):
        if not name.startswith("_"):
            setattr(m, name, (lambda n: lambda *a, **k: getattr(default(), n)(*a, **k))(name))
    for name in ("bgcolor", "title", "setup", "tracer", "update", "exitonclick", "mainloop", "done"):
        setattr(m, name, getattr(st["s"], name))
    return m

# ───────── التشغيل ─────────
__PC_HOME = "/home/pyodide/pc"
os.makedirs(__PC_HOME, exist_ok=True)
if __PC_HOME not in sys.path:
    sys.path.insert(0, __PC_HOME)
__PC_FILE_RE = re.compile(r"^[A-Za-z_][A-Za-z0-9_]{0,40}\\.py$")
__pc_user_mods = set()

def __pc_safe_repr(v, depth=0):
    try:
        # كائن من كلاس الطالب من غير __repr__: نعرضه Dog(name='Rex') بدل <__main__.Dog object at 0x…>
        if type(v).__repr__ is object.__repr__ and hasattr(v, "__dict__") and depth < 2:
            r = type(v).__name__ + "(" + ", ".join(k + "=" + __pc_safe_repr(x, depth + 1) for k, x in vars(v).items()) + ")"
        else:
            r = repr(v)
    except Exception:
        r = "<?>"
    return r if len(r) <= 120 else r[:117] + "..."

def __pc_vars(frame):
    vs = {}
    for k, v in frame.f_locals.items():
        if k.startswith("__") or isinstance(v, type(sys)):
            continue
        if callable(v) and not isinstance(v, (list, dict, set, tuple, str)):
            vs[k] = "<" + ("function" if type(v).__name__ == "function" else type(v).__name__) + ">"
        else:
            vs[k] = __pc_safe_repr(v)
    return vs

def __pc_run(code, tests_json, opts_json="{}"):
    tests = json.loads(tests_json)
    opts = json.loads(opts_json or "{}")
    out = io.StringIO()
    old = sys.stdout
    sys.stdout = out
    res = {"error": None, "tests": [], "passed": 0, "total": len(tests)}
    __pc_ops.clear()

    # ملفات تانية (helpers.py …) عشان import يشتغل
    files = opts.get("files") or {}
    for m in list(__pc_user_mods):
        sys.modules.pop(m, None)
    __pc_user_mods.clear()
    for fn in os.listdir(__PC_HOME):
        if fn.endswith(".py"):
            os.remove(os.path.join(__PC_HOME, fn))
    for name, src in files.items():
        if __PC_FILE_RE.match(name) and name != "main.py":
            with open(os.path.join(__PC_HOME, name), "w", encoding="utf8") as f:
                f.write(src)
            __pc_user_mods.add(name[:-3])
    importlib.invalidate_caches()
    user_files = {"solution.py"} | {os.path.join(__PC_HOME, n) for n in files}

    sys.modules["turtle"] = __pc_make_turtle_module()

    # input(): في الملعب بس (stdin = سطور خانة المدخلات). في الامتحانات بتفضل مقفولة زي الأول
    stdin = opts.get("stdin")
    interactive = bool(opts.get("interactive"))
    if opts.get("seed") is not None:
        import random
        random.seed(opts.get("seed"))  # نفس الأرقام العشوائية في كل إعادة تشغيل
    if stdin is not None:
        q = list(stdin)
        def __pc_input(prompt=""):
            out.write(str(prompt))
            if not q:
                if interactive:
                    raise _PcNeedInput()
                out.write("\\n")
                raise EOFError("input() طلبت قيمة ومفيش سطور فاضلة في خانة المدخلات")
            v = q.pop(0)
            out.write(v + "\\n")
            return v
        builtins.input = __pc_input
    else:
        builtins.input = __pc_input_blocked

    # خطوة بخطوة
    steps = []
    trace_on = bool(opts.get("trace"))
    MAX_STEPS = 400
    def __pc_tracer(frame, event, arg):
        if frame.f_code.co_filename != "solution.py":
            return None
        if event == "line" and len(steps) < MAX_STEPS:
            fn = frame.f_code.co_name
            steps.append({"line": frame.f_lineno, "fn": "" if fn == "<module>" else fn, "vars": __pc_vars(frame), "out": len(out.getvalue())})
        return __pc_tracer

    try:
        ns = {"__name__": "__main__"}
        try:
            compiled = compile(code, "solution.py", "exec")
            if trace_on:
                sys.settrace(__pc_tracer)
            try:
                exec(compiled, ns)
            finally:
                sys.settrace(None)
        except _PcNeedInput:
            res["needInput"] = True
        except SyntaxError as e:
            where = "" if (e.filename in (None, "solution.py")) else " في " + os.path.basename(e.filename)
            res["error"] = "SyntaxError: " + str(e.msg) + " (سطر " + str(e.lineno) + where + ")"
        except Exception as e:
            line = None
            where = ""
            for fr in traceback.extract_tb(e.__traceback__):
                if fr.filename in user_files:
                    line = fr.lineno
                    where = "" if fr.filename == "solution.py" else " في " + os.path.basename(fr.filename)
            res["error"] = __pc_err(e) + ((" (سطر " + str(line) + where + ")") if line else "")
        for t in tests:
            item = {"call": t["call"], "expected": t["expected"], "passed": False, "got": None, "error": None}
            if res["error"] is None and not res.get("needInput"):
                try:
                    local = dict(ns)
                    tree = ast.parse(t["call"])
                    last = tree.body[-1]
                    if not isinstance(last, ast.Expr):
                        raise ValueError("test must end with an expression")
                    exec(compile(ast.Module(body=tree.body[:-1], type_ignores=[]), "<test>", "exec"), local)
                    got = eval(compile(ast.Expression(last.value), "<test>", "eval"), local)
                    exp = eval(t["expected"], {})
                    item["got"] = repr(got)
                    item["passed"] = bool(got == exp)
                except Exception as e:
                    item["error"] = __pc_err(e)
            res["tests"].append(item)
        res["passed"] = sum(1 for i in res["tests"] if i["passed"])
    finally:
        sys.stdout = old
        sys.settrace(None)
        builtins.input = __pc_input_blocked
    res["stdout"] = out.getvalue()[-4000:]
    if __pc_ops:
        res["turtle"] = __pc_ops[:]
    if trace_on:
        res["trace"] = steps
        res["traceCut"] = len(steps) >= MAX_STEPS
        res["stdoutFull"] = out.getvalue()[:20000]
    return json.dumps(res, ensure_ascii=False)
`;

let py = null;
let booted = false;
const bootLines = [];
const bootLog = (l) => { bootLines.push(String(l)); if (bootLines.length > 12) bootLines.shift(); };
const withLog = (msg) => String(msg).slice(0, 300) + (bootLines.length ? ' | ' + bootLines.join(' / ').slice(-500) : '');
const bootFail = (msg) => { if (booted) return; booted = true; postMessage({ type: 'boot-error', error: withLog(msg) }); };
// أي ملف من ملفات بايثون مانزلش (نت قطع / مش متحفظ) ← نقول على طول بدل ما Pyodide يفضل مستني للأبد
const realFetch = self.fetch.bind(self);
self.fetch = (input, init) => realFetch(input, init).then((res) => {
  if (!booted && !res.ok) bootFail('load: ' + res.status + ' ' + String(input.url || input).split('/').pop());
  return res;
}, (err) => {
  bootFail('load: ' + String(input.url || input).split('/').pop() + ' — ' + ((err && err.message) || err));
  throw err;
});
// Pyodide ساعات بيسيب fetch فاشل من غير ما يرفض ← كان بيعلّق للأبد. دلوقتي أي رفض قبل ما نجهز = خطأ تحميل واضح
self.addEventListener('unhandledrejection', (e) => bootFail('load: ' + ((e.reason && e.reason.message) || e.reason)));
(async () => {
  if (bootErr) return postMessage({ type: 'boot-error', error: bootErr });
  let stage = 'load';
  try {
    // اللي بايثون بيطبعه وهو بيبدأ — لو وقع بـ exit(1) السبب الحقيقي بيبقى هنا («Fatal Python error: …»)
    py = await loadPyodide({ indexURL: PY_URL, stdout: (l) => bootLog(l), stderr: (l) => bootLog(l) });
    py.setStdout({ batched: () => {} });
    py.setStderr({ batched: () => {} });
    stage = 'harness';
    py.runPython(HARNESS);
    if (booted) return;
    booted = true;
    postMessage({ type: 'ready' });
  } catch (e) {
    if (booted) return;
    booted = true;
    // بنبعت السبب الحقيقي + المرحلة عشان يوصل للكوتش في «سجل الأخطاء»
    postMessage({ type: 'boot-error', error: withLog(stage + ': ' + ((e && e.message) || e)), stack: String((e && e.stack) || '').slice(0, 1500) });
  }
})();

// حجم ذاكرة بايثون (بالبايت) — ذاكرة wasm مبتصغرش تاني، فالتطبيق بيعيد تشغيل بايثون لو كبرت أوي (عشان الموبايلات الضعيفة)
const heap = () => { try { return py._module.HEAP8.length; } catch { return 0; } };
onmessage = (e) => {
  const { id, code, tests, opts } = e.data;
  try {
    const fn = py.globals.get('__pc_run');
    const out = fn(code, JSON.stringify(tests), JSON.stringify(opts || {}));
    fn.destroy();
    postMessage({ id, result: JSON.parse(out), heap: heap() });
  } catch (err) {
    postMessage({ id, result: { error: String(err), stdout: '', passed: 0, total: tests.length, tests: [] }, heap: heap() });
  }
};
