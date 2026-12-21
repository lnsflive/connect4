import { test, expect } from '@playwright/test'

test('two browsers share an invite, resume and complete a match', async ({ browser }) => {
  const url = process.env.ONLINE_URL
  test.skip(!url, 'Set ONLINE_URL to a running game with its socket route')
  const a = await browser.newPage({ permissions: ['clipboard-read', 'clipboard-write'] })
  const b = await browser.newPage()
  const transports = []
  for (const page of [a, b]) page.on('websocket', ws => transports.push(new URL(ws.url())))
  await a.goto(url)
  await a.getByText('Online', { exact: true }).click()
  await a.getByRole('button', { name: 'Create room' }).click()
  await a.getByText('Copy link').click()
  await expect(a.getByText('Link copied.')).toBeVisible()
  const link = await a.evaluate(() => navigator.clipboard.readText())
  expect(link).toMatch(/\?room=[A-Z2-9]{6}$/)
  await b.goto(link)
  await expect(a.locator('.status')).toContainText('Your turn')
  await expect(b.locator('[data-column="1"]')).toHaveAttribute('aria-disabled', 'true')
  for (let i = 0; i < 7; i++) {
    const page = i % 2 ? b : a
    await expect(page.locator('.status')).toContainText('Your turn')
    await page.locator('[data-column="' + i % 2 + '"]').click()
    await expect(page.locator('.game-footer')).toContainText((i + 1) + ' move')
    if (i === 2) {
      await a.reload()
      await expect(a.locator('.status')).toContainText('Opponent’s turn')
    }
  }
  for (const page of [a, b]) await expect(page.locator('.status')).toContainText('Yellow wins!')
  await b.getByText('Leave room').click()
  await expect(a.getByRole('alert')).toContainText('left')
  expect(transports.length).toBeGreaterThanOrEqual(3)
  for (const transport of transports) {
    expect(transport.pathname).toBe("/")
    expect(transport.searchParams.get("transport")).toBe("websocket")
    expect(transport.searchParams.get("EIO")).toBe("4")
  }
  await a.close()
  await b.close()
})

test('instant connection failures preserve a saved seat throughout the grace period', async ({ page }) => {
  await page.clock.install()
  await page.addInitScript(() => {
    sessionStorage.setItem('game-seat:/:ABC234', 'saved-seat')
    window.attempts = 0
    window.WebSocket = class {
      constructor() {
        window.attempts++
        setTimeout(() => this.onerror?.(new Event('error')), 1)
      }
      close() {}
      addEventListener() {}
      removeEventListener() {}
    }
  })
  await page.goto('/?room=ABC234')
  await expect(page.getByText('Connecting…')).toBeVisible()
  await page.clock.runFor(35_000)
  const attempts = await page.evaluate(() => window.attempts)
  expect(attempts).toBeGreaterThan(10)
  await page.clock.runFor(24_000)
  expect(await page.evaluate(() => window.attempts)).toBeGreaterThan(attempts)
  await page.clock.runFor(2000)
  await expect(page.getByRole('alert')).toContainText('Refresh')
  await expect(page).toHaveURL(/\?room=ABC234$/)
  expect(await page.evaluate(() => sessionStorage.getItem('game-seat:/:ABC234'))).toBe('saved-seat')
})
