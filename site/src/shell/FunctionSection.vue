<!-- The body of a `function` page: each function's signature and arguments, then the members of the types that go with it. -->
<template>
  <section v-for="fn in functions" :key="fn.name" class="s-api" :aria-labelledby="`${uid}-${fn.name}`">
    <h2 :id="`${uid}-${fn.name}`"><code>{{ fn.name }}</code></h2>
    <p><Inline :text="fn.doc" /></p>
    <div class="s-pre s-declaration">
      <pre tabindex="0"><code v-html="fn.html" /></pre>
    </div>
    <table class="s-table s-table--args">
      <thead>
        <tr>
          <th scope="col" class="s-col-name">{{ t.arguments }}</th>
          <th scope="col" class="s-col-type">{{ t.type }}</th>
          <th scope="col" class="s-col-default">{{ t.default }}</th>
          <th scope="col" class="s-col-doc">{{ t.description }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="arg in fn.args" :key="arg.name">
          <th scope="row">
            <code class="s-name">{{ arg.name }}</code>
            <span v-if="arg.required" class="s-required">{{ t.required }}</span>
          </th>
          <td :data-label="t.type"><TypeCode :code="arg.type" :refs="fn.refs" :self="fn.name" /></td>
          <td :data-label="t.default" :class="{ 's-empty': !arg.default }">
            <TypeCode v-if="arg.default" :code="arg.default" :refs="fn.refs" :self="fn.name" />
            <span v-else aria-hidden="true">–</span>
          </td>
          <td :data-label="t.description" :class="{ 's-empty': !arg.doc }">
            <span v-if="arg.doc"><Inline :text="arg.doc" /></span>
            <span v-else aria-hidden="true">–</span>
          </td>
        </tr>
      </tbody>
    </table>
  </section>

  <section v-for="type in members" :key="type.name" class="s-api" :aria-labelledby="`${uid}-${type.name}`">
    <h2 :id="`${uid}-${type.name}`">
      <a class="s-ref" :href="hrefOf(type)">{{ type.name }}</a> <span v-if="type.members?.length" class="s-count">{{ type.members.length }}</span>
    </h2>
    <p v-if="type.doc"><Inline :text="type.doc" /></p>
    <!-- A union has no members of its own: its declaration says what it is. -->
    <p v-if="!type.members?.length"><TypeCode :code="type.declaration" :refs="type.refs" :self="type.name" /></p>
    <table v-else class="s-table s-table--members">
      <thead>
        <tr>
          <th scope="col" class="s-col-name">{{ t.name }}</th>
          <th scope="col" class="s-col-type">{{ t.type }}</th>
          <th v-if="type.described" scope="col" class="s-col-doc">{{ t.description }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(member, i) in type.members" :key="i">
          <th scope="row">
            <code class="s-name">{{ member.name }}</code>
            <span v-if="member.optional" class="s-required">{{ t.optional }}</span>
          </th>
          <td :data-label="t.type"><TypeCode :code="member.type" :refs="type.refs" :self="type.name" /></td>
          <td v-if="type.described" :data-label="t.description" :class="{ 's-empty': !member.doc }">
            <span v-if="member.doc"><Inline :text="member.doc" /></span>
            <span v-else aria-hidden="true">–</span>
          </td>
        </tr>
      </tbody>
    </table>
  </section>
</template>

<script setup lang="ts">
import { computed, useId } from 'vue'
import Inline from './Inline.vue'
import TypeCode from './TypeCode.vue'
import { highlight } from './highlight'
import { t } from './i18n'
import { linkerFor } from './refs'
import { api, hrefOf, type Page } from './registry'

const props = defineProps<{ page: Page }>()
const uid = useId()

const functions = computed(() =>
  (props.page.functions ?? []).flatMap((name) => {
    const entry = api.functions[name]
    // highlight() escapes everything it returns.
    return entry ? [{ ...entry, name, html: highlight(entry.signature, linkerFor(entry.refs, name)) }] : []
  }),
)
const members = computed(() =>
  (props.page.types ?? []).flatMap((name) => {
    const type = api.types[name]
    return type ? [{ ...type, described: !!type.members?.some((m) => m.doc) }] : []
  }),
)
</script>
