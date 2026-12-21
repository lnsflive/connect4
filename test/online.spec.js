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
