# Self-hosting and CDNs

## Host the file yourself

This is the recommended way. No other company sees your visitors, and your Content-Security-Policy stays simple.

Copy `node_modules/@dpdpjs/browser/dist/dpdp.min.js` to your site with the version in its name, for example `/assets/dpdp-0.1.0.min.js`. A file with a version never changes, so you can cache it for a year:

```
Cache-Control: public, max-age=31536000, immutable
```

| File              | Use                                 |
| ----------------- | ----------------------------------- |
| `dpdp.min.js`     | Script tag, global `DPDP`           |
| `dpdp.js`         | The same, readable                  |
| `dpdp.esm.min.js` | `<script type="module">`            |
| `*.map`           | Source maps for debugging. Optional |
| `integrity.json`  | SHA-384 hashes of the three scripts |

## Use a CDN

jsDelivr and unpkg serve files of packages that are on npm. **`@dpdpjs/browser` is not published yet, so these addresses do not work today.** After the release, they follow this pattern. Replace `VERSION` and `HASH`:

```html
<script
  src="https://cdn.jsdelivr.net/npm/@dpdpjs/browser@VERSION/dist/dpdp.min.js"
  integrity="HASH"
  crossorigin="anonymous"
></script>
```

Always write the full version. Take the hash from `integrity.json` in the npm package, not from the CDN. The browser then refuses a file that was changed.

A CDN sees the IP address of every visitor. Include that in your own review.

## Content-Security-Policy

With the file on your own site, `default-src 'self'` is enough. The styles need no `unsafe-inline` in the supported browsers. Put the `DPDP.init` call in a file, or give the inline script a nonce. If the API is on another origin, add it to `connect-src`.
