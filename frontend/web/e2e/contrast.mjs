// Runs inside the page. axe-core reports "can't tell" for text on a gradient, so this
// works out contrast for every piece of visible text, testing against each colour stop of
// any gradient behind it and keeping the worst result. Returns the text that is too faint
// (WCAG 1.4.3: 4.5:1, or 3:1 for large text). Disabled controls are exempt.
export function findLowContrastText() {
  const parse = (s) => {
    const m = s.match(/rgba?\(([^)]+)\)/)
    if (!m) return [0, 0, 0, 0]
    const [r, g, b, a = 1] = m[1].split(/[\s,/]+/).filter(Boolean).map(Number)
    return [r, g, b, a]
  }
  const over = (top, under) => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3])).concat(1)
  const lum = (c) => {
    const [r, g, b] = c.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }

  // Every colour that could be behind an element, outermost layer first.
  const backgrounds = (el) => {
    const layers = []
    for (let n = el; n; n = n.parentElement) layers.unshift(getComputedStyle(n))
    let set = [[255, 255, 255, 1]]
    for (const cs of layers) {
      const solid = parse(cs.backgroundColor)
      if (solid[3] > 0) set = set.map((c) => over(solid, c))
      const stops = /gradient/.test(cs.backgroundImage) ? cs.backgroundImage.match(/rgba?\([^)]+\)/g) : null
      if (stops) set = stops.flatMap((s) => set.map((c) => over(parse(s), c)))
    }
    return set
  }

  const out = []
  for (const el of document.querySelectorAll('body *')) {
    const text = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(' ').trim()
      || (el.placeholder && !el.value ? el.placeholder : '')
    if (!/[\p{L}\p{N}]/u.test(text) && !(el.tagName === 'BUTTON' && text)) continue
    if (el.closest('script, style, option, :disabled, [aria-disabled="true"], .sr-only') || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
    const cs = getComputedStyle(el)
    const color = parse(el.placeholder && !el.value ? getComputedStyle(el, '::placeholder').color : cs.color)
    const size = parseFloat(cs.fontSize)
    const need = size >= 24 || (size >= 18.66 && Number(cs.fontWeight) >= 700) ? 3 : 4.5
    const got = Math.min(...backgrounds(el).map((bg) => ratio(over(color, bg), bg)))
    if (got < need) out.push({ text: text.slice(0, 50), ratio: Math.round(got * 100) / 100, need, className: String(el.className).slice(0, 80) })
  }
  return out
}
