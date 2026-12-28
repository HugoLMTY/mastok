<template>
  <article class="s-page">
    <p class="s-label">{{ path }} · {{ type.kind }}</p>
    <h1>{{ type.name }}</h1>
    <p v-if="type.doc" class="s-lead"><Inline :text="type.doc" /></p>

    <div class="s-line s-type-import">
      <pre tabindex="0"><code v-html="highlight(importLine)" /></pre>
      <CopyButton :text="importLine" />
    </div>

    <div class="s-pre s-declaration">
      <pre tabindex="0"><code v-html="declaration" /></pre>
    </div>

    <section v-if="type.members" class="s-api" :aria-labelledby="uid">
      <h2 :id="uid">{{ t.members }} <span class="s-count">{{ type.members.length }}</span></h2>
      <table class="s-table s-table--members">
        <thead>
          <tr>
            <th scope="col" class="s-col-name">{{ t.name }}</th>
            <th scope="col" class="s-col-type">{{ t.type }}</th>
            <th scope="col" class="s-col-doc">{{ t.description }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(member, i) in type.members" :key="i">
            <th scope="row">
              <code class="s-name">{{ member.name }}</code>
              <span v-if="member.optional" class="s-required">{{ t.optional }}</span>
            </th>
            <td :data-label="t.type"><TypeCode :code="member.type" :refs="type.refs" :self="type.name" /></td>
            <td :data-label="t.description" :class="{ 's-empty': !member.doc }">
              <span v-if="member.doc"><Inline :text="member.doc" /></span>
              <span v-else aria-hidden="true">–</span>
            </td>
          </tr>
        </tbody>
      </table>
    </section>

    <section v-if="usedBy.length" class="s-related">
      <h2>{{ t.usedBy }}</h2>
      <ul>
        <li v-for="other in usedBy" :key="other.name">
          <a class="s-btn" :href="hrefOf(other)">{{ other.name }}</a>
        </li>
      </ul>
    </section>

    <p>
      <a class="s-doc" :href="`${REPOSITORY}/blob/main/${type.file}#L${type.line}`" target="_blank" rel="noopener">
        {{ t.source }}
        <ExternalLink :size="15" aria-hidden="true" />
      </a>
    </p>
  </article>
</template>

<script setup lang="ts">
import { computed, useId } from 'vue'
import { ExternalLink } from '@lucide/vue'
import type { TypePage, TypeRef } from '../contract'
import CopyButton from './CopyButton.vue'
import Inline from './Inline.vue'
import TypeCode from './TypeCode.vue'
import { highlight } from './highlight'
import { t } from './i18n'
import { linkerFor } from './refs'
import { api, entryOf, hrefOf, pages, types } from './registry'
import { REPOSITORY } from './repository'

const props = defineProps<{ type: TypePage }>()
const uid = useId()

const path = computed(() => entryOf(props.type.entry).path)
const importLine = computed(() => `import type { ${props.type.name} } from '${path.value}'`)
const declaration = computed(() => highlight(props.type.declaration, linkerFor(props.type.refs, props.type.name)))

const names = (refs: Record<string, TypeRef>) => Object.values(refs).some((ref) => ref.to === 'type' && ref.name === props.type.name)
/** The components and the types that write this name. */
const usedBy = computed(() => [
  ...pages.filter((page) =>
    [page.name, ...(page.functions ?? [])].some((name) => names(api.components[name]?.refs ?? api.functions[name]?.refs ?? {})),
  ),
  ...types.filter((type) => type.name !== props.type.name && names(type.refs)),
])
</script>
