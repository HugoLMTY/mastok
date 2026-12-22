import { defineComponent, h, onBeforeUnmount, onMounted, provide, ref, shallowRef, type PropType } from 'vue'
import type { AppDefinition, AppEmbed, AppRun, AppState, Apps } from 'gesture-os/apps'
import { appsKey, provideAppRun } from 'gesture-os/apps/vue'
import type { VueAppDefinition } from '../apps/vue-app'

/**
 * The element of one embed (a page `app`, or the backdrop of a grid page), drawn by MHome. Like MAppStage's host it gives itself to
 * the core (`embed.attach(el)` once mounted, `embed.attach(null)` when it goes) and:
 * - a definition with a `mount` gets an empty element: the application draws into it;
 * - a definition with no `mount` is drawn here: the host provides the run (`provideAppRun`, and `appsKey`, since `apps` may be a
 *   prop) and renders the `component` of a `vueApp` with `{ active, backdrop }` and its `props(run)`, else the default slot
 *   `{ active }`. It binds a placeholder instance at once, so a component that never calls `useAppRun` still leaves `starting`.
 * `active` is the run's own state (the core activates an embed when its page is the current one and no application is in front).
 * Keyed by the embed in MHome: an embed that is made again gets a new host. Internal.
 */
export const MHomeEmbed = defineComponent({
  name: 'MHomeEmbed',
  props: {
    apps: { type: Object as PropType<Apps<any>>, required: true },
    embed: { type: Object as PropType<AppEmbed>, required: true },
    app: { type: Object as PropType<AppDefinition<any, any> | null>, default: null },
    role: { type: String, required: true },
  },
  setup(props, { slots }) {
    const el = ref<HTMLElement | null>(null)
    const embed = props.embed
    const apps = props.apps
    const id = embed.run
    provide(appsKey, apps)
    provideAppRun(id)
    const mounts = typeof props.app?.mount === 'function'
    if (!mounts) apps.bind(id, { unmount() {} })
    const read = (): AppRun | null => apps.embeds().find((r) => r.run === id) ?? null
    const rec = shallowRef<AppRun | null>(read())
    const refresh = () => { rec.value = read() }
    const offs = [apps.on('runs', refresh), apps.on('state', (e) => e.run === id && refresh())]
    onMounted(() => embed.attach(el.value))
    onBeforeUnmount(() => {
      embed.attach(null)
      if (!mounts) apps.bind(id, null)
      offs.forEach((off) => off())
    })
    return () => {
      const run = rec.value
      const state: AppState | null = run?.state ?? null
      const active = state === 'active'
      const app = props.app
      const comp = (app as VueAppDefinition | null)?.component
      let content: unknown
      if (!mounts) {
        content = comp
          ? h(comp, { ...(run ? ((app as VueAppDefinition).props?.(run) ?? {}) : {}), active, backdrop: props.role === 'backdrop' })
          : slots.default?.({ active })
      }
      return h(
        'div',
        {
          ref: el,
          class: ['mhm-embed', `mhm-embed--${props.role}`, { 'mhm-embed--active': active }],
          'data-mhm-embed': id,
          'data-mhm-state': state ?? undefined,
          'data-gos-app': id,
          'data-gos-state': state ?? undefined,
          inert: active ? undefined : true,
        },
        content as never,
      )
    }
  },
})
