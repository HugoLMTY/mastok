import type { Component } from 'vue'
import type { AppDefinition, AppRun } from 'gesture-os/apps'

/**
 * An application drawn by the renderer, in Vue: a definition with no `mount`. `MAppStage` renders `component` in the run's host
 * (with the prop `active`, then whatever `props(run)` returns) and binds the run, so the component draws itself and the core
 * keeps its state. Inside it, `useAppRun(hooks)` (gesture-os/apps/vue) gives the core the hooks (`pause`, `resume`, `snapshot`,
 * `thumbnail`…) and the run's state. A `mount` of your own wins: the host is then handed to it, and `component` is not used.
 */
export interface VueAppDefinition<S = unknown, X = unknown> extends AppDefinition<S, X> {
  component: Component
  /** The props of `component`, read at every render (`active` is always given, and cannot be overridden). */
  props?: (run: AppRun) => Record<string, unknown>
}

/** Declares a Vue application: returns its definition as is (the type is the point), ready for `apps.register`. */
export function vueApp<S = unknown, X = unknown>(def: VueAppDefinition<S, X>): VueAppDefinition<S, X> {
  return def
}
