import { test, type Page } from '@playwright/test'
import { readFileSync, mkdirSync } from 'node:fs'

const seed = JSON.parse(readFileSync(process.env.SHOTS_SEED!, 'utf8'))
const outDir = process.env.SHOTS_OUT!
mkdirSync(outDir, { recursive: true })

async function settle(page: Page) {
  await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {})
  await page.waitForTimeout(800)
}
async function shot(page: Page, name: string, full = true) {
  const project = test.info().project.name
  await page.screenshot({ path: `${outDir}/web/${project}/${name}.png`, fullPage: full, timeout: 20_000 }).catch((e) => console.log('screenshot failed', name, String(e).slice(0, 120)))
}
async function asUser(page: Page, userId: string) {
  await page.addInitScript((id) => localStorage.setItem('tidewell.development-user-id', id), userId)
}

const pages: [string, string][] = [
  ['01-today', '/'],
  ['02-inbox', '/inbox'],
  ['03-calendar', '/calendar'],
  ['04-projects', '/projects'],
  ['05-notes', '/notes'],
  ['06-files', '/files'],
  ['07-groups', '/groups'],
  ['08-group-assignments', seed.groupId ? `/groups/${seed.groupId}/assignments` : '/groups'],
  ['09-settings', '/settings'],
  ['10-operations', '/operations'],
  ['11-join', '/join'],
  ['12-privacy', '/privacy'],
  ['13-terms', '/terms'],
  ['14-delete-account', '/delete-account'],
  ['15-not-found', '/missing-page'],
]

test('populated screens', async ({ page }) => {
  page.on('console', (m) => { if (m.type() === 'error') console.log('console error', page.url(), m.text().slice(0, 200)) })
  await asUser(page, seed.userId)
  for (const [name, path] of pages) {
    try {
      await page.goto(path)
      await settle(page)
      await shot(page, name)
    } catch (e) { console.log('shot failed', name, String(e).slice(0, 200)) }
  }
  // Interactive surfaces
  try {
    await page.goto('/'); await settle(page)
    await page.keyboard.press('Control+k'); await page.waitForTimeout(500); await shot(page, '20-command-palette', false)
    await page.keyboard.press('Escape'); await page.waitForTimeout(300)
    await page.keyboard.press('?'); await page.waitForTimeout(500); await shot(page, '21-shortcut-help', false)
    await page.keyboard.press('Escape')
  } catch (e) { console.log('interactive failed', String(e).slice(0, 200)) }
  for (const [name, label] of [['22-new-task', /new task|add task|create task/i], ['23-new-project', /new project/i]] as const) {
    try {
      await page.goto(name === '23-new-project' ? '/projects' : '/'); await settle(page)
      await page.getByRole('button', { name: label }).first().click({ timeout: 2500 })
      await page.waitForTimeout(600); await shot(page, name, false)
    } catch (e) { console.log('dialog failed', name, String(e).slice(0, 160)) }
  }
  try {
    await page.goto('/calendar'); await settle(page)
    for (const view of ['Day', 'Month', 'Agenda']) {
      const b = page.getByRole('button', { name: view, exact: true }).or(page.getByRole('tab', { name: view, exact: true })).or(page.getByRole('radio', { name: view, exact: true }))
      if (await b.count()) { await b.first().click(); await settle(page); await shot(page, `03-calendar-${view.toLowerCase()}`) }
    }
  } catch (e) { console.log('calendar views failed', String(e).slice(0, 160)) }
  try {
    await page.goto('/notes'); await settle(page)
    await page.getByText('Proposal outline').first().click({ timeout: 2500 }); await settle(page); await shot(page, '05-notes-open')
  } catch (e) { console.log('note open failed', String(e).slice(0, 160)) }
  try {
    await page.goto('/projects'); await settle(page)
    await page.getByText('Thesis proposal').first().click({ timeout: 2500 }); await settle(page); await shot(page, '04-projects-open')
  } catch (e) { console.log('project open failed', String(e).slice(0, 160)) }
})

test('empty screens (new user)', async ({ page }) => {
  await asUser(page, crypto.randomUUID())
  for (const [name, path] of pages.slice(0, 7)) {
    try { await page.goto(path); await settle(page); await shot(page, `empty-${name}`) } catch (e) { console.log('empty failed', name) }
  }
})

test('signed out', async ({ page }) => {
  await page.route('**/api/v1/session', (r) => r.fulfill({ status: 401, contentType: 'application/json', body: '{"error":{"code":"unauthorized","message":"Sign in"}}' }))
  await page.route('**/api/v1/development/session', (r) => r.fulfill({ status: 401, contentType: 'application/json', body: '{"error":{"code":"unauthorized","message":"Sign in"}}' }))
  await page.goto('/'); await settle(page); await shot(page, '00-public-home')
  await page.goto('/inbox'); await settle(page); await shot(page, '00-signed-out-inbox')
})

test('api error state', async ({ page }) => {
  await asUser(page, seed.userId)
  await page.route('**/api/v1/tasks**', (r) => r.fulfill({ status: 500, contentType: 'application/json', body: '{"error":{"code":"internal","message":"Something went wrong"}}' }))
  await page.goto('/'); await settle(page); await shot(page, '30-error-today')
  await page.goto('/inbox'); await settle(page); await shot(page, '30-error-inbox')
})
