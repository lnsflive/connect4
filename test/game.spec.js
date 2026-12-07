import { expect, test } from '@playwright/test'

function column(page, number) {
  return page.getByRole('button', { name: new RegExp(`^Column ${number},`) })
}

test('hover previews the landing cell and drops use fixed yellow and red chips', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Start game' }).click()
  const cells = page.locator('.flat-column').nth(1)
  await column(page, 2).hover()
  await expect(column(page, 2)).toHaveClass(/aimed/)
  await expect(cells.locator('.flat-cell').last().locator('.ghost.yellow')).toBeVisible()
  await column(page, 2).click()
  await expect(column(page, 2)).toHaveAccessibleName('Column 2, Yellow from bottom')
  await expect(page.getByRole('status')).toHaveText('Red’s turn')
  await expect(cells.locator('.ghost.red')).toBeVisible()
  await column(page, 2).click()
  await expect(column(page, 2)).toHaveAccessibleName('Column 2, Yellow, Red from bottom')
  await expect(cells.locator('.flat-chip.yellow:not(.ghost)')).toHaveCSS('background-color', 'rgb(255, 212, 76)')
  await expect(cells.locator('.flat-chip.red:not(.ghost)')).toHaveCSS('background-color', 'rgb(237, 72, 74)')
})

test('keyboard and pointer moves finish a match and restart it', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.getByRole('button', { name: 'Start game' }).click()
  await column(page, 4).focus()
  for (const key of ['ArrowLeft', 'w', 'a']) await page.keyboard.press(key)
  await expect(column(page, 1)).toBeFocused()
  await page.keyboard.press('Enter')
  await page.keyboard.press('ArrowRight')
  await expect(column(page, 2)).toBeFocused()
  await page.keyboard.press('Space')
  for (const col of [1, 2, 1, 2, 1]) await column(page, col).click()
  await expect(page.getByRole('status')).toHaveText('Yellow wins!')
  await expect(page.locator('.winning-outline')).toHaveCount(1)
  await expect(column(page, 3)).toHaveAttribute('aria-disabled', 'true')
  await page.getByRole('button', { name: 'New game' }).click()
  await expect(page.getByRole('button', { name: 'Resume' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Start game' }).click()
  await expect(page.getByRole('status')).toHaveText('Yellow’s turn')
  await expect(page.getByText('0 moves')).toBeVisible()
})

test('touch drops work at phone width', async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL, hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })
  try {
    await page.goto('/')
    await page.getByRole('button', { name: 'Start game' }).click()
    await column(page, 7).tap()
    await expect(column(page, 7)).toHaveAccessibleName('Column 7, Yellow from bottom')
    await page.locator('.flat-column').nth(0).tap()
    await expect(column(page, 1)).toHaveAccessibleName('Column 1, Red from bottom')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  } finally {
    await page.close()
  }
})

test('a single outline follows the diagonal win', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Start game' }).click()
  const outline = page.locator('.winning-outline')
  await expect(outline).toHaveCount(0)
  for (const col of [3, 5, 4, 6, 5, 6, 6, 7, 4, 7, 5, 7, 7]) await column(page, col).click()
  await expect(page.getByRole('status')).toHaveText('Yellow wins!')
  await expect(outline).toBeVisible()
  const flatAngle = await outline.evaluate(el => Number.parseFloat(el.style.getPropertyValue('--angle')))
  expect(flatAngle).toBeCloseTo(-Math.PI / 4)
  await page.getByRole('button', { name: 'New game' }).click()
  await expect(outline).toHaveCount(0)
})

test('solo defaults to the player first, then resumes with the exact position and difficulty', async ({ page }) => {
  await page.goto('/')
  await page.getByText('Solo vs CPU', { exact: true }).click()
  await expect(page.getByRole('radio', { name: 'You', exact: true })).toBeChecked()
  await expect(page.getByRole('radio', { name: 'Normal', exact: true })).toBeChecked()
  await page.getByText('Hard', { exact: true }).click()
  await page.getByRole('button', { name: 'Start game' }).click()
  await expect(page.getByRole('status')).toHaveText('Your turn')
  await column(page, 4).click()
  await expect(page.getByText('2 moves')).toBeVisible()
  const positions = await page.locator('.column-controls button').evaluateAll(
    columns => columns.map(button => button.getAttribute('aria-label')),
  )
  await page.reload()
  await expect(page.getByRole('region', { name: 'Saved match' })).toContainText('Solo · Hard · 2 moves')
  await page.getByRole('button', { name: 'Resume' }).click()
  await expect(page.getByRole('status')).toHaveText('Your turn')
  expect(await page.locator('.column-controls button').evaluateAll(
    columns => columns.map(button => button.getAttribute('aria-label')),
  )).toEqual(positions)
})

test('CPU can take the opening turn as Yellow', async ({ page }) => {
  await page.goto('/')
  await page.getByText('Solo vs CPU', { exact: true }).click()
  await page.getByText('Easy', { exact: true }).click()
  await page.getByText('CPU', { exact: true }).click()
  await page.getByRole('button', { name: 'Start game' }).click()
  await expect(page.getByText('1 move', { exact: true })).toBeVisible()
  await expect(page.getByRole('status')).toHaveText('Your turn')
  await expect(page.locator('.flat-chip.yellow:not(.ghost)')).toHaveCount(1)
  await column(page, 4).click()
  await expect(page.getByText('3 moves', { exact: true })).toBeVisible()
  await expect(page.locator('.flat-chip.red:not(.ghost)')).toHaveCount(1)
})

test('resuming a saved CPU turn waits for Resume and makes one move', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('connect-four:match', JSON.stringify({
      version: 1,
      settings: { mode: 'solo', difficulty: 'easy', first: 'cpu' },
      moves: [],
    }))
  })
  await page.goto('/')
  await expect(page.getByRole('region', { name: 'Saved match' })).toContainText('Solo · Easy · 0 moves')
  await page.getByRole('button', { name: 'Resume' }).click()
  await expect(page.getByText('1 move', { exact: true })).toBeVisible()
  await expect(page.getByRole('status')).toHaveText('Your turn')
  await expect(page.locator('.flat-chip.yellow:not(.ghost)')).toHaveCount(1)
})

test('local matches resume, and explicitly starting fresh replaces the save', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Start game' }).click()
  await column(page, 5).click()
  await page.reload()
  await page.getByRole('button', { name: 'Resume' }).click()
  await expect(column(page, 5)).toHaveAccessibleName('Column 5, Yellow from bottom')
  await expect(page.getByRole('status')).toHaveText('Red’s turn')
  await page.getByRole('button', { name: 'New game' }).click()
  await expect(page.getByRole('button', { name: 'Resume' })).toBeVisible()
  await page.getByRole('button', { name: 'Start game' }).click()
  await expect(page.getByText('0 moves')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('region', { name: 'Saved match' })).toContainText('Two players · 0 moves')
})
