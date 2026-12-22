<template>
  <div class="demo">
    <header class="demo__bar">
      <button type="button" class="demo__btn" @click="dark = !dark">{{ dark ? 'Clair' : 'Sombre' }}</button>
      <span class="demo__me">{{ side === 'left' ? 'Écran de gauche' : 'Écran de droite' }}</span>
      <span class="demo__title">mastok/space · envoyer une fenêtre à l’autre écran ({{ targets.length ? 'relié' : 'ouvrez l’autre onglet' }})</span>
      <a class="demo__btn" :href="`?space=1&send=1&side=${other}`" target="_blank" rel="noopener">Ouvrir l’autre écran</a>
    </header>
    <div class="room">
      <div ref="frame" class="frame">
        <MSpacePage :space="space" :handoff="handoff" :spatial="spatial" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watchEffect } from 'vue'
import { createApps, elementBox } from 'gesture-os/apps'
import { broadcastTransport, createHandoff, createHandoffSpatial } from 'gesture-os/handoff'
import { createSpace, resolveSpaceProfile, type SpacePage } from 'gesture-os/space'
import { MSpacePage } from 'mastok/space'

// `?space=1&send=1&side=left|right`: two tabs side by side, each with its OWN free page. Drag a window by its bar to the edge that faces the
// other tab, or use its "Send to…" button. "Secret" is only known on the left: the right tab refuses it and it stays.
const query = new URLSearchParams(location.search)
const side = query.get('side') === 'right' ? 'right' : 'left'
const other = side === 'left' ? 'right' : 'left'
const dark = ref(!query.has('light'))
watchEffect(() => {
  document.body.classList.toggle('body--dark', dark.value)
  document.body.classList.toggle('body--light', !dark.value)
})

const picture = (color: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200"><rect width="320" height="200" fill="${color}"/><circle cx="90" cy="80" r="36" fill="white"/><path d="M0 200 130 90l70 70 50-40 70 80z" fill="black" opacity=".35"/></svg>`)}`
/**
 * The picture of an application for the card carried to the other screen: drawn small on a canvas with the theme's colours, a few KB
 * (gesture-os keeps at most 64 KB).
 */
function snapshotPicture(draw: (g: CanvasRenderingContext2D, token: (name: string) => string) => void): string | null {
  const canvas = document.createElement('canvas')
  canvas.width = 240
  canvas.height = 160
  const g = canvas.getContext('2d')
  if (!g) return null
  const style = getComputedStyle(document.body)
  draw(g, (name) => style.getPropertyValue(name).trim())
  return canvas.toDataURL('image/png')
}
/** A title on a ground of the theme: what the plain applications show. */
const titled = (text: string, color: string) => () => snapshotPicture((g, token) => {
  g.fillStyle = token('--card')
  g.fillRect(0, 0, 240, 160)
  g.fillStyle = token(color)
  g.fillRect(0, 0, 240, 36)
  g.fillStyle = token('--foreground')
  g.font = '600 28px sans-serif'
  g.textAlign = 'center'
  g.fillText(text, 120, 108)
})
const notesPicture = (text: string) => snapshotPicture((g, token) => {
  g.fillStyle = token('--card')
  g.fillRect(0, 0, 240, 160)
  g.fillStyle = token('--chart-4')
  g.fillRect(0, 0, 240, 20)
  g.fillStyle = token('--foreground')
  g.font = '18px sans-serif'
  ;(text || 'Notes vides').split('\n').slice(0, 5).forEach((line, i) => g.fillText(line, 12, 48 + i * 24))
})
/** The photo itself, small, after a moment: an application may take some time to draw, the card shows its glyph until then. */
const photoPicture = (source: string) => async (): Promise<string | null> => {
  const image = new Image()
  image.src = source
  await Promise.all([image.decode(), new Promise((done) => setTimeout(done, 200))])
  return snapshotPicture((g) => g.drawImage(image, 0, 0, 240, 160))
}

const apps = createApps({ box: elementBox })
apps.register({
  id: 'notes', name: 'Notes', icon: 'file-text', color: 'var(--chart-4)',
  sizes: { min: { width: 200, height: 140 }, initial: { width: 300, height: 200 } },
  mount(el, ctx) {
    const area = document.createElement('textarea')
    area.setAttribute('data-gos-no-grab', '')
    area.setAttribute('aria-label', 'Notes')
    area.placeholder = 'Écrivez ici, puis envoyez la fenêtre'
    area.style.cssText = 'box-sizing:border-box;width:100%;height:100%;padding:12px;border:0;resize:none;background:var(--card);color:var(--foreground);font:inherit'
    area.value = (ctx.state as { text?: string } | null)?.text ?? ''
    el.appendChild(area)
    return { snapshot: () => ({ text: area.value }), thumbnail: () => notesPicture(area.value), unmount: () => area.remove() }
  },
})
const simple = (id: string, name: string, icon: string, color: string, thumbnail: () => string | null | Promise<string | null>, background: string | null = null) => ({
  id, name, icon, color,
  sizes: { min: { width: 180, height: 120 }, initial: { width: 260, height: 180 } },
  mount(el: HTMLElement) {
    const root = document.createElement('div')
    root.style.cssText = `box-sizing:border-box;width:100%;height:100%;display:grid;place-items:center;background:${background ? `url("${background}") center / cover` : 'var(--card)'};color:var(--foreground);font:600 18px sans-serif`
    root.textContent = background ? '' : name
    el.appendChild(root)
    return { unmount: () => root.remove(), thumbnail }
  },
})
const photo = picture('#2a7ab8')
apps.register(simple('photo', 'Photo', 'image', 'var(--chart-5)', photoPicture(photo), photo))
apps.register(simple('clock', 'Horloge', 'clock', 'var(--chart-3)', titled('Horloge', '--chart-3')))
if (side === 'left') apps.register(simple('secret', 'Secret', 'lock', 'var(--chart-2)', titled('Secret', '--chart-2')))

const win = (id: string, app: string, x: number, y: number, width: number, height: number) => ({ id, kind: 'window' as const, app, width, height, at: { to: 'page' as const, corner: 'top-left' as const, x, y } })
const START: SpacePage = {
  v: 1,
  elements: (side === 'left'
    ? [win('n', 'notes', 40, 40, 300, 200), win('p', 'photo', 120, 290, 260, 180), win('s', 'secret', 420, 60, 260, 160)]
    : [win('c', 'clock', 320, 300, 260, 180)]) as never,
}
const space = createSpace({ page: START, profile: resolveSpaceProfile('desktop'), view: { width: 1000, height: 700 }, apps })
space.on('commit', (e) => space.setPage(e.page))
const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') space.cancel() } // the playground's own key

const frame = useTemplateRef<HTMLElement>('frame')
const transport = broadcastTransport({ name: side === 'left' ? 'Écran gauche' : 'Écran droit' })
const handoff = createHandoff({ transport })
const spatial = createHandoffSpatial({ handoff, transport, device: side, size: () => ({ width: frame.value?.clientWidth ?? 1000, height: frame.value?.clientHeight ?? 700 }) })
spatial.place({ x: 0, y: 0, width: 320, height: 200 }, 'left')
spatial.place({ x: 330, y: 0, width: 320, height: 200 }, 'right')
const targets = shallowRef(handoff.targets())
const offTargets = handoff.on('targets', () => (targets.value = handoff.targets()))

onMounted(() => { addEventListener('keydown', onKey); document.body.classList.add('space-demo') })
onBeforeUnmount(() => {
  removeEventListener('keydown', onKey)
  document.body.classList.remove('space-demo')
  offTargets()
  spatial.destroy()
  handoff.destroy()
  space.destroy()
  apps.destroy()
})
const budget = (n: number) => space.setProfile(resolveSpaceProfile('desktop', { animated: n, mounted: n }))
;(window as unknown as { __send: unknown }).__send = { space, apps, handoff, spatial, budget }
</script>

<style scoped>
.demo { display: flex; flex-direction: column; height: 100dvh; background: var(--background); color: var(--foreground); }
.demo__bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 8px 120px 8px 12px; border-bottom: 1px solid var(--border); }
.demo__title { flex: 1 1 160px; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; color: var(--muted-foreground); }
.demo__btn { display: inline-flex; align-items: center; min-height: 44px; padding: 0 14px; border: 1px solid var(--border); border-radius: 22px; corner-shape: round; background: var(--card); color: var(--foreground); font: inherit; font-size: 13px; text-decoration: none; cursor: pointer; }
.demo__me { padding: 4px 12px; border: 1px solid var(--border); border-radius: 16px; corner-shape: round; font-size: 13px; font-weight: 600; }
.room { position: relative; flex: 1; min-height: 0; padding: 8px; }
.frame { position: relative; width: 100%; height: 100%; overflow: hidden; border: 1px solid var(--border); border-radius: 16px; corner-shape: squircle; background: var(--background); }
</style>
<style>
body.space-demo .lang { left: auto; right: 12px; transform: none; }
</style>
