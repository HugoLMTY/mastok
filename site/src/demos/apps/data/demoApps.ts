/** Two small applications: a Vue one (a counter) and one that draws into its host with `mount` (a canvas). */
import { watch } from 'vue'
import { createApps } from 'gesture-os/apps'
import { Hash, Palette } from '@lucide/vue'
import { useMastokLocale } from 'mastok'
import { vueApp } from 'mastok/apps'
import Counter from './Counter.vue'

export const icons = (name: string) => (name === 'hash' ? Hash : name === 'palette' ? Palette : undefined)

export function createDemoApps() {
  const apps = createApps()
  const locale = useMastokLocale()
  apps.register(vueApp({ id: 'counter', name: 'Counter', icon: 'hash', color: '#0c7f78', component: Counter, props: () => ({ close: () => apps.home() }) }))
  apps.register({
    id: 'paint',
    name: 'Dots',
    icon: 'palette',
    color: '#7c3aed',
    mount(el) {
      const canvas = document.createElement('canvas')
      canvas.style.cssText = 'display:block;width:100%;height:100%;background:#111827'
      el.appendChild(canvas)
      const g = canvas.getContext('2d')!
      let frame = 0
      let t = 0
      const size = () => { canvas.width = Math.max(1, el.clientWidth); canvas.height = Math.max(1, el.clientHeight) }
      const draw = () => {
        t += 0.02
        g.fillStyle = 'rgba(17,24,39,0.15)'
        g.fillRect(0, 0, canvas.width, canvas.height)
        for (let i = 0; i < 6; i++) {
          g.fillStyle = `hsl(${i * 55 + t * 20} 80% 62%)`
          g.beginPath()
          g.arc(canvas.width * (0.5 + 0.35 * Math.cos(t + i)), canvas.height * (0.5 + 0.35 * Math.sin(t * 1.3 + i)), 10 + i * 3, 0, 7)
          g.fill()
        }
        frame = requestAnimationFrame(draw)
      }
      size()
      draw()
      return {
        pause: () => cancelAnimationFrame(frame),
        resume: () => { cancelAnimationFrame(frame); draw() },
        resize: size,
        thumbnail: () => canvas.toDataURL('image/jpeg', 0.6),
        unmount: () => { cancelAnimationFrame(frame); canvas.remove() },
      }
    },
  })
  watch(locale, () => {
    const fr = locale.value === 'fr'
    apps.update('counter', { name: fr ? 'Compteur' : 'Counter' })
    apps.update('paint', { name: fr ? 'Points' : 'Dots' })
  }, { immediate: true })
  return apps
}
