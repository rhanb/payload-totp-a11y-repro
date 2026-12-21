# payload-totp accessibility reproduction

A blank Payload 3.96.0 project (`create-payload-app`, SQLite) with `payload-totp` 3.0.7 and its
default options. It reproduces two accessibility failures in the plugin's admin views:

- **`label`**: none of the 7 inputs of the code form (the six digits and the hidden
  `one-time-code` input) has an accessible name, on the setup view, the remove dialog and the
  verify view.
- **`color-contrast`**: the "Configured" status on the account page is 4.03:1 in the light theme,
  below the 4.5:1 that WCAG AA requires.

## Run it

```sh
cp .env.example .env
pnpm install
pnpm dev
```

Then, in a second terminal:

```sh
pnpm exec playwright install chromium
pnpm axe label            # the code inputs
pnpm axe color-contrast   # the "Configured" status
```

`pnpm axe` signs up a new user for each run, then goes through the setup view, the account view,
the remove dialog and the verify view, in the light and dark themes. It can be run again as is,
whatever state the database is in. For that, and only that, `src/collections/Users.ts` lets anyone
sign up. The user `dev@example.com` / `test`, created on first start, is there to look around by
hand.

## What you see with payload-totp 3.0.7

```text
$ pnpm axe label
Setup view (light)       7 × label
Setup view (dark)        7 × label
Account view (light)     ok
Account view (dark)      ok
Remove dialog (light)    7 × label
Remove dialog (dark)     7 × label
Verify view (light)      7 × label
Verify view (dark)       7 × label

Failing markup:
- label: no accessible name
  <input autocomplete="one-time-code" inputmode="numeric">
- label: no accessible name
  <input data-1p-ignore="true" inputmode="numeric" maxlength="1" type="text">

FAIL: 42 violation(s)
```

```text
$ pnpm axe color-contrast
Account view (light)     1 × color-contrast
Remove dialog (light)    1 × color-contrast
(every other line: ok)

Failing markup:
- color-contrast: 4.03:1, #1587ba on #ffffff (light), needs 4.5:1
  <span class="index-module__W1_hIa__status">Configured</span>

FAIL: 2 violation(s)
```

## What you should see once it is fixed

Every line ends with `ok`, the last line is `PASS: no violation`, and the command exits with 0.
