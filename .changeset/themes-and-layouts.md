---
"dpdp.js": minor
---

- Eight built-in themes with light and dark colours: `slate`, `blue`, `teal`, `green`, `purple`, `rose`, `saffron` and `black`. Set `ui.theme.name`.
- Three banner layouts with `ui.layout`: `box`, `cloud` and `bar`. `ui.position` now also takes `middle` and a side, for example `"bottom left"`.
- The window with the switches can open as a side panel with `ui.preferences`.
- The default look changed to a box in the `slate` theme. For the old look, set `ui: { layout: "bar", theme: { name: "blue", radius: "4px" } }`.
- A wrong value for one of these options now rejects `DPDP.init()` with `INVALID_CONFIG`.
