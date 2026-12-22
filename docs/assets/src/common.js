// What the three composed pages share. make.cjs leaves their data in `window.DATA`.
const DATA = window.DATA
for (const [name, value] of Object.entries(DATA.tokens)) document.documentElement.style.setProperty(`--${name}`, value)
document.documentElement.style.setProperty('--ground', DATA.theme === 'light' ? '#ECEFEC' : '#101213')
const fr = DATA.locale === 'fr'
const el = (tag, props = {}, parent) => {
  const node = Object.assign(document.createElement(tag), props)
  parent?.appendChild(node)
  return node
}
