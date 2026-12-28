// Writes src/generated/api.json (type Api of src/contract.ts) from mastok's own components and public types.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse } from '@vue/compiler-sfc'
import ts from 'typescript'
import { createChecker } from 'vue-component-meta'

const site = join(dirname(fileURLToPath(import.meta.url)), '..')
const root = join(site, '..')
const out = join(site, 'src/generated/api.json')

// The online gesture-os reference is built from its `main`, which lacks these entries: their names stay plain text.
// To empty when gesture-os's `next` is merged.
const NOT_ONLINE_YET = ['gesture-os/space', 'gesture-os/drag']
// The order of ENTRIES in src/shell/registry.ts.
const ENTRY_ORDER = ['main', 'layout', 'pages', 'home', 'apps', 'space', 'drag', 'presence', 'handoff', 'hands']

/** The public entries of package.json whose file is an `index.ts`. */
function publicIndexes() {
  const exports = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).exports
  return Object.entries(exports).flatMap(([path, e]) =>
    e.default?.endsWith('index.ts') ? [{ entry: path === '.' ? 'main' : path.slice(2), file: join(root, e.default) }] : [],
  )
}

/** Every `export { default as X } from './X.vue'` of the public entries, in their order. */
function publicComponents() {
  return publicIndexes().flatMap(({ file: index }) =>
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

// ---- names that lead somewhere

/** A `.vue` file as TypeScript can read it: its script blocks only, at their own lines. */
function scriptOf(file) {
  const source = readFileSync(file, 'utf8')
  const { descriptor } = parse(source)
  let code = source.replace(/[^\n]/g, ' ')
  for (const block of [descriptor.script, descriptor.scriptSetup]) {
    if (!block) continue
    const { start, end } = block.loc
    code = code.slice(0, start.offset) + source.slice(start.offset, end.offset) + code.slice(end.offset)
  }
  return code
}

/** A program over mastok's sources, where `X.vue.ts` stands for the script of `X.vue`. */
function sourceProgram() {
  const config = ts.readConfigFile(join(root, 'tsconfig.json'), ts.sys.readFile).config
  const { options } = ts.parseJsonConfigFileContent(config, ts.sys, root)
  const files = ts.sys.readDirectory(join(root, 'src'), ['.ts', '.vue'])
  const host = ts.createCompilerHost(options)
  const { fileExists, readFile } = host
  const vueOf = (name) => (name.endsWith('.vue.ts') && existsSync(name.slice(0, -3)) ? name.slice(0, -3) : undefined)
  host.fileExists = (name) => !!vueOf(name) || fileExists(name)
  host.readFile = (name) => (vueOf(name) ? scriptOf(vueOf(name)) : readFile(name))
  return ts.createProgram(files.map((f) => (f.endsWith('.vue') ? `${f}.ts` : f)), options, host)
}

const program = sourceProgram()
const types = program.getTypeChecker()
const sourceOf = (file) => program.getSourceFile(file.endsWith('.vue') ? `${file}.ts` : file)
const pathOf = (source) => source.fileName.replace(/\.vue\.ts$/, '.vue')
const isTypeDeclaration = (node) => ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node)
const targetOf = (symbol) => (symbol && symbol.flags & ts.SymbolFlags.Alias ? types.getAliasedSymbol(symbol) : symbol)

/** Every type a public entry exports, by name, and by declaration to follow an import to its page. */
function publicTypes() {
  const found = new Map()
  for (const { entry, file } of publicIndexes()) {
    for (const symbol of types.getExportsOfModule(types.getSymbolAtLocation(sourceOf(file)))) {
      const declaration = targetOf(symbol).declarations?.find(isTypeDeclaration)
      if (!declaration || !pathOf(declaration.getSourceFile()).startsWith(join(root, 'src'))) continue
      const name = symbol.name
      const known = found.get(name)
      if (known && known.declaration !== declaration) console.warn(`api.json: two types named ${name}, one page only`)
      else {
        const candidate = { entry, folder: dirname(file) + sep }
        if (known) known.exporters.push(candidate)
        else found.set(name, { name, declaration, exporters: [candidate] })
      }
    }
  }
  for (const type of found.values()) {
    // The entry whose folder holds the declaration (the closest one), else the first of ENTRY_ORDER.
    const file = pathOf(type.declaration.getSourceFile())
    const holding = type.exporters.filter((e) => file.startsWith(e.folder)).sort((a, b) => b.folder.length - a.folder.length)
    const ordered = [...type.exporters].sort((a, b) => ENTRY_ORDER.indexOf(a.entry) - ENTRY_ORDER.indexOf(b.entry))
    type.entry = (holding[0] ?? ordered[0]).entry
  }
  return found
}

const exported = publicTypes()
const refOf = (type) => ({ to: 'type', entry: type.entry, name: type.name })
const byDeclaration = new Map([...exported.values()].map((type) => [type.declaration, refOf(type)]))

/** The address of a gesture-os name, `null` when its reference does not have it yet. */
function gestureRef(path, name) {
  if (NOT_ONLINE_YET.some((p) => path === p || path.startsWith(`${p}/`))) return null
  return { to: 'gesture-os', module: path === 'gesture-os' ? 'core' : path.slice('gesture-os/'.length).replaceAll('/', '-'), name }
}
const isGestureOs = (path) => path === 'gesture-os' || path.startsWith('gesture-os/')

/** What a name means in a file: a ref, or `null` for plain text. A name the file does not bring in is not listed. */
function scopeOf(source) {
  const scope = new Map()
  const gesture = new Map()
  for (const node of source.statements) {
    if (isTypeDeclaration(node)) scope.set(node.name.text, byDeclaration.get(node) ?? null)
    if (!ts.isImportDeclaration(node)) continue
    const path = node.moduleSpecifier.text
    const { name, namedBindings } = node.importClause ?? {}
    // A default import from a `.vue` file is a component: the site knows its page.
    if (name && !path.startsWith('.')) scope.set(name.text, null)
    for (const item of namedBindings?.elements ?? []) {
      const local = item.name.text
      if (isGestureOs(path)) gesture.set(local, gestureRef(path, (item.propertyName ?? item.name).text))
      else if (path.startsWith('.')) {
        const declaration = targetOf(types.getSymbolAtLocation(item.name))?.declarations?.find(isTypeDeclaration)
        scope.set(local, (declaration && byDeclaration.get(declaration)) ?? null)
      } else scope.set(local, null)
    }
  }
  // `import('gesture-os/layout').ItemView`, written in place.
  for (const [, path, name] of source.text.matchAll(/import\('(gesture-os[^']*)'\)\.(\w+)/g)) gesture.set(name, gestureRef(path, name))
  // gesture-os wins over a mastok name of the same spelling.
  return new Map([...scope, ...gesture])
}

/** The names of some type texts that lead somewhere. Strings and property or parameter names are not references. */
function refsOf(texts, scope, self) {
  const refs = {}
  for (const text of texts) {
    const code = (text ?? '').replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`/g, "''")
    for (const [, name] of code.matchAll(/(?<![\w$.])([A-Za-z_$][\w$]*)(?![\w$])(?!\s*\??:)/g)) {
      if (name === self) continue
      const ref = scope.has(name) ? scope.get(name) : exported.has(name) && refOf(exported.get(name))
      if (ref) refs[name] = ref
    }
  }
  return refs
}

// ---- type pages

/**
 * The comment right above a node, on one line. A blank line cuts it off: that one is about the file. With `jsdoc`, only a
 * `/** *\/` block counts: a `//` line between members titles a group of them.
 */
function docOf(node, jsdoc = false) {
  const text = node.getSourceFile().text
  const ranges = ts.getLeadingCommentRanges(text, node.pos) ?? []
  const kept = []
  let next = node.getStart()
  for (const range of [...ranges].reverse()) {
    if (text.slice(range.end, next).split('\n').length > 2) break
    const block = range.kind === ts.SyntaxKind.MultiLineCommentTrivia
    if (block ? kept.length : jsdoc) break
    kept.unshift(text.slice(range.pos, range.end))
    next = range.pos
    if (block) break
  }
  return oneLine(kept.map((c) => c.replace(/^\/\*+|\*+\/$/g, '').replace(/^[ \t]*(\*|\/\/+) ?/gm, '')).join('\n'))
}

/** The source of a node without its comments, line breaks kept. */
function bare(node) {
  const source = node.getSourceFile()
  const text = source.text
  const start = node.getStart()
  const ranges = new Map()
  const visit = (child) => {
    for (const r of [...(ts.getLeadingCommentRanges(text, child.pos) ?? []), ...(ts.getTrailingCommentRanges(text, child.end) ?? [])]) {
      if (r.pos >= start && r.end <= node.end) ranges.set(r.pos, r.end)
    }
    child.getChildren(source).forEach(visit)
  }
  visit(node)
  let code = ''
  let last = start
  for (const [pos, end] of [...ranges].sort((a, b) => a[0] - b[0])) {
    code += `${text.slice(last, pos)}\0`
    last = end
  }
  code += text.slice(last, node.end)
  return code
    .split('\n')
    .filter((line) => !line.includes('\0') || line.replaceAll('\0', '').trim())
    .map((line) => line.replaceAll('\0', '').trimEnd())
    .join('\n')
}

const printer = ts.createPrinter({ removeComments: true })
/** A type on one line. Over several lines, members may have no separator: the printer adds them. */
function inline(node) {
  if (!node) return 'any'
  const text = bare(node)
  return oneLine(text.includes('\n') ? printer.printNode(ts.EmitHint.Unspecified, node, node.getSourceFile()) : text)
}

function memberOf(node) {
  const generics = node.typeParameters ? `<${node.typeParameters.map(inline).join(', ')}>` : ''
  const signature = () => `${generics}(${node.parameters.map(inline).join(', ')}) => ${inline(node.type)}`
  let name = node.name?.getText()
  let type
  if (ts.isPropertySignature(node)) type = inline(node.type)
  else if (ts.isMethodSignature(node)) type = signature()
  else if (ts.isIndexSignatureDeclaration(node)) {
    name = `[${node.parameters.map(inline).join(', ')}]`
    type = inline(node.type)
  } else if (ts.isCallSignatureDeclaration(node) || ts.isConstructSignatureDeclaration(node)) {
    name = ts.isConstructSignatureDeclaration(node) ? 'new ()' : '()'
    type = signature()
  } else {
    name = name ?? node.getText()
    type = inline(node.type)
  }
  return { name, type, optional: !!node.questionToken, doc: docOf(node, true) }
}

function typePage({ name, entry, declaration }) {
  const source = declaration.getSourceFile()
  const kind = ts.isInterfaceDeclaration(declaration) ? 'interface' : 'type'
  const body = kind === 'interface' ? declaration : ts.isTypeLiteralNode(declaration.type) ? declaration.type : undefined
  const members = body?.members.map(memberOf) ?? []
  const generics = declaration.typeParameters ? `<${declaration.typeParameters.map(inline).join(', ')}>` : ''
  const heritage = declaration.heritageClauses?.map((c) => ` ${inline(c)}`).join('') ?? ''
  const text =
    kind === 'interface' || members.length
      ? `${kind} ${declaration.name.text}${generics}${heritage}`
      : bare(declaration).replace(/^export (declare )?/, '')
  return {
    name,
    entry,
    kind,
    doc: docOf(declaration),
    declaration: text,
    ...(members.length && { members }),
    file: relative(root, pathOf(source)).split(sep).join('/'),
    line: source.getLineAndCharacterOfPosition(declaration.getStart()).line + 1,
    refs: refsOf([text, ...members.map((m) => m.type)], scopeOf(source), name),
  }
}

const checker = createChecker(join(root, 'tsconfig.json'), { forceUseTs: true, printer: { newLine: 1 } })
const components = {}

for (const { name, file } of publicComponents()) {
  if (!existsSync(file)) continue
  const meta = checker.getComponentMeta(file)
  const source = declared(file)

  const entry = {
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
  const texts = [...entry.props.flatMap((p) => [p.type, p.default]), ...entry.events.map((e) => e.type), ...entry.slots.map((s) => s.type)]
  components[name] = { ...entry, refs: refsOf(texts, scopeOf(sourceOf(file)), name) }
}

// ---- functions with a page of their own

const FUNCTIONS = ['useLayoutArrange', 'arrangeOf', 'createMastok', 'provideMastokDensity', 'useMastokDensity']

/** The signature, the comment and the arguments (`@param`) of an exported function. */
function functionEntry(name) {
  const found = publicIndexes()
    .flatMap(({ file }) => types.getExportsOfModule(types.getSymbolAtLocation(sourceOf(file))))
    .find((symbol) => symbol.name === name)
  if (!found) throw new Error(`api.json: no public function named ${name}`)
  const declaration = targetOf(found).declarations[0]
  const variable = ts.isVariableDeclaration(declaration)
  const node = variable ? declaration.initializer : declaration
  const source = declaration.getSourceFile()
  const jsdoc = ts.getJSDocCommentsAndTags(variable ? declaration.parent.parent : declaration).filter(ts.isJSDoc).at(-1)
  const textOf = (comment) => oneLine(ts.getTextOfJSDocComment(comment) ?? '')
  const args = node.parameters.map((p) => ({
    name: p.name.getText(),
    type: inline(p.type),
    ...(p.initializer && { default: inline(p.initializer) }),
    required: !p.questionToken && !p.initializer,
    doc: textOf(ts.getJSDocParameterTags(p)[0]?.comment),
  }))
  const signature = `${name}(${node.parameters.map(inline).join(', ')}): ${inline(node.type)}`
  return {
    doc: textOf(jsdoc?.comment),
    signature,
    args,
    file: relative(root, pathOf(source)).split(sep).join('/'),
    line: source.getLineAndCharacterOfPosition(declaration.getStart()).line + 1,
    refs: refsOf([signature], scopeOf(source), name),
  }
}

const api = {
  components,
  types: Object.fromEntries([...exported.values()].map((type) => [type.name, typePage(type)])),
  functions: Object.fromEntries(FUNCTIONS.map((name) => [name, functionEntry(name)])),
}

mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, `${JSON.stringify(api, null, 1)}\n`)
console.log(`api.json: ${Object.keys(components).length} components, ${Object.keys(api.types).length} types, ${FUNCTIONS.length} functions`)
