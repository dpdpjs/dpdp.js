# dpdp.js

## 0.5.0

### Minor Changes

- 66ff3a8: - Eight built-in themes with light and dark colours: `slate`, `blue`, `teal`, `green`, `purple`, `rose`, `saffron` and `black`. Set `ui.theme.name`.
  - Three banner layouts with `ui.layout`: `box`, `cloud` and `bar`. `ui.position` now also takes `middle` and a side, for example `"bottom left"`.
  - The window with the switches can open as a side panel with `ui.preferences`.
  - The default look changed to a box in the `slate` theme. For the old look, set `ui: { layout: "bar", theme: { name: "blue", radius: "4px" } }`.
  - A wrong value for one of these options now rejects `DPDP.init()` with `INVALID_CONFIG`.

## 0.4.2

### Patch Changes

- 950b770: Clearer README with answers about the DPDP Act, and more npm keywords.

## 0.4.1

### Patch Changes

- bcc36e3: The banner is much lower: smaller text, one line for each purpose and one line for the links.

## 0.4.0

### Minor Changes

- 66d7c06: - The banner is now a bar over the full width, with the text on the left and the buttons on the right.
  - The preference centre has rows that fold, with a switch in each row. On phones it fills the screen.
  - The default corner radius is 4px. Set `theme.radius` for rounder corners.
  - If you use the `css` option with class names, check your rules. Parts for `::part()` have the same names.

## 0.3.1

### Patch Changes

- 404259f: Shorter package description.

## 0.3.0

### Minor Changes

- 9996bc9: - New look for the banner and the preference centre: cards, switches, a clearer order and better use of phone screens.
  - If you use the `css` option with class names, check your rules. Parts for `::part()` have the same names.
  - New logo.

## 0.2.0

### Minor Changes

- 30dfab2: - `onWithdraw` is repeated after an error, a timeout or a crash until it succeeds.
  - New rate limit: 60 writes per IP address and minute. Change it with `rateLimit`, and set `getClientIp` behind a CDN.
  - New `dpdp.retryWithdrawals()` and `dpdp.close()`.
  - New CDN guide.

  Updating from 0.1: SQLite and PostgreSQL tables get a new column automatically. If you use `createTable: false`, run `postgresSchema` again. Your own store needs two more functions, `readPending` and `markDone`.

## 0.1.1

### Patch Changes

- Show the logo in the README.

## 0.1.0

### Minor Changes

- 686ffd2: First release: consent banner, self-hosted consent records, SQLite and PostgreSQL stores.
