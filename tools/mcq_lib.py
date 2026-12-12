# -*- coding: utf-8 -*-
"""أدوات بناء أسئلة اختيار من متعدد مع تحقق بـ Python.

- output(): الإجابة الصح بتتطلع من تشغيل الكود فعلاً، والاختيارات الغلط لازم تختلف عنها.
- code():  الكود الصح لازم يعدّي كل التيستات، وكل كود غلط لازم يفشل في تيست واحد على الأقل.
- finalize(): بيوزّع مكان الإجابة الصح على الاختيارات عشان متبقاش دايماً نفس الرقم.
"""
import ast
import contextlib
import io

PATTERN = [1, 3, 0, 2, 2, 0, 3, 1, 0, 2, 1, 3]
OUTPUT_TEXT = "إيه اللي هيتطبع لما الكود ده يشتغل؟"


def normalize(s):
    lines = [l.rstrip() for l in s.replace("\r\n", "\n").split("\n")]
    while lines and lines[-1] == "":
        lines.pop()
    return "\n".join(lines)


def run_out(code):
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        exec(code, {})
    return normalize(buf.getvalue())


def passes(code, tests):
    """True لو الكود عدّى كل التيستات (أي exception = فشل)"""
    try:
        ns = {}
        with contextlib.redirect_stdout(io.StringIO()):
            exec(code, ns)
        for call, expected in tests:
            loc = dict(ns)
            tree = ast.parse(call)
            with contextlib.redirect_stdout(io.StringIO()):
                exec(compile(ast.Module(body=tree.body[:-1], type_ignores=[]), "<t>", "exec"), loc)
                got = eval(compile(ast.Expression(tree.body[-1].value), "<t>", "eval"), loc)
            if got != eval(expected, {}):
                return False
        return True
    except Exception:
        return False


def fill(template, option):
    """بيحط الاختيار مكان سطر {X} في الـ template بنفس المسافة"""
    out = []
    for line in template.split("\n"):
        if line.strip() == "{X}":
            pad = line[: len(line) - len(line.lstrip())]
            out.extend(pad + l if l else l for l in option.split("\n"))
        else:
            out.append(line)
    return "\n".join(out)


class Builder:
    def __init__(self):
        self.qs = []

    def mcq(self, topic, text, options, answer, code=None, mono=False):
        assert 0 <= answer < len(options), text
        self.qs.append(dict(type="mcq", topic=topic, text=text, code=code, options=list(options), answer=answer, mono=mono))

    def output(self, topic, code, distractors, text=OUTPUT_TEXT):
        code = code.strip("\n")
        actual = run_out(code)
        ds = [normalize(d) for d in distractors]
        assert actual not in ds, f"distractor equals real output: {actual!r}"
        assert len(set(ds)) == len(ds), f"duplicate distractors for {actual!r}"
        self.qs.append(dict(type="mcq", topic=topic, text=text, code=code, options=[actual] + ds, answer=0, mono=True))

    def code(self, topic, text, correct, wrongs, tests, template="{X}"):
        correct = correct.strip("\n")
        wrongs = [w.strip("\n") for w in wrongs]
        assert passes(fill(template, correct), tests), f"correct option fails: {text}"
        for w in wrongs:
            assert not passes(fill(template, w), tests), f"wrong option passes tests!\n{w}"
        self.qs.append(dict(type="mcq", topic=topic, text=text, options=[correct] + wrongs, answer=0, mono=True))

    def finalize(self):
        for i, q in enumerate(self.qs):
            opts, a = q["options"], q["answer"]
            n = len(opts)
            assert len(set(opts)) == n, f"duplicate options: {q['text']}"
            target = PATTERN[i % len(PATTERN)] % n
            shift = target - a
            new = [None] * n
            for j, o in enumerate(opts):
                new[(j + shift) % n] = o
            q["options"], q["answer"] = new, target
            if not q.get("code"):
                q.pop("code", None)
            if not q.get("mono"):
                q.pop("mono", None)
        return self.qs
