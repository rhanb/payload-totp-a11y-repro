# payload-totp accessibility reproduction

A blank Payload 3.96.0 project (`create-payload-app`, SQLite) with `payload-totp` 3.0.7 and its
default options. The user `dev@example.com` / `test` is created on first start.

```sh
cp .env.example .env
pnpm install
pnpm dev
```

Then, in a second terminal (delete `repro.db` and restart `pnpm dev` before running it again):

```sh
pnpm exec playwright install chromium
pnpm axe
```
