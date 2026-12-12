import { test, expect, Page } from '@playwright/test'

// Every step here uses the keyboard only: Tab, Shift+Tab, Enter, Space and Escape.
const focused = (page: Page) => page.evaluate(() => {
  const el = document.activeElement as HTMLElement
  return (el.getAttribute('aria-label') || el.textContent || '').trim()
})
async function tabTo(page: Page, name: RegExp) {
  for (let i = 0; i < 80; i++) {
    await page.keyboard.press('Tab')
    if (name.test(await focused(page))) {
      // wherever focus lands, the ring must be visible
      expect(await page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle)).toBe('solid')
      return
    }
  }
  throw new Error(`Tab never reached ${name}`)
}
const inDialog = (page: Page) => page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'))

test.beforeEach(async ({ request }) => { await request.get('http://localhost:8000/__reset') })

test('skip link is the first stop and moves focus to the content', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' })
  await page.keyboard.press('Tab')
  expect(await focused(page)).toBe('Skip to main content')
  await page.keyboard.press('Enter')
  await expect(page.locator('#main')).toBeFocused()
})

test('create a task', async ({ page }) => {
  await page.goto('/tasks', { waitUntil: 'networkidle' })
  await tabTo(page, /^Add task$/)
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('Task (required)')).toBeFocused()
  await page.keyboard.type('Water the plants')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Water the plants' })).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: 'Task added: Water the plants' })).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Add task' })).toBeFocused()
})

test('Tab stays inside the modal in both directions and Escape closes it', async ({ page }) => {
  await page.goto('/tasks', { waitUntil: 'networkidle' })
  await tabTo(page, /^Add task$/)
  await page.keyboard.press('Space')
  await expect(page.getByRole('dialog', { name: 'Add a task' })).toBeVisible()
  for (const key of ['Tab', 'Shift+Tab']) {
    for (let i = 0; i < 25; i++) {
      await page.keyboard.press(key)
      expect(await inDialog(page)).toBe(true)
    }
  }
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Add task' })).toBeFocused()
})

test('complete a task', async ({ page }) => {
  await page.goto('/tasks', { waitUntil: 'networkidle' })
  await tabTo(page, /^Mark complete: Morning run/)
  await page.keyboard.press('Space')
  await expect(page.getByRole('heading', { name: 'Morning run' })).toHaveCount(0)
  await expect(page.getByRole('status').filter({ hasText: 'Task completed: Morning run' })).toHaveCount(1)
  await expect(page.locator('#main')).toBeFocused()
})

test('reschedule a task', async ({ page }) => {
  await page.goto('/tasks', { waitUntil: 'networkidle' })
  await tabTo(page, /Reschedule: Write the project report/)
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog', { name: 'Reschedule' })
  await expect(dialog.getByText('No conflicts')).toBeVisible()
  // choosing a time without the required reason explains what is missing
  await tabTo(page, /peak energy/)
  await page.keyboard.press('Enter')
  await expect(dialog.getByRole('alert')).toHaveText('Pick a reason to continue.')
  await tabTo(page, /^Low energy/)
  await page.keyboard.press('Space')
  await expect(dialog.getByRole('button', { name: 'Low energy', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await tabTo(page, /high energy/)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Reschedule ?: Write the project report/ })).toBeFocused()
})

test('the modal is not covered by other cards', async ({ page }) => {
  await page.goto('/tasks', { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: /^Reschedule ?: Write the project report/ }).click()
  const option = page.getByRole('dialog').getByRole('button', { name: /energy.*downstream|energy.*conflicts/ }).last()
  await option.scrollIntoViewIfNeeded()
  await page.waitForTimeout(500)
  const box = (await option.boundingBox())!
  expect(await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('[role="dialog"]'), [box.x + box.width / 2, box.y + box.height / 2])).toBe(true)
})

test('open Journey from the menu', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' })
  await tabTo(page, /^Journey$/)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: 'Your journey' })).toBeVisible()
  await expect(page).toHaveTitle('Journey — Life Saver')
  await expect(page.getByRole('link', { name: 'Journey' })).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('img', { name: /Skill map: 8 tasks, 3 completed/ })).toBeVisible()
})

// Compare two moments of the star canvas: the same pixels means the loop has stopped.
const skyMoves = async (page: Page) => {
  const grab = () => page.evaluate(() => (document.getElementById('star-canvas') as HTMLCanvasElement).toDataURL())
  const a = await grab()
  await page.waitForTimeout(600)
  return a !== await grab()
}

test('background motion can be paused and stays paused', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' })
  expect(await skyMoves(page)).toBe(true)
  await tabTo(page, /^Pause motion$/)
  await page.keyboard.press('Enter')
  await page.waitForTimeout(200)
  expect(await skyMoves(page)).toBe(false)
  await page.reload({ waitUntil: 'networkidle' })
  expect(await skyMoves(page)).toBe(false)
})

test('the system reduced motion setting stops all ongoing animation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/', { waitUntil: 'networkidle' })
  await page.waitForTimeout(1500)
  expect(await skyMoves(page)).toBe(false)
  expect(await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length)).toBe(0)
})
