import { expect, test } from '@playwright/test'

/**
 * The core loop on a fresh install: pick a ready deck, study it from the
 * keyboard, see the session result and the stats. Specs share one engine and
 * run in order (see playwright.config.ts).
 */
test.describe.configure({ mode: 'serial' })

test('first launch: add a library deck from Today', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Your English starts here' })).toBeVisible()

  await page.getByRole('radio', { name: /Basic/ }).click()
  await page.getByRole('button', { name: 'Add First week at work' }).click()
  await expect(page.getByText('First week at work added. 15 new cards')).toBeVisible()
  await expect(
    page
      .getByRole('link', { name: /Study now · 15/ })
      .or(page.getByRole('button', { name: /Study now · 15/ })),
  ).toBeVisible()
})

test('study every new card with the keyboard', async ({ page }) => {
  await page.goto('/#/study')
  const showAnswer = page.getByRole('button', { name: /Show answer/ })
  const done = page.getByRole('heading', { name: 'Flawless! Not a single miss.' })
  await expect(showAnswer).toBeVisible()

  // Easy graduates a new card straight to review, so each card comes up once.
  for (let answered = 0; answered < 20 && !page.url().includes('/study/done'); answered++) {
    await page.keyboard.press('Space')
    await expect(page.getByRole('button', { name: /^Easy/ })).toBeVisible()
    await page.keyboard.press('4')
    await expect(showAnswer.or(done)).toBeVisible()
  }

  await expect(page).toHaveURL(/#\/study\/done/)
  await expect(done).toBeVisible()
  await page
    .getByRole('button', { name: 'Back to Today' })
    .or(page.getByRole('link', { name: 'Back to Today' }))
    .click()
  await expect(page.getByText('All caught up!')).toBeVisible()
})

test('stats show the session', async ({ page }) => {
  await page.goto('/#/stats')
  await expect(page.getByRole('heading', { name: 'Stats' })).toBeVisible()
  await expect(page.getByText('Reviews today')).toBeVisible()
  await expect(page.getByText('15', { exact: true }).first()).toBeVisible()
})
