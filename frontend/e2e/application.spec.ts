import { expect, test } from '@playwright/test'
import { fileURLToPath } from 'node:url'
import type { Classification, ModelStatus, Sample } from '../src/types'

test('landing, dashboard, live demo, navigation, upload validation, 404 and mobile layout', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: /Intelligent Sorting/i })).toBeVisible()
  await expect(page.getByRole('link', { name: /Launch Dashboard/i }).first()).toBeVisible()
  await page.getByRole('link', { name: /Launch Dashboard/i }).first().click()

  await expect(page.getByRole('heading', { name: 'Sorting Dashboard' })).toBeVisible()
  await expect(page.getByText('Backend online')).toBeVisible()
  if (process.env.SORTVISION_SCREENSHOTS) {
    await page.screenshot({ path: '../docs/screenshots/dashboard.png', fullPage: true, animations: 'disabled' })
  }

  await page.getByRole('link', { name: 'AI Classifier', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'AI Classifier' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Classify', exact: true })).toBeDisabled()
  await page.getByLabel('Select waste image').setInputFiles({
    name: 'oversized.png',
    mimeType: 'image/png',
    buffer: Buffer.alloc(11 * 1024 * 1024),
  })
  await expect(page.getByText('Choose an image no larger than 10 MB.')).toBeVisible()

  await page.getByRole('link', { name: 'Sorting Simulation' }).click()
  await expect(page.getByRole('heading', { name: 'Sorting Simulation' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeDisabled()
  if (process.env.SORTVISION_SCREENSHOTS) {
    await page.screenshot({ path: '../docs/screenshots/simulation.png', fullPage: true, animations: 'disabled' })
  }

  await page.goto('/#live-demo')
  await expect(page.getByText('LIVE PRESENTATION MODE')).toBeVisible()
  await page.getByRole('link', { name: /Dashboard/i }).first().click()
  await expect(page.getByRole('heading', { name: 'Sorting Dashboard' })).toBeVisible()

  await page.goto('/#nonexistent-route')
  await expect(page.getByRole('heading', { name: /Signal outside sorting cell/i })).toBeVisible()
  await page.getByRole('link', { name: /Open Dashboard/i }).click()
  await expect(page.getByRole('heading', { name: 'Sorting Dashboard' })).toBeVisible()

  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Open navigation' }).click()
  await page.getByRole('link', { name: 'Analytics', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Analytics' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  await page.getByRole('button', { name: 'Use light theme' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
})

test('trained inference through robotic completion, replay, history, dashboard and CSV', async ({ page, request }) => {
  const status: ModelStatus = await (await request.get('/api/model/status')).json()
  const samples: Sample[] = await (await request.get('/api/samples')).json()
  test.skip(!status.available || !samples.length, 'Train the model and prepare RealWaste samples first.')
  const selected = samples[0]
  const beforeBins = await (await request.get('/api/bins')).json()
  const beforeAnalytics = await (await request.get('/api/analytics')).json()
  await page.goto('/#classifier')
  await page.getByRole('button', { name: 'Samples', exact: true }).click()
  await page.getByRole('button', { name: new RegExp(selected.label, 'i') }).click()
  await expect(page.getByAltText('Selected waste image')).toBeVisible()
  await page.getByRole('button', { name: 'Upload', exact: true }).click()
  const sampleFile = fileURLToPath(new URL(`../../samples/images/${selected.label}.jpg`, import.meta.url))
  await page.getByLabel('Select waste image').setInputFiles(sampleFile)
  await expect(page.getByText(`${selected.label}.jpg`, { exact: true })).toBeVisible()
  const result = page.waitForResponse(response => response.url().endsWith('/api/classify') && response.status() === 201)
  await page.getByRole('button', { name: 'Classify', exact: true }).click()
  const record: Classification = await (await result).json()
  try {
    expect(record.source).toBe('upload')
    await expect(page.getByText('Assigned destination')).toBeVisible()
    await expect
      .poll(() =>
        page
          .locator('.probabilities .meter i')
          .first()
          .evaluate(element => Math.round(parseFloat((element as HTMLElement).style.width))),
      )
      .toBe(Math.round(record.confidence * 100))
    if (process.env.SORTVISION_SCREENSHOTS) {
      await page.screenshot({ path: '../docs/screenshots/classifier.png', fullPage: true, animations: 'disabled' })
    }
    await page.getByRole('button', { name: 'Send to robot' }).click()
    await page.getByLabel('Simulation speed').selectOption(process.env.SORTVISION_SCREENSHOTS ? '1' : '2')
    await page.getByRole('button', { name: 'Start', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Pause' })).toBeEnabled()
    await page.getByRole('button', { name: 'Pause' }).click()
    await page.getByRole('button', { name: 'Resume' }).click()
    if (process.env.SORTVISION_SCREENSHOTS) {
      await expect(page.locator('.live-label', { hasText: 'Transferring item' })).toBeVisible()
      await page.getByRole('button', { name: 'Pause' }).click()
      await page.screenshot({ path: '../docs/screenshots/simulation.png', fullPage: true, animations: 'disabled' })
      await page.getByLabel('Simulation speed').selectOption('2')
      await page.getByRole('button', { name: 'Resume' }).click()
    }
    await expect(page.locator('.live-label', { hasText: 'Cycle complete' })).toBeVisible({ timeout: 15_000 })
    const completed = await (await request.get(`/api/history/${record.id}`)).json()
    expect(completed.sorting_status).toBe('completed')
    const after = await (await request.get('/api/bins')).json()
    expect(after.find((item: { id: string }) => item.id === completed.destination).count).toBe(
      beforeBins.find((item: { id: string }) => item.id === completed.destination).count + 1,
    )
    await page.getByRole('button', { name: 'Replay' }).click()
    await expect(page.getByRole('button', { name: 'Pause' })).toBeEnabled()
    await expect(page.locator('.live-label', { hasText: 'Cycle complete' })).toBeVisible({ timeout: 15_000 })
    expect(await (await request.get('/api/bins')).json()).toEqual(after)
    await page.getByRole('link', { name: 'History', exact: true }).click()
    await expect(page.getByRole('link', { name: new RegExp(record.original_filename) })).toBeVisible()
    expect(await (await request.get('/api/export/csv')).text()).toContain(record.id)
    await page.getByRole('link', { name: 'Dashboard', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Sorting Dashboard' })).toBeVisible()
    const summary = await (await request.get('/api/analytics')).json()
    expect(summary.total).toBe(beforeAnalytics.total + 1)
    if (process.env.SORTVISION_SCREENSHOTS) {
      const total = page.locator('.stat-card').filter({ hasText: 'Items processed' })
      await expect(total.getByText(String(summary.total), { exact: true })).toBeVisible()
      await expect(page.locator('.recharts-pie-sector path').first()).toBeVisible()
      await page.screenshot({ path: '../docs/screenshots/dashboard.png', fullPage: true, animations: 'disabled' })
    }
    const evaluation = await (await request.get('/api/model/metrics')).json()
    await page.getByRole('link', { name: 'Model Performance', exact: true }).click()
    if (evaluation.status === 'available') {
      await expect(page.getByRole('heading', { name: 'Per-class performance' })).toBeVisible()
      await expect(page.getByRole('img', { name: 'Confusion matrix', exact: true })).toBeVisible()
    } else {
      await expect(page.getByRole('heading', { name: 'Evaluation pending' })).toBeVisible()
    }
  } finally {
    await request.delete(`/api/history/${record.id}`)
  }
})
