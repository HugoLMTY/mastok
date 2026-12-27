import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/** The value imports from gesture-os that the written documentation shows: each name must be exported by its entry. */
const docs = readdirSync('docs').filter((f) => f.endsWith('.md'))
const imports = docs.flatMap((file) =>
  [...readFileSync(`docs/${file}`, 'utf8').matchAll(/^\s*import\s+\{([^}]*)\}\s+from\s+'(gesture-os[^']*)'/gm)].map((m) => ({
    file,
    entry: m[2]!,
    names: m[1]!.split(',').map((n) => n.trim().split(/\s+as\s+/)[0]!).filter((n) => n && !n.startsWith('type ')),
  })),
)

describe('the imports from gesture-os shown in docs/', () => {
  it('name only what the entry exports', async () => {
    const missing: string[] = []
    for (const { file, entry, names } of imports) {
      const module = await import(/* @vite-ignore */ entry)
      for (const name of names) if (!(name in module)) missing.push(`docs/${file}: ${name} from ${entry}`)
    }
    expect(imports.length).toBeGreaterThan(0)
    expect(missing).toEqual([])
  })
})
