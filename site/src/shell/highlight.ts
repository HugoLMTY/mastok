const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

// One pass, leftmost wins: comment, string, tag, keyword, number. A quote after a letter is an apostrophe, not a string.
const TOKEN =
  /(<!--[\s\S]*?-->|\/\*[\s\S]*?\*\/|(?<![:\\])\/\/[^\n]*)|("(?:\\.|[^"\\\n])*"|(?<!\p{L})'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|(<\/?[A-Za-z][\w.-]*|\/?>(?=\s|<|$))|(?<![\w$.-])(import|from|export|default|const|let|function|return|if|else|for|of|in|async|await|new|type|interface|true|false|null|undefined)(?![\w$-])|(?<![\w$#.-])(\d+(?:\.\d+)?)(?![\w$])/gu

const KINDS = ['com', 'str', 'tag', 'key', 'num']

/** Escaped HTML of `code`, with spans around what is coloured. */
export function highlight(code: string): string {
  let html = ''
  let last = 0
  for (const match of code.matchAll(TOKEN)) {
    const kind = KINDS[match.slice(1).findIndex((group) => group !== undefined)]
    html += `${escape(code.slice(last, match.index))}<span class="s-tk-${kind}">${escape(match[0])}</span>`
    last = match.index + match[0].length
  }
  return html + escape(code.slice(last))
}
