import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// happy-dom draws nothing: the rules are read from the source. The box that opens and closes a dock, strip or sheet had
// 16 px of shadow room on every side, while its zone is 8 px from the edge of the view: it stuck out of the host by 8 px.
describe('the box of a block that opens and closes stays inside the host', () => {
  const src = readFileSync(resolve(process.cwd(), 'src/layout/MLayoutReveal.vue'), 'utf8')
  const rule = (selector: string) => src.match(new RegExp(`\\n${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]*)\\}`))?.[1] ?? ''

  it('takes no room at the sides (a clip on the y axis leaves the sides visible)', () => {
    const box = rule('.ml-reveal__in')
    expect(box).toMatch(/padding: var\(--_ml-room-top\) 0 var\(--_ml-room-bottom\);/)
    expect(box).toMatch(/overflow-x: visible;/)
  })

  it('takes no more room towards the edge than the zone is from it', () => {
    expect(rule('.ml-reveal__in')).toContain('--_ml-edge-room: min(16px, calc(var(--ml-inset-bottom, 0px) + var(--ml-edge, 8px)));')
    expect(rule('.ml-reveal--top .ml-reveal__in')).toContain('--_ml-edge-room: min(16px, calc(var(--ml-inset-top, 0px) + var(--ml-edge, 8px)));')
  })

  it('gives up the room of the closed slide on that side', () => {
    expect(rule('.ml-reveal:not(.is-open) > .ml-reveal__in')).toContain('--_ml-slide: 8px;')
    expect(rule('.ml-reveal__in')).toContain('--_ml-room-bottom: max(0px, calc(var(--_ml-edge-room) - var(--_ml-slide)));')
  })

  it('closes the gap of the top lane under the block, not by moving it towards the edge', () => {
    expect(rule('.ml-reveal--top')).toContain('margin-top: 0;')
    expect(rule('.ml-reveal--top')).toContain('margin-bottom: calc(var(--ml-lane-gap, 8px) * -1);')
  })
})
