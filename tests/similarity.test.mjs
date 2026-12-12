// node --test tests/similarity.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { similarity, similarPairs, tokens } from '../src/lib/similarity.js';

const A = `def count_vowels(text):
    # count them
    total = 0
    for ch in text.lower():
        if ch in "aeiou":
            total += 1
    return total
`;
// نفس الكود بأسماء متغيرات تانية وكومنتات ومسافات مختلفة
const A2 = `def count_vowels(s):
    n = 0      # عدّاد
    for c in s.lower():
        if c in 'aeiou':
            n += 1
    return n
`;
// حل مختلف فعلاً
const B = `def count_vowels(text):
    return sum(1 for ch in text.lower() if ch in "aeiou")
`;
const C = `def count_vowels(text):
    vowels = set("aeiouAEIOU")
    result = [x for x in text if x in vowels]
    print(result)
    return len(result)
`;

test('renamed copy is detected', () => assert.ok(similarity(A, A2) > 0.95, String(similarity(A, A2))));
test('different solutions are not', () => {
  assert.ok(similarity(A, B) < 0.5);
  assert.ok(similarity(A, C) < 0.5);
});
test('comments and strings ignored in tokens', () => assert.ok(!tokens('x = "hi" # yo').includes('yo')));
test('pairs: only the copy pair, short code skipped', () => {
  const pairs = similarPairs([
    { who: 'sara', code: A }, { who: 'ahmed', code: A2 }, { who: 'omar', code: C },
    { who: 'x', code: 'def f():\n    return 1' }, { who: 'y', code: 'def f():\n    return 1' },
  ]);
  assert.equal(pairs.length, 1);
  assert.deepEqual([pairs[0].a.who, pairs[0].b.who], ['sara', 'ahmed']);
});
test('both equal to the model answer → not flagged', () => {
  assert.equal(similarPairs([{ who: 'a', code: A }, { who: 'b', code: A2 }], { model: A }).length, 0);
});
test('untouched starter is skipped', () => {
  assert.equal(similarPairs([{ who: 'a', code: A }, { who: 'b', code: A }], { starter: A }).length, 0);
});
