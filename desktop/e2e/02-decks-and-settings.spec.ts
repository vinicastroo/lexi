import { expect, test } from '@playwright/test'

test.describe.configure({ mode: 'serial' })

test('create a deck and add a card to it', async ({ page }) => {
  await page.goto('/#/decks')
  await page.getByRole('button', { name: 'New deck' }).click()
  await page.getByRole('textbox', { name: 'Name' }).fill('Office small talk')
  await page.getByRole('button', { name: 'Create deck' }).click()
  await expect(page.getByText('Office small talk created')).toBeVisible()

  await page.getByRole('button', { name: /^Office small talk/ }).click()
  await expect(page.getByRole('heading', { name: 'Office small talk' })).toBeVisible()
  await page
    .getByRole('button', { name: /Add card/ })
    .first()
    .click()

  const dialog = page.getByRole('dialog', { name: 'New card' })
  await dialog.getByRole('textbox', { name: /Front/ }).fill('water cooler chat')
  await dialog.getByRole('textbox', { name: /Meaning/ }).fill('conversa de corredor')
  await dialog.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText('Card added')).toBeVisible()
  await expect(page.getByText('water cooler chat')).toBeVisible()
})

test('switch the interface to Portuguese and back', async ({ page }) => {
  await page.goto('/#/settings')
  await page.getByRole('radio', { name: 'Português' }).click()
  await expect(page.getByRole('link', { name: 'Hoje' })).toBeVisible()
  await page.getByRole('radio', { name: 'English' }).click()
  await expect(page.getByRole('link', { name: 'Today' })).toBeVisible()
})
