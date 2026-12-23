const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// One pass, leftmost wins: comment, string, tag, keyword, number. A quote after a letter is an apostrophe, not a string.
const TOKEN =
  /(<!--[\s\S]*?-->|\/\*[\s\S]*?\*\/|(?<![:\\])\/\/[^\n]*)|("(?:\\.|[^"\\\n])*"|(?<!\p{L})'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|(<\/?[A-Za-z][\w.-]*|\/?>(?=\s|<|$))|(?<![\w$.-])(import|from|export|default|const|let|function|return|if|else|for|of|in|async|await|new|type|interface|true|false|null|undefined)(?![\w$-])|(?<![\w$#.-])(\d+(?:\.\d+)?)(?![\w$])/gu

// TypeScript to be linked: no markup (`Record<Name, …>` is not a tag), and a sixth group for the names.
const TYPE_TOKEN =
  /(\/\*[\s\S]*?\*\/|(?<![:\\])\/\/[^\n]*)|("(?:\\.|[^"\\\n])*"|(?<!\p{L})'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|((?!))|(?<![\w$.-])(import|from|export|default|const|function|new|type|interface|extends|readonly|keyof|typeof|in|true|false|null|undefined|void)(?![\w$-])|(?<![\w$#.-])(\d+(?:\.\d+)?)(?![\w$])|((?<![\w$.])[A-Za-z_$][\w$]*)/gu

const KINDS = ['com', 'str', 'tag', 'key', 'num']

/** Where a name leads. `hint` marks a page outside this site, which opens in a new tab. */
export interface Link { href: string; hint?: string }
export type Linker = (name: string) => Link | undefined

function anchor({ href, hint }: Link, name: string) {
  if (!hint) return `<a class="s-ref" href="${escape(href)}">${name}</a>`
  const said = `<span class="s-sr"> (${escape(hint)})</span>`
  return `<a class="s-ref s-ref--out" href="${escape(href)}" target="_blank" rel="noopener" title="${escape(hint)}">${name}${said}</a>`
}

/**
 * Escaped HTML of `code`, with spans around what is coloured when `colours` is set. With a linker, `code` is TypeScript and
 * the names it knows become links; a name followed by `:` is a property or a parameter, not a reference.
 */
export function highlight(code: string, link?: Linker, colours = true): string {
  let html = ''
  let last = 0
  for (const match of code.matchAll(link ? TYPE_TOKEN : TOKEN)) {
    const kind = KINDS[match.slice(1).findIndex((group) => group !== undefined)]
    const end = match.index + match[0].length
    let out = escape(match[0])
    if (!kind) {
      const to = /^\s*\??:/.test(code.slice(end)) ? undefined : link?.(match[0])
      if (to) out = anchor(to, out)
    } else if (colours) out = `<span class="s-tk-${kind}">${out}</span>`
    html += escape(code.slice(last, match.index)) + out
    last = end
  }
  return html + escape(code.slice(last))
}
