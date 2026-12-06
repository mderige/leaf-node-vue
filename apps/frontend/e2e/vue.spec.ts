import { test, expect } from '@playwright/test'

test('root redirects to Discover', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveURL(/\/discover$/)
  await expect(page.locator('h1')).toHaveText('Discover')
})
