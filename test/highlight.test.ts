import assert from 'node:assert/strict';
import { test } from 'node:test';
import { highlighter } from '../src/lib/highlight';

test('player and role names are picked out of a sentence', () => {
  const split = highlighter(['Al', 'Alice', 'J. R.', 'Eve']);
  const marked = (text: string) => split(text).map(p => (p.seat !== undefined ? `<${p.seat}:${p.text}>` : p.role ? `[${p.text}]` : p.text)).join('');
  assert.equal(marked("Alice's a Fortune Teller, Al."), "<1:Alice>'s a [Fortune Teller], <0:Al>.");
  assert.equal(marked('J. R. saw Eve this Evening, not drunk'), '<2:J. R.> saw <3:Eve> this Evening, not drunk');
  assert.deepEqual(split(''), []);
});
