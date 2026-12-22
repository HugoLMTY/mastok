/**
 * One demo alone on its page:
 * - `stage.html?demo=<StageId>`: a scene of the playground;
 * - `stage.html?live=<entry>/<Name>.<id>`: a demo of `src/demos`.
 * Both take `&locale=en|fr` and `&light` (dark without it, as the playground reads it).
 */
import { createApp, type Component } from 'vue'
import { createMastok, type MastokLocale } from 'mastok'
import '@pg/css/_anubis.scss'
import '@pg/css/app.scss'
import './css/brand.scss'
import './css/ground.scss'
import { locale } from '@pg/locale'
import type { StageId } from './contract'

type Loader = () => Promise<{ default: Component }>

const scenes: Record<StageId, Loader> = {
  float: () => import('@pg/App.vue'),
  layout: () => import('@pg/LayoutPage.vue'),
  pages: () => import('@pg/PagesDemo.vue'),
  home: () => import('@pg/HomeDemo.vue'),
  apps: () => import('@pg/AppsDemo.vue'),
  space: () => import('@pg/SpaceDemo.vue'),
  drag: () => import('@pg/DragDemo.vue'),
  presence: () => import('@pg/PresenceDemo.vue'),
  places: () => import('@pg/PlacesDemo.vue'),
  handoff: () => import('@pg/HandoffDemo.vue'),
  spatial: () => import('@pg/SpatialDemo.vue'),
  placement: () => import('@pg/PlacementDemo.vue'),
  bridge: () => import('@pg/BridgeDemo.vue'),
  hands: () => import('@pg/HandsDemo.vue'),
}
const demos = import.meta.glob<{ default: Component }>('./demos/*/*.vue')

const query = new URLSearchParams(location.search)
locale.value = (query.get('locale') === 'fr' ? 'fr' : 'en') satisfies MastokLocale
document.documentElement.lang = locale.value
document.body.className = query.has('light') ? 'body--light' : 'body--dark'

const live = query.get('live')
const load = live ? demos[`./demos/${live}.vue`] : scenes[query.get('demo') as StageId]
if (load) load().then((m) => createApp(m.default).use(createMastok({ locale })).mount('#app'))
else document.body.textContent = 'Unknown demo.'
