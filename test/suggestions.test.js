const test = require('node:test');
const assert = require('node:assert/strict');
const {hiddenEnding, feedback, rate, recommend} = require('../suggestions');

test('S exceptions preserve prior endings and distinguish likely inflections', () => {
  for (const w of ['ALIAS','JEANS','YOURS','PANTS','BLUES','CORPS','CLASS','ATLAS','TAPAS','CHAOS','VIRUS','OASIS'])
    assert.equal(hiddenEnding(w), false, w);
  for (const w of ['BOOKS','WALKS','PLAYS','TREES','BOXES'])
    assert.equal(hiddenEnding(w), true, w);
});

test('match exact positions first, then use remaining copies only once', () => {
  assert.equal(feedback('PAPER', 'APPLE'), 1 + 3 + 18 + 27);
  assert.equal(feedback('PAPER', 'SPILL'), 1);
  assert.equal(feedback('PAPER', 'POOPY'), 2 + 9);
  assert.equal(feedback('POOPY', 'POOPY'), 242);
});

// Independent, deliberately slow simulation of the solver's row constraints.
function survivors(guess, target, list) {
  const pool = target.split('');
  const marks = guess.split('').map((ch, i) => {
    if (target[i] !== ch) return 0;
    pool[i] = '';
    return 2;
  });
  marks.forEach((state, i) => {
    const index = pool.indexOf(guess[i]);
    if (!state && index >= 0) { marks[i] = 1; pool[index] = ''; }
  });
  const count = (word, ch) => word.split(ch).length - 1;
  return list.filter(word => marks.every((m, i) => {
    const ch = guess[i];
    if (m === 2 && word[i] !== ch) return false;
    if (m === 1 && word[i] === ch) return false;
    const min = Math.min(count(guess, ch), count(target, ch));
    return min ? count(word, ch) >= min : !word.includes(ch);
  })).length;
}

test('predicted sizes match row filtering, including mixed repeated letters', () => {
  const list = ['APPLE','AMPLE','PAPER','PUPPY','POOPY','APPLY','SAPPY','SPILL','ALIAS','GLASS','SASSY','PAPAL','PIPES','PIPED'];
  const hidden = ['PLAYS','PEARS','PEELS'];
  for (const guess of [...list,'EERIE','PAPPA','SISSY','AAAAA','PEEPS']) {
    const sizes = list.map(target => survivors(guess, target,
      guess.endsWith('S') && target.endsWith('S') ? list.concat(hidden) : list));
    const result = rate(guess, list, hidden);
    assert.equal(result.total, sizes.reduce((a,b) => a+b), guess);
    assert.equal(result.worst, Math.max(...sizes), guess);
  }
});

test('no distractions for zero, one, two or perfectly separable answers', () => {
  const dictionary = new Set(['TRACE','PLANT']);
  assert.deepEqual(recommend([], dictionary).starters, []);
  assert.deepEqual(recommend(['VIRGO'], dictionary).starters, ['VIRGO']);
  for (const words of [['VIRGO','POOPY'], ['APPLE','POOPY','VIRGO']]) {
    const result = recommend(words, dictionary);
    assert.equal(result.letterTest, undefined);
    assert.equal(result.averageLeft, 1);
  }
});

test('a useful outside guess stays separate, and is never repeated', () => {
  const list = ['LIGHT','MIGHT','NIGHT','RIGHT','TIGHT'];
  const dict = new Set([...list, 'TRAIN']);
  const result = recommend(list, dict);
  assert.ok(result.starters.every(word => list.includes(word)));
  assert.equal(result.letterTest.word, 'TRAIN');
  assert.ok(result.letterTest.averageLeft < result.averageLeft);
  assert.equal(recommend(list, dict, ['TRAIN']).letterTest, undefined);
});
