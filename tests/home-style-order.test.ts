import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// MHome places two child components whose own roots say `position: relative`. With one class on each side, the order of
// the style sheets in a bundle decides: MHome's rules must outrank by specificity.
describe('MHome styles', () => {
  const src = readFileSync(resolve(process.cwd(), 'src/home/MHome.vue'), 'utf8')

  it.each(['mhm__pages', 'mhm__nav'])('places .%s with more than its own class', (name) => {
    expect(src).toMatch(new RegExp(`^\\.mhm \\.${name} \\{\\n  position: absolute;`, 'm'))
    expect(src).not.toMatch(new RegExp(`^\\.${name} \\{\\n  position:`, 'm'))
  })
})
