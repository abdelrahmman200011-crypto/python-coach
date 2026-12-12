import { useEffect, useRef } from 'react';
import { EditorView, basicSetup } from 'codemirror';
import { keymap, Decoration } from '@codemirror/view';
import { indentWithTab } from '@codemirror/commands';
import { EditorState, StateField, StateEffect } from '@codemirror/state';
import { python, pythonLanguage } from '@codemirror/lang-python';
import { snippetCompletion as snip, completeFromList } from '@codemirror/autocomplete';
import { oneDark } from '@codemirror/theme-one-dark';

const theme = EditorView.theme({
  '&': { fontSize: '14px', borderRadius: '12px', overflow: 'hidden' },
  '.cm-scroller': { fontFamily: "'JetBrains Mono', Consolas, monospace", lineHeight: '1.6', minHeight: '180px' },
  '.cm-gutters': { background: '#0d1324', border: 'none' },
  '&.cm-focused': { outline: '2px solid rgba(91,140,255,.5)' },
  '.cm-step-line': { background: 'rgba(124, 255, 79, .16)', boxShadow: 'inset 3px 0 0 #7CFF4F' },
});

// ───── السطر اللي بيتنفّذ دلوقتي (خطوة بخطوة) ─────
const setStep = StateEffect.define();
const stepLine = Decoration.line({ class: 'cm-step-line' });
const stepField = StateField.define({
  create: () => Decoration.none,
  update(deco, tr) {
    deco = deco.map(tr.changes);
    for (const e of tr.effects) {
      if (e.is(setStep)) {
        const ln = e.value;
        deco = ln && ln <= tr.state.doc.lines ? Decoration.set([stepLine.range(tr.state.doc.line(ln).from)]) : Decoration.none;
      }
    }
    return deco;
  },
  provide: (f) => EditorView.decorations.from(f),
});

// ───── snippets للملعب: اكتب for واختار من القايمة ─────
const SNIPPETS = [
  snip('for ${i} in range(${10}):\n\t${pass}', { label: 'for', detail: 'loop بعدد', type: 'keyword' }),
  snip('for ${item} in ${items}:\n\t${pass}', { label: 'for in', detail: 'loop على list', type: 'keyword' }),
  snip('while ${condition}:\n\t${pass}', { label: 'while', detail: 'loop بشرط', type: 'keyword' }),
  snip('if ${condition}:\n\t${pass}', { label: 'if', detail: 'شرط', type: 'keyword' }),
  snip('if ${condition}:\n\t${pass}\nelse:\n\t${pass}', { label: 'if else', detail: 'شرط وعكسه', type: 'keyword' }),
  snip('def ${name}(${params}):\n\t${return None}', { label: 'def', detail: 'دالة', type: 'keyword' }),
  snip('class ${Name}:\n\tdef __init__(self${, x}):\n\t\t${self.x = x}', { label: 'class', detail: 'كلاس', type: 'keyword' }),
  snip('try:\n\t${pass}\nexcept ${Exception} as e:\n\tprint(e)', { label: 'try', detail: 'امسك الـ error', type: 'keyword' }),
  snip('print(${})', { label: 'print', detail: 'اطبع', type: 'function' }),
  snip('input(${"اكتب: "})', { label: 'input', detail: 'خد قيمة', type: 'function' }),
  snip('with open(${"file.txt"}) as f:\n\t${data = f.read()}', { label: 'with open', detail: 'افتح ملف', type: 'keyword' }),
  snip('[${x} for ${x} in ${items}]', { label: 'list comp', detail: '[... for ...]', type: 'keyword' }),
  ...['len', 'range', 'int', 'str', 'float', 'list', 'dict', 'set', 'tuple', 'sum', 'max', 'min', 'sorted', 'abs', 'round', 'enumerate', 'zip', 'type', 'isinstance', 'map', 'filter', 'reversed', 'any', 'all']
    .map((f) => snip(f + '(${})', { label: f, type: 'function' })),
];
const assistExt = pythonLanguage.data.of({ autocomplete: completeFromList(SNIPPETS) });

export default function CodeEditor({ value, onChange, readOnly = false, minHeight, assist = false, highlight = null }) {
  const host = useRef(null);
  const view = useRef(null);
  const cb = useRef(onChange);
  cb.current = onChange;

  useEffect(() => {
    view.current = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: value || '',
        extensions: [
          basicSetup,
          keymap.of([indentWithTab]),
          python(),
          assist ? assistExt : [],
          stepField,
          oneDark,
          theme,
          EditorState.readOnly.of(readOnly),
          EditorView.editable.of(!readOnly),
          EditorView.updateListener.of((u) => { if (u.docChanged) cb.current?.(u.state.doc.toString()); }),
        ],
      }),
    });
    return () => view.current?.destroy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readOnly, assist]);

  // لو القيمة اتغيرت من برّه (مثلاً reset)
  useEffect(() => {
    const v = view.current;
    if (v && value != null && value !== v.state.doc.toString()) {
      v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: value } });
    }
  }, [value]);

  useEffect(() => {
    const v = view.current;
    if (!v) return;
    const eff = { effects: setStep.of(highlight) };
    if (highlight && highlight <= v.state.doc.lines) eff.effects = [setStep.of(highlight), EditorView.scrollIntoView(v.state.doc.line(highlight).from, { y: 'center' })];
    v.dispatch(eff);
  }, [highlight, value]);

  return <div className="editor" dir="ltr" ref={host} style={minHeight ? { minHeight } : undefined} />;
}
