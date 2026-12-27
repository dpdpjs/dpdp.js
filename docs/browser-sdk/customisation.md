# Customisation

```js
DPDP.init({
  apiUrl: "/api/privacy",
  ui: {
    position: "top",
    theme: { mode: "light", accent: "#0f766e", radius: "4px" },
    messages: { acceptAll: "Yes to all", rejectAll: "No to all" },
    launcher: false,
  },
});
```

| Option      | Default         | Meaning                                     |
| ----------- | --------------- | ------------------------------------------- |
| `autoShow`  | `true`          | Shows the banner when a decision is missing |
| `position`  | `"bottom"`      | `"bottom"` or `"top"`                       |
| `theme`     | `mode: "auto"`  | Colours and shape, see below                |
| `messages`  | English         | Replaces the interface strings              |
| `launcher`  | `true`          | The "Privacy choices" button                |
| `language`  | page language   | First language to show                      |
| `css`       |                 | Extra CSS                                   |
| `container` | `document.body` | Element that receives the interface         |

If you turn off the launcher, put your own `data-dpdp-open` button on every page. People must be able to withdraw as easily as they agreed.

## Theme

`mode` is `"auto"`, `"light"` or `"dark"`. The other keys are `accent`, `onAccent`, `background`, `text`, `border`, `error`, `radius`, `font` and `zIndex`. Each sets a CSS variable, for example `--dpdp-on-accent`. A colour you set applies in both light and dark mode, so set `mode` as well.

Check the contrast after you change colours. The built-in themes pass the automated WCAG 2.2 AA checks of axe.

## CSS

The interface lives in a shadow root, so your site's CSS cannot break it. Style it from outside through parts:

```css
[data-dpdp-ui]::part(banner) {
  max-width: 100%;
}
```

Parts: `banner`, `dialog`, `launcher`, `title`, `purpose`, `links`, `actions`, `button` and `error`. The `css` option adds rules inside the shadow root.

Do not make "Reject all" smaller or paler than "Accept all". Section 6(1) of the Act asks for free and unambiguous consent.

## Your own interface

Set `ui: false`. Show the notice and purposes yourself, then call `DPDP.updateConsent({ analytics: true })`. `DPDP.getConsent().needsDecision` lists the purposes to ask about.
