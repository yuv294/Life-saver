import { test, expect, Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { findLowContrastText } from './contrast.mjs'

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']
const click = (page: Page, name: string | RegExp) => page.getByRole('button', { name }).first().click()

const SCREENS: { name: string; path: string; open?: (page: Page) => Promise<void> }[] = [
  { name: 'dashboard', path: '/' },
  { name: 'tasks', path: '/tasks' },
  { name: 'journey', path: '/journey' },
  { name: 'create task modal', path: '/tasks', open: async (p) => { await click(p, 'Add task'); await expect(p.getByRole('dialog')).toBeVisible() } },
  { name: 'create task modal, voice tab', path: '/tasks', open: async (p) => { await click(p, 'Add task'); await click(p, 'Voice'); await expect(p.getByRole('button', { name: 'Start recording' })).toBeVisible() } },
  { name: 'reschedule modal', path: '/tasks', open: async (p) => { await click(p, /^Reschedule/); await expect(p.getByRole('dialog').getByText('No conflicts')).toBeVisible() } },
  {
    name: 'dashboard panels open', path: '/', open: async (p) => {
      await click(p, /overdue/); await click(p, 'Ask Gemini'); await click(p, /^Delays 2/)
      await expect(p.getByText('Start with the project report')).toBeVisible()
    },
  },
  {
    name: 'tasks panels open', path: '/tasks', open: async (p) => {
      await click(p, 'Audit backlog'); await click(p, /avoiding this/); await click(p, /save context/); await click(p, /^Delays 2/)
      await expect(p.getByText('Finished the intro')).toBeVisible()
    },
  },
  { name: 'recovery mode', path: '/', open: async (p) => { await click(p, 'Recovery mode'); await expect(p.getByRole('heading', { name: 'Recovery mode' })).toBeVisible() } },
]

test.beforeEach(async ({ request }) => { await request.get('http://localhost:8000/__reset') })

for (const theme of ['dark', 'light']) {
  for (const screen of SCREENS) {
    test(`${screen.name} (${theme}) has no serious accessibility violations`, async ({ page }) => {
      await page.addInitScript((t) => localStorage.setItem('ls-theme', t), theme)
      // <body> is one screen tall and axe skips contrast for text below it, so use a tall window.
      await page.setViewportSize({ width: 1350, height: 3600 })
      await page.goto(screen.path, { waitUntil: 'networkidle' })
      await screen.open?.(page)
      await page.waitForTimeout(1500) // let entrance animations finish; half-faded text fails contrast

      const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze()
      const bad = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
      expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([])
      // axe cannot judge text on gradients (most of our buttons), so check that too.
      expect(await page.evaluate(findLowContrastText)).toEqual([])
    })
  }
}

// WCAG 1.4.10 Reflow: at 320px nothing may be cut off. <body> hides horizontal overflow, so
// anything past the right edge would be unreachable. Rows that scroll on their own are fine.
for (const path of ['/', '/tasks', '/journey']) {
  test(`${path} fits a 320px wide screen`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await page.goto(path, { waitUntil: 'networkidle' })
    await page.waitForTimeout(1500)
    const cutOff = await page.evaluate(() => Array.from(document.querySelectorAll('a, button, h1, h2, h3, p')).filter((el) => {
      if (el.closest('.skip-link, .sr-only, [aria-hidden="true"]') || el.getBoundingClientRect().right <= window.innerWidth + 1) return false
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        if (/auto|scroll/.test(getComputedStyle(p).overflowX)) return false
      }
      return true
    }).map((el) => el.textContent))
    expect(cutOff).toEqual([])
  })
}
