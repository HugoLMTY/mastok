// Writes src/generated/api.json (type Api of src/contract.ts) from mastok's own components.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse } from '@vue/compiler-sfc'
import ts from 'typescript'
import { createChecker } from 'vue-component-meta'

const site = join(dirname(fileURLToPath(import.meta.url)), '..')
const root = join(site, '..')
const out = join(site, 'src/generated/api.json')

/** Every `export { default as X } from './X.vue'` of the public entries, in their order. */
function publicComponents() {
  const exports = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).exports
  const indexes = Object.values(exports).flatMap((e) => (e.default?.endsWith('index.ts') ? [join(root, e.default)] : []))
  return indexes.flatMap((index) =>
    [...readFileSync(index, 'utf8').matchAll(/export \{ default as (\w+) \} from '(\.\/[^']+\.vue)'/g)].map(
      ([, name, path]) => ({ name, file: join(dirname(index), path) }),
    ),
  )
}

const oneLine = (text) => text.replace(/\s*\n\s*/g, ' ').replace(/\s{2,}/g, ' ').trim()
const parseTs = (code) => ts.createSourceFile('x.ts', code, ts.ScriptTarget.Latest, true)

/** The types as the author wrote them in `defineProps<{…}>` and `defineSlots<{…}>`, and the bindings of each `<slot>`. */
function declared(file) {
  const { descriptor } = parse(readFileSync(file, 'utf8'))
  const found = { defineProps: new Map(), defineSlots: new Map(), bindings: new Map(), dynamic: [] }

  const visit = (node) => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
      const members = found[node.expression.text]
      const literal = node.typeArguments?.[0]
      if (members && literal && ts.isTypeLiteralNode(literal)) {
        for (const member of literal.members) {
          // [name: `panel-${string}`]: … is a family of slots the checker does not list.
          if (ts.isIndexSignatureDeclaration(member) && node.expression.text === 'defineSlots') {
            const pattern = member.parameters[0].type.getText().slice(1, -1).replace('${string}', '<id>')
            found.dynamic.push({ name: pattern, type: oneLine(member.type.getText()) })
          }
          const name = member.name?.getText().replace(/^['"]|['"]$/g, '')
          if (!name) continue
          if (ts.isPropertySignature(member) && member.type) members.set(name, oneLine(member.type.getText()))
          if (ts.isMethodSignature(member)) members.set(name, oneLine(member.parameters[0]?.type?.getText() ?? ''))
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  if (descriptor.scriptSetup) visit(parseTs(descriptor.scriptSetup.content))

  const walk = (node) => {
    if (node.type === 1 && node.tag === 'slot') {
      let name = 'default'
      const bound = []
      for (const p of node.props) {
        if (p.type === 6 && p.name === 'name') name = p.value?.content ?? name
        if (p.type === 7 && p.name === 'bind' && p.arg?.content && p.arg.content !== 'name') bound.push(p.arg.content)
      }
      found.bindings.set(name, [...new Set([...(found.bindings.get(name) ?? []), ...bound])])
    }
    for (const child of node.children ?? node.branches ?? []) walk(child)
  }
  if (descriptor.template?.ast) walk(descriptor.template.ast)
  return found
}

/** A slot written as a function shows its argument; `import('pkg').Type` shows `Type`. */
const bindingsOf = (type) => type.replace(/^\(\w+: ([\s\S]*)\) => \w+$/, '$1').replace(/import\('[^']+'\)\./g, '')

/** `{ a: LongType; b: boolean }` too long to read → `{ a, b }`. */
function shortObject(type) {
  if (type.length <= 90) return type
  const alias = parseTs(`type X = ${type}`).statements[0]
  const literal = alias && ts.isTypeAliasDeclaration(alias) ? alias.type : undefined
  if (!literal || !ts.isTypeLiteralNode(literal)) return type
  return `{ ${literal.members.map((m) => m.name?.getText()).join(', ')} }`
}

const checker = createChecker(join(root, 'tsconfig.json'), { forceUseTs: true, printer: { newLine: 1 } })
const api = {}

for (const { name, file } of publicComponents()) {
  if (!existsSync(file)) continue
  const meta = checker.getComponentMeta(file)
  const source = declared(file)

  api[name] = {
    props: meta.props
      .filter((p) => !p.global)
      .map((p) => {
        let type = (source.defineProps.get(p.name) ?? oneLine(p.type)).replace(/import\('[^']+'\)\./g, '')
        if (!p.required) type = type.replace(/ \| undefined$/, '')
        const value = p.default === undefined || p.default === 'undefined' ? undefined : oneLine(p.default)
        return { name: p.name, type, ...(value !== undefined && { default: value }), required: p.required, doc: oneLine(p.description) }
      }),
    events: meta.events.map((e) => ({
      name: e.name,
      type: shortObject(oneLine(e.type).replace(/^\[([\s\S]*)\]$/, '$1')),
      doc: oneLine(e.description),
    })),
    slots: [...meta.slots, ...source.dynamic.map((s) => ({ ...s, description: '' }))].map((s) => {
      let type = source.defineSlots.get(s.name) || oneLine(s.type)
      if (type === 'any' || type === '{}') {
        const bound = source.bindings.get(s.name) ?? []
        type = bound.length ? `{ ${bound.join(', ')} }` : ''
      }
      return { name: s.name, type: shortObject(bindingsOf(type)), doc: oneLine(s.description) }
    }),
  }
}

mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, `${JSON.stringify(api, null, 1)}\n`)
console.log(`api.json: ${Object.keys(api).length} components`)
