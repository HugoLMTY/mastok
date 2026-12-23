import assert from 'node:assert/strict'
import { test } from 'node:test'
import { EMPTY_TRAIL, MAX_TRAIL, parseTrail, stepTrail, type TrailState } from './trail-core.ts'

const at = (trail: string[], ahead: string[] = []): TrailState => ({ trail, ahead })

test('home empties the trail', () => {
  assert.deepEqual(stepTrail(at(['a', 'b'], ['c']), null, true), EMPTY_TRAIL)
})

test('a followed link grows the trail and forgets what was ahead', () => {
  assert.deepEqual(stepTrail(at(['a'], ['z']), 'b', true), at(['a', 'b']))
})

test('a page already in the trail cuts there, followed or not', () => {
  assert.deepEqual(stepTrail(at(['a', 'b', 'c'], ['d']), 'a', false), at(['a'], ['b', 'c', 'd']))
  assert.deepEqual(stepTrail(at(['a', 'b', 'c']), 'b', true), at(['a', 'b'], ['c']))
})

test('a reload keeps the trail', () => {
  assert.deepEqual(stepTrail(at(['a', 'b']), 'b', false), at(['a', 'b']))
})

test('Forward after Back gives the pages back one by one', () => {
  const back = stepTrail(at(['a', 'b', 'c']), 'a', false)
  const forward = stepTrail(back, 'b', false)
  assert.deepEqual(forward, at(['a', 'b'], ['c']))
  assert.deepEqual(stepTrail(forward, 'c', false), at(['a', 'b', 'c']))
})

test('any other way in starts a new trail', () => {
  assert.deepEqual(stepTrail(at(['a', 'b'], ['c']), 'x', false), at(['x']))
})

test('the trail is capped', () => {
  let state = EMPTY_TRAIL
  for (let i = 0; i < MAX_TRAIL + 3; i++) state = stepTrail(state, `p${i}`, true)
  assert.equal(state.trail.length, MAX_TRAIL)
  assert.equal(state.trail[0], 'p3')
})

test('parseTrail drops what is malformed or unknown and never throws', () => {
  const known = (path: string) => path !== 'gone'
  for (const text of [null, '', 'nope{', 'null', '3', '"a"', '[]', '{}', '{"trail":"a"}'])
    assert.deepEqual(parseTrail(text, known), EMPTY_TRAIL, String(text))
  assert.deepEqual(parseTrail('{"trail":["a",2,null,"gone","b"],"ahead":["gone","c"]}', known), at(['a', 'b'], ['c']))
})
