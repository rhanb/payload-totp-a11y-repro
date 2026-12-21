import { AxeBuilder } from '@axe-core/playwright'
import { chromium } from '@playwright/test'
import { Secret, TOTP } from 'otpauth'

const base = process.env.BASE_URL || 'http://localhost:3000'
const rules = process.argv.slice(2).length ? process.argv.slice(2) : ['label', 'color-contrast']
const email = `run-${Date.now()}@example.com`
const password = 'test'

const post = async (path, body, token) =>
  fetch(`${base}/api${path}`, {
    body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `JWT ${token}` }) },
    method: 'POST',
  })

const { token } = await (await post('/users/login', { email: 'dev@example.com', password })).json()
const response = await post('/users', { email, password }, token)
if (!response.ok) {
  throw new Error(`Could not create ${email}: ${response.status} ${await response.text()}`)
}

const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { height: 1000, width: 1440 } })
const page = await context.newPage()
const found = []
const samples = new Map()

console.log(`axe rules: ${rules.join(', ')}. Each run signs up a new user: ${email}\n`)

const scan = async (view) => {
  for (const theme of ['light', 'dark']) {
    await page.evaluate((value) => document.documentElement.setAttribute('data-theme', value), theme)
    await page.waitForTimeout(500)
    const { violations } = await new AxeBuilder({ page }).withRules(rules).analyze()
    const summary = violations.map(({ id, nodes }) => `${nodes.length} × ${id}`).join(', ')
    console.log(`${`${view} (${theme})`.padEnd(24)} ${summary || 'ok'}`)
    for (const { id, nodes } of violations) {
      found.push(...nodes.map(() => id))
      for (const node of nodes) {
        const html = node.html.replace(/ (style|autofocus|name)="[^"]*"/g, '')
        const contrast = node.any.find((check) => check.id === 'color-contrast')?.data
        const key = `${id} ${html} ${contrast?.contrastRatio}`
        if (!samples.has(key)) samples.set(key, { contrast, html, id, theme })
      }
    }
  }
}

const signIn = async () => {
  await page.goto(`${base}/admin/login`, { waitUntil: 'networkidle' })
  await page.locator('#field-email').fill(email)
  await page.locator('#field-password').fill(password)
  await page.getByRole('button', { name: 'Login' }).click()
  await page.waitForURL((url) => !url.pathname.endsWith('/login'))
}

await signIn()
await page.goto(`${base}/admin/setup-totp`, { waitUntil: 'networkidle' })
await scan('Setup view')

await page.getByRole('button', { name: 'Add code manually' }).click()
const secret = (await page.getByRole('code').textContent()).replace(/\s/g, '')
const code = new TOTP({ secret: Secret.fromBase32(secret) }).generate()
await page.locator('form input[type="text"]:not([autocomplete])').first().click()
await page.keyboard.type(code, { delay: 200 })
await page.waitForURL((url) => !url.pathname.endsWith('/setup-totp'))

await page.goto(`${base}/admin/account`, { waitUntil: 'networkidle' })
await scan('Account view')
await page.getByRole('button', { name: 'Remove' }).click()
await page.locator('dialog#remove-totp').waitFor()
await scan('Remove dialog')

await context.clearCookies()
await signIn()
await page.waitForURL(/verify-totp/)
await scan('Verify view')

await browser.close()

if (found.length) {
  console.log('\nFailing markup:')
  for (const { contrast, html, id, theme } of samples.values()) {
    const why = contrast
      ? `${contrast.contrastRatio}:1, ${contrast.fgColor} on ${contrast.bgColor} (${theme}), needs ${contrast.expectedContrastRatio}`
      : 'no accessible name'
    console.log(`- ${id}: ${why}\n  ${html}`)
  }
}
console.log(found.length ? `\nFAIL: ${found.length} violation(s)` : '\nPASS: no violation')
process.exitCode = found.length ? 1 : 0
