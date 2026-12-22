import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// happy-dom draws nothing: the rule is read from the source. A slot of the rail clipped at rest cut the tiles' glass shadow
// 16 px above and below each tile, which drew hard horizontal bands beside the column (seen in Teardown).
describe('the slots of the rail', () => {
  const src = readFileSync(resolve(process.cwd(), 'src/layout/MLayoutRail.vue'), 'utf8')
  const rule = (selector: string) => src.match(new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]*)\\}`))?.[1] ?? ''

  it('do not clip at rest', () => {
    const rest = rule('.ml-rail__slot-in')
    expect(rest).toMatch(/overflow: visible;/)
    expect(rest).not.toMatch(/clip/)
  })

  it('clip only while they open or close', () => {
    const moving = rule('.ml-slot-enter-active > .ml-rail__slot-in,\n.ml-slot-leave-active > .ml-rail__slot-in')
    expect(moving).toMatch(/overflow-y: clip;/)
    expect(moving).toMatch(/overflow-x: visible;/)
  })
})
