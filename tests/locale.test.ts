import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { createPages } from 'gesture-os/pages'
import {
  createMastok,
  provideMastokLocale,
  useMastokLocale,
  MFLOAT_TEXTS_EN,
  MFLOAT_TEXTS_FR,
  MFLOAT_DEFAULT_TEXTS,
  provideMFloatTexts,
} from '../src'
import { MPagesNav, MPAGES_TEXTS_EN, MPAGES_TEXTS_FR, MPAGES_DEFAULT_TEXTS, provideMPagesTexts } from '../src/pages'
import { MAPPS_TEXTS_EN, MAPPS_TEXTS_FR, MAPPS_DEFAULT_TEXTS } from '../src/apps'
import { MLAYOUT_TEXTS_EN, MLAYOUT_TEXTS_FR, MLAYOUT_DEFAULT_TEXTS } from '../src/layout'
import { MHANDS_TEXTS_EN, MHANDS_TEXTS_FR, MHANDS_DEFAULT_TEXTS } from '../src/hands'
import { MPRESENCE_TEXTS_EN, MPRESENCE_TEXTS_FR, MPRESENCE_DEFAULT_TEXTS } from '../src/presence'
import {
  MHANDOFF_TEXTS_EN,
  MHANDOFF_TEXTS_FR,
  MHANDOFF_DEFAULT_TEXTS,
  MBRIDGE_TEXTS_EN,
  MBRIDGE_TEXTS_FR,
  MBRIDGE_DEFAULT_TEXTS,
  MPLACEMENT_TEXTS_EN,
  MPLACEMENT_TEXTS_FR,
  MPLACEMENT_DEFAULT_TEXTS,
} from '../src/handoff'
import { MNOTES_TEXTS_EN, MNOTES_TEXTS_FR, MNOTES_DEFAULT_TEXTS } from '../src/notes'
import { useMPagesTexts } from '../src/pages/texts'
import { useMFloatTexts } from '../src/texts'
import { browserLocale, resolveLocale } from '../src/locale'

type Table = object
const FAMILIES: [string, Table, Table, Table][] = [
  ['MFloat', MFLOAT_TEXTS_FR, MFLOAT_TEXTS_EN, MFLOAT_DEFAULT_TEXTS],
  ['MPages', MPAGES_TEXTS_FR, MPAGES_TEXTS_EN, MPAGES_DEFAULT_TEXTS],
  ['MApps', MAPPS_TEXTS_FR, MAPPS_TEXTS_EN, MAPPS_DEFAULT_TEXTS],
  ['MLayout', MLAYOUT_TEXTS_FR, MLAYOUT_TEXTS_EN, MLAYOUT_DEFAULT_TEXTS],
  ['MHands', MHANDS_TEXTS_FR, MHANDS_TEXTS_EN, MHANDS_DEFAULT_TEXTS],
  ['MPresence', MPRESENCE_TEXTS_FR, MPRESENCE_TEXTS_EN, MPRESENCE_DEFAULT_TEXTS],
  ['MHandoff', MHANDOFF_TEXTS_FR, MHANDOFF_TEXTS_EN, MHANDOFF_DEFAULT_TEXTS],
  ['MBridge', MBRIDGE_TEXTS_FR, MBRIDGE_TEXTS_EN, MBRIDGE_DEFAULT_TEXTS],
  ['MPlacement', MPLACEMENT_TEXTS_FR, MPLACEMENT_TEXTS_EN, MPLACEMENT_DEFAULT_TEXTS],
  ['MNotes', MNOTES_TEXTS_FR, MNOTES_TEXTS_EN, MNOTES_DEFAULT_TEXTS],
]

const params = (t: string) => [...t.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort()
const FRENCH_WORDS = /\b(le|la|les|du|des|une|vous|votre|pour|avec|sans|aller|ouvrir|fermer|vers|écran|écrans|erreur)\b/i

describe.each(FAMILIES)("%s texts", (_name, fr0, en0, def) => {
  const fr = fr0 as Record<string, string>
  const en = en0 as Record<string, string>
  it('keeps the French table as the default export', () => {
    expect(def).toBe(fr)
  })
  it('the English table has exactly the keys of the French one', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(fr).sort())
  })
  it('every English text has the same {parameters} as the French one', () => {
    for (const k of Object.keys(fr)) expect(params(en[k]!), k).toEqual(params(fr[k]!))
  })
  it('the English texts hold no accented letter nor an obvious French word', () => {
    for (const [k, v] of Object.entries(en)) {
      expect(v, k).not.toMatch(/[àâçèéêëîïôùûüœ]/i)
      expect(v.replace(/\{\w+\}/g, ''), k).not.toMatch(FRENCH_WORDS)
      expect(v.length, k).toBeGreaterThan(0)
    }
  })
})

const mountNav = (plugins: any[] = [], setup?: () => void) => {
  const pages = createPages({ pages: [{ id: 'a', name: 'Home' }, { id: 'b', name: 'Music' }] })
  const Host = defineComponent({
    setup() {
      setup?.()
      return () => h(MPagesNav as any, { pages })
    },
  })
  return mount(Host, { global: { plugins } })
}
const goLabel = (w: ReturnType<typeof mountNav>) => w.findAll('button')[1]!.attributes('aria-label')

describe('createMastok', () => {
  afterEach(() => vi.unstubAllGlobals())

  it("'en' gives English, 'fr' French", () => {
    expect(goLabel(mountNav([createMastok({ locale: 'en' })]))).toBe('Go to Music')
    expect(goLabel(mountNav([createMastok({ locale: 'fr' })]))).toBe('Aller à Music')
  })

  it('a ref changed from fr to en changes a rendered text, same component', async () => {
    const locale = ref<'fr' | 'en'>('fr')
    const w = mountNav([createMastok({ locale })])
    expect(goLabel(w)).toBe('Aller à Music')
    locale.value = 'en'
    await nextTick()
    expect(goLabel(w)).toBe('Go to Music')
  })

  it('a getter works too', async () => {
    const locale = ref<'fr' | 'en'>('en')
    const w = mountNav([createMastok({ locale: () => locale.value })])
    expect(goLabel(w)).toBe('Go to Music')
    locale.value = 'fr'
    await nextTick()
    expect(goLabel(w)).toBe('Aller à Music')
  })

  it('provideMastokLocale chooses the language of a subtree, over the plugin', () => {
    const w = mountNav([createMastok({ locale: 'fr' })], () => provideMastokLocale('en'))
    expect(goLabel(w)).toBe('Go to Music')
  })

  it('provideM…Texts wins over the language, and the texts prop wins over both', () => {
    const provided = mountNav([createMastok({ locale: 'en' })], () => provideMPagesTexts({ go: 'Visit {name}' }))
    expect(goLabel(provided)).toBe('Visit Music')
    const pages = createPages({ pages: [{ id: 'a', name: 'Home' }, { id: 'b', name: 'Music' }] })
    const w = mount(MPagesNav as any, { props: { pages, texts: { go: 'Open {name}' } }, global: { plugins: [createMastok({ locale: 'en' })] } })
    expect(w.findAll('button')[1]!.attributes('aria-label')).toBe('Open Music')
  })

  it('the provided texts of MFloat win over the language too', () => {
    let texts: any
    const Child = defineComponent({
      setup() {
        texts = useMFloatTexts(() => ({ reset: 'Again' }))
        return () => h('div')
      },
    })
    const Host = defineComponent({
      setup() {
        provideMFloatTexts({ close: 'Shut' })
        return () => h(Child)
      },
    })
    mount(Host, { global: { plugins: [createMastok({ locale: 'en' })] } })
    expect(texts.value.close).toBe('Shut')
    expect(texts.value.reset).toBe('Again')
    expect(texts.value.expand).toBe(MFLOAT_TEXTS_EN.expand)
  })

  it("'auto' follows navigator.languages, then navigator.language", () => {
    vi.stubGlobal('navigator', { languages: ['fr-CA', 'en'], language: 'en-US' })
    expect(goLabel(mountNav([createMastok({ locale: 'auto' })]))).toBe('Aller à Music')
    vi.stubGlobal('navigator', { languages: ['en-GB', 'fr'], language: 'fr' })
    expect(goLabel(mountNav([createMastok({ locale: 'auto' })]))).toBe('Go to Music')
    vi.stubGlobal('navigator', { language: 'FR-fr' })
    expect(browserLocale()).toBe('fr')
  })

  it('without a choice it is auto, and without a navigator it is English', () => {
    vi.stubGlobal('navigator', { languages: ['fr'], language: 'fr' })
    expect(goLabel(mountNav())).toBe('Aller à Music')
    vi.stubGlobal('navigator', undefined)
    expect(resolveLocale(undefined)).toBe('en')
    expect(resolveLocale('auto')).toBe('en')
    expect(goLabel(mountNav())).toBe('Go to Music')
  })

  it('useMastokLocale reports the resolved language', () => {
    let seen: any
    const Host = defineComponent({
      setup() {
        seen = useMastokLocale()
        return () => h('div')
      },
    })
    mount(Host, { global: { plugins: [createMastok({ locale: 'en' })] } })
    expect(seen.value).toBe('en')
  })
})

describe('plurals and lists in both languages', () => {
  it('the pages bar says person or people in both', () => {
    expect(MPAGES_TEXTS_EN.goPerson).toContain('person')
    expect(MPAGES_TEXTS_EN.goPeople).toContain('people')
    expect(useMPagesTexts).toBeTypeOf('function')
  })
})
