// Renders the Expo app through react-native-web as an approximation of the Android screens.
import { chromium, devices } from '@playwright/test'
import { readFileSync, mkdirSync } from 'node:fs'
const seed = JSON.parse(readFileSync(process.env.SHOTS_SEED, 'utf8'))
const out = process.env.SHOTS_OUT + '/mobile'
const base = 'http://127.0.0.1:8081'
const routes = [['01-today', '/'], ['02-calendar', '/calendar'], ['03-projects', '/projects'], ['04-notes', '/notes'], ['05-more', '/more'], ['06-inbox', '/inbox'], ['07-search', '/search'], ['08-focus', '/focus'], ['09-capture', '/capture'], ['10-task', `/task/${seed.taskId}`], ['11-project', `/project/${seed.projectId}`]]
const browser = await chromium.launch()
for (const scheme of ['light', 'dark']) {
  mkdirSync(`${out}/${scheme}`, { recursive: true })
  const ctx = await browser.newContext({ ...devices['Pixel 7'], colorScheme: scheme, timezoneId: 'Asia/Jakarta' })
  await ctx.route('http://127.0.0.1:3000/**', async (route) => {
    const cors = { 'access-control-allow-origin': base, 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    const res = await route.fetch()
    return route.fulfill({ response: res, headers: { ...res.headers(), ...cors } })
  })
  const page = await ctx.newPage()
  page.on('console', (m) => { if (m.type() === 'error') console.log('mobile console error', m.text().slice(0, 200)) })
  for (const [name, path] of routes) {
    try {
      await page.goto(base + path, { timeout: 180000 })
      await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {})
      await page.waitForTimeout(2500)
      await page.screenshot({ path: `${out}/${scheme}/${name}.png`, fullPage: true })
    } catch (e) { console.log('mobile shot failed', name, String(e).slice(0, 200)) }
  }
  await ctx.close()
}
// Signed-out sign-in screen
const ctx = await browser.newContext({ ...devices['Pixel 7'], colorScheme: 'light' })
const page = await ctx.newPage()
try { await page.goto('http://127.0.0.1:8082/', { timeout: 180000 }); await page.waitForTimeout(4000); await page.screenshot({ path: `${out}/light/00-sign-in.png` }) } catch (e) { console.log('sign-in shot failed', String(e).slice(0, 200)) }
await browser.close()
