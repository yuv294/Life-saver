// Records Lighthouse accessibility scores and axe-core violations for the report
// in docs/accessibility. Lighthouse is only needed here, so it is not a project
// dependency. To run it:
//   npm run build && npm start            (one terminal)
//   node e2e/mock-api.mjs                 (another terminal)
//   npm i --no-save lighthouse puppeteer-core
//   node e2e/measure.mjs results.json
import { writeFileSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { chromium } from '@playwright/test'
import { findLowContrastText } from './contrast.mjs'

// LIGHTHOUSE_FROM lets lighthouse/puppeteer-core live outside this folder.
const req = createRequire(process.env.LIGHTHOUSE_FROM || import.meta.url)
const load = async (name) => import('file:///' + req.resolve(name).replace(/\\/g, '/'))
const puppeteer = (await load('puppeteer-core')).default
const lighthouse = await load('lighthouse')

const BASE = process.env.BASE_URL || 'http://localhost:3000'
const API = process.env.MOCK_API_URL || 'http://localhost:8000'
const OUT = process.argv[2] || 'a11y-results.json'
const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']
const LH = { onlyCategories: ['accessibility'], formFactor: 'desktop', screenEmulation: { mobile: false, width: 1350, height: 940, deviceScaleFactor: 1, disabled: false }, disableStorageReset: true, logLevel: 'error' }

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
// Click the first visible button whose text contains the given words.
const press = async (page, text) => {
  const ok = await page.evaluate((t) => {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes(t) && x.offsetParent !== null)
    b?.click()
    return !!b
  }, text)
  if (!ok) throw new Error(`no button "${text}"`)
  await sleep(1200)
}
const openAdd = (p) => p.evaluate(() => { [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === '+').click() }).then(() => sleep(1200))

// Main surfaces are the ones compared in the report; "extra" ones open the panels
// that a plain page load never shows.
const SURFACES = [
  { name: 'Dashboard (/)', path: '/' },
  { name: 'Tasks (/tasks)', path: '/tasks' },
  { name: 'Journey (/journey)', path: '/journey' },
  { name: 'Create Task modal', path: '/tasks', act: openAdd },
  { name: 'Reschedule modal', path: '/tasks', act: (p) => press(p, 'Reschedule') },
  { name: 'Dashboard, panels open', path: '/', extra: true, act: async (p) => { await press(p, 'overdue'); await press(p, 'Ask Gemini'); await press(p, 'Delays 2') } },
  { name: 'Tasks, panels open', path: '/tasks', extra: true, act: async (p) => { await press(p, 'Audit backlog'); await press(p, 'Why am I avoiding'); await press(p, 'Pause & save'); await press(p, 'Delays 2') } },
  { name: 'Create Task modal, voice tab', path: '/tasks', extra: true, act: async (p) => { await openAdd(p); await press(p, 'Voice') } },
  { name: 'Recovery mode', path: '/', extra: true, act: (p) => press(p, 'Recovery mode') },
]

async function axe(page, tags) {
  await page.evaluate(AXE)
  return page.evaluate(async (t) => {
    const pick = (list) => list.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, targets: v.nodes.slice(0, 60).map((n) => ({ t: n.target.join(' '), m: (n.any[0] || n.all[0] || n.none[0] || {}).message, h: n.html.slice(0, 160) })) }))
    const r = await window.axe.run(document, { runOnly: { type: 'tag', values: t } })
    return { violations: pick(r.violations), incomplete: pick(r.incomplete) }
  }, tags)
}

const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || chromium.executablePath(), headless: true, args: ['--window-size=1350,940'], defaultViewport: { width: 1350, height: 940 } })
const results = []
for (const theme of ['dark', 'light']) {
  for (const s of SURFACES) {
    await fetch(API + '/__reset')
    const page = await browser.newPage()
    await page.goto(BASE + s.path)
    await page.evaluate((t) => { localStorage.clear(); localStorage.setItem('ls-theme', t) }, theme)
    const row = { theme, surface: s.name, extra: !!s.extra }
    if (!s.act) {
      const { lhr } = await lighthouse.default(BASE + s.path, LH, undefined, page)
      row.lighthouse = Math.round(lhr.categories.accessibility.score * 100)
      row.lhFailed = Object.values(lhr.audits).filter((a) => a.score === 0 && lhr.categories.accessibility.auditRefs.find((r) => r.id === a.id)?.weight > 0).map((a) => a.id)
    }
    await page.goto(BASE + s.path, { waitUntil: 'networkidle0' })
    await sleep(2000)
    if (s.act) {
      await s.act(page)
      const { lhr } = await lighthouse.snapshot(page, { flags: LH })
      row.lighthouse = Math.round(lhr.categories.accessibility.score * 100)
      row.lhFailed = Object.values(lhr.audits).filter((a) => a.score === 0 && lhr.categories.accessibility.auditRefs.find((r) => r.id === a.id)?.weight > 0).map((a) => a.id)
    }
    // <body> is one screen tall, and axe answers "can't tell" for text below it, so
    // give the page a tall window and let everything be checked.
    await page.setViewport({ width: 1350, height: 3600 })
    await sleep(800)
    row.axe = await axe(page, TAGS)
    row.bestPractice = await axe(page, ['best-practice'])
    row.lowContrast = await page.evaluate(findLowContrastText)
    if (process.env.SHOTS) {
      await page.setViewport({ width: 1350, height: 940 })
      await sleep(300)
      await page.screenshot({ path: `${process.env.SHOTS}/${theme}-${s.name.replace(/\W+/g, '_')}.png`, fullPage: !s.name.includes('modal') })
    }
    const sum = (a) => a.violations.reduce((n, v) => n + v.nodes, 0)
    console.log(theme.padEnd(6), s.name.padEnd(30), 'LH', row.lighthouse, '| axe', sum(row.axe), row.axe.violations.map((v) => `${v.id}:${v.nodes}`).join(' '), '| best-practice', sum(row.bestPractice), '| low-contrast text', row.lowContrast.length)
    results.push(row)
    await page.close()
  }
}
await browser.close()
writeFileSync(OUT, JSON.stringify(results, null, 1))
