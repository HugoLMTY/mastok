import { describe, expect, it } from 'vitest'
import type { GridLimits } from 'gesture-os/grid'
import type { HomeDoc, HomeTile } from 'gesture-os/home'
import { addedTile, freeTileId, openChoices, tilesAt, withPlan } from '../src/home/edit-plan'

const limits: GridLimits = { columns: 4, rows: 4 }
const tile = (id: string, col: number, row: number, width = 1, height = 1): HomeTile => ({ id, type: 'widget', ref: id, col, row, width, height })
const doc = (tiles: HomeTile[]): HomeDoc => ({ v: 1, pages: [{ id: 'main', kind: 'grid', tiles }, { id: 'other', kind: 'grid', tiles: [] }] })

describe('home edit plan', () => {
  it('draws the tiles where the plan puts them and keeps the others', () => {
    const a = tile('a', 0, 0)
    const b = tile('b', 1, 0)
    const shown = tilesAt([a, b], [{ id: 'a', col: 2, row: 1, width: 2, height: 1 }])
    expect(shown[0]).toEqual({ ...a, col: 2, row: 1, width: 2, height: 1 })
    expect(shown[1]).toBe(b)
    expect(tilesAt([a, b], null)).toEqual([a, b])
  })

  it('writes a plan in the document, moved and pushed tiles together', () => {
    const d = doc([tile('a', 0, 0), tile('b', 0, 1), tile('c', 3, 3)])
    const next = withPlan(d, 'main', d.pages[0]!.tiles, [
      { id: 'a', col: 0, row: 1, width: 1, height: 1 },
      { id: 'b', col: 0, row: 2, width: 1, height: 1 },
      { id: 'c', col: 3, row: 3, width: 1, height: 1 },
    ], false)
    expect(next.pages[0]!.tiles.map((t) => [t.id, t.col, t.row])).toEqual([['a', 0, 1], ['b', 0, 2], ['c', 3, 3]])
    expect(next.pages[0]!.tiles[0]!.ref).toBe('a')
    expect(next.pages[1]).toBe(d.pages[1])
  })

  it('gives the same document back when the plan changes nothing', () => {
    const d = doc([tile('a', 0, 0)])
    expect(withPlan(d, 'main', d.pages[0]!.tiles, [{ id: 'a', col: 0, row: 0, width: 1, height: 1 }], false)).toBe(d)
  })

  it('writes a landscape plan transposed back on a page that follows its portrait layout', () => {
    const d = doc([tile('a', 0, 0, 1, 2)])
    const shown: HomeTile[] = [{ ...tile('a', 0, 0, 2, 1) }]
    const next = withPlan(d, 'main', shown, [{ id: 'a', col: 2, row: 1, width: 2, height: 1 }], true)
    expect(next.pages[0]!.tiles[0]).toMatchObject({ col: 1, row: 2, width: 1, height: 2 })
    expect(next.pages[0]!.landscape).toBeUndefined()
  })

  it('finds a free id', () => {
    expect(freeTileId([], 'clock')).toBe('clock')
    expect(freeTileId([{ id: 'clock' }, { id: 'clock-2' }], 'clock')).toBe('clock-3')
  })

  it('offers what is not on the page yet', () => {
    const choices = [
      { type: 'widget' as const, ref: 'clock', name: 'Clock' },
      { type: 'app' as const, ref: 'clock', name: 'Clock app', id: 'app-clock' },
      { type: 'widget' as const, ref: 'notes', name: 'Notes' },
    ]
    const tiles = [tile('clock', 0, 0)]
    expect(openChoices(choices, tiles, true).map((c) => c.name)).toEqual(['Clock app', 'Notes'])
    expect(openChoices(choices, tiles, false).map((c) => c.name)).toEqual(['Clock', 'Clock app', 'Notes'])
    expect(openChoices(choices, [{ ...tile('app-clock', 0, 0), type: 'app', ref: 'x' }], false).map((c) => c.name)).toEqual(['Clock', 'Notes'])
  })

  it('adds a tile at the first free place, smaller when the size asked does not fit, never when the page is full', () => {
    const sized: GridLimits = { columns: 2, rows: 2, sizeOf: () => ({ min: { w: 1, h: 1 }, max: { w: 2, h: 2 } }) }
    const first = addedTile([], { type: 'widget', ref: 'clock', name: 'Clock', width: 2, height: 1, options: { big: true } }, sized)
    expect(first).toEqual({ id: 'clock', type: 'widget', ref: 'clock', col: 0, row: 0, width: 2, height: 1, options: { big: true } })
    const tiles = [tile('a', 0, 0, 2, 1), tile('b', 0, 1)]
    const small = addedTile(tiles, { type: 'widget', ref: 'clock', name: 'Clock', width: 2, height: 1 }, sized)
    expect(small).toMatchObject({ col: 1, row: 1, width: 1, height: 1 })
    // The largest size under the one asked that still fits: 3 × 2 asked, a 2 × 2 hole left.
    expect(addedTile([tile('a', 0, 0, 4, 2), tile('b', 0, 2, 2, 2)], { type: 'widget', ref: 'big', name: 'Big', width: 3, height: 2 }, limits)).toMatchObject({ col: 2, row: 2, width: 2, height: 2 })
    expect(addedTile([tile('a', 0, 0, 2, 2)], { type: 'widget', ref: 'clock', name: 'Clock' }, sized)).toBeNull()
    expect(addedTile([tile('clock', 0, 0)], { type: 'widget', ref: 'clock', name: 'Clock' }, limits)!.id).toBe('clock-2')
  })
})
