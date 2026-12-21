import { AxeBuilder } from '@axe-core/playwright'
import { chromium } from '@playwright/test'
import { Secret, TOTP } from 'otpauth'

const base = process.env.BASE_URL || 'http://localhost:3000'
const rules = ['label', 'color-contrast']

const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { height: 1000, width: 1440 } })
const page = await context.newPage()

const scan = async (name) => {
  for (const theme of ['light', 'dark']) {
    await page.evaluate((value) => document.documentElement.setAttribute('data-theme', value), theme)
    await page.waitForTimeout(500)
    const { violations } = await new AxeBuilder({ page }).withRules(rules).analyze()
    console.log(`\n# ${name} (${theme})`)
    for (const { id, nodes } of violations) {
      for (const node of nodes) {
        console.log(`- ${id}: ${node.target.join(' ')}`)
        console.log(`  ${node.html.slice(0, 300)}`)
        const contrast = node.any.find((check) => check.id === 'color-contrast')?.data
        if (contrast) {
          console.log(`  ${contrast.contrastRatio}:1, ${contrast.fgColor} on ${contrast.bgColor}`)
        }
      }
    }
  }
}

const signIn = async () => {
  await page.goto(`${base}/admin/login`, { waitUntil: 'networkidle' })
  await page.locator('#field-email').fill('dev@example.com')
  await page.locator('#field-password').fill('test')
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
