import { defineComponent, h, onBeforeUnmount, onMounted, provide, ref, type PropType, type VNodeChild } from 'vue'
import type { AppDefinition, AppRun, Apps } from 'gesture-os/apps'
import { appsKey, provideAppRun } from 'gesture-os/apps/vue'
import type { VueAppDefinition } from './vue-app'

/**
 * The element of one run, drawn by MAppStage. It gives itself to the core (`apps.attach(run, el)` once mounted, `attach(run, null)`
 * when it goes) and, for a definition with no `mount`, provides the run (`provideAppRun`, and `appsKey` when `apps` is a prop) to what it draws and binds a placeholder
 * instance at once, so the run leaves `starting` even if the component never calls `useAppRun` (which replaces it with its own hooks).
 * A definition with a `mount` gets an empty element: the application draws into it. Internal.
 */
export const MAppHost = defineComponent({
  name: 'MAppHost',
  props: {
    apps: { type: Object as PropType<Apps<any>>, required: true },
    run: { type: Object as PropType<AppRun>, required: true },
    app: { type: Object as PropType<AppDefinition<any, any> | null>, default: null },
    /** Draws the content of a run that has no `mount`. */
    draw: { type: Function as PropType<(run: AppRun, app: AppDefinition<any, any> | null, active: boolean) => VNodeChild>, required: true },
    /** False until the element has been on screen for a frame: it is then drawn faded out, so its arrival is a fade in. */
    settled: { type: Boolean, default: true },
  },
  setup(props) {
    const el = ref<HTMLElement | null>(null)
    const id = props.run.run
    provide(appsKey, props.apps)   // `apps` may be a prop: the application's `useAppRun` still finds it
    provideAppRun(id)
    const mounts = typeof props.app?.mount === 'function'
    if (!mounts) props.apps.bind(id, { unmount() {} })
    onMounted(() => props.apps.attach(id, el.value))
    onBeforeUnmount(() => {
      props.apps.attach(id, null)
      if (!mounts) props.apps.bind(id, null)
    })
    return () => {
      const run = props.run
      const active = run.state === 'active'
      const app = props.app
      return h(
        'div',
        {
          ref: el,
          class: ['ma-app', `ma-app--${run.state}`, { 'ma-app--active': active, 'ma-app--pre': !props.settled }],
          'data-ma-app': run.run,
          'data-ma-state': run.state,
          'data-gos-app': run.run,
          'data-gos-state': run.state,
          inert: active ? undefined : true,
        },
        mounts ? undefined : (props.draw(run, app, active) as VNodeChild & object),
      )
    }
  },
})

/** What a run with no `mount` draws when the stage has no `app` slot: the `component` of a `vueApp`, with `active` and its props. */
export function drawComponent(run: AppRun, app: AppDefinition<any, any> | null, active: boolean): VNodeChild {
  const comp = (app as VueAppDefinition | null)?.component
  if (!comp) return undefined
  return h(comp, { ...((app as VueAppDefinition).props?.(run) ?? {}), active })
}
