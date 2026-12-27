# Use DPDP.js from a CDN

No npm and no build step on the website. jsDelivr and unpkg both serve the browser script.

## 1. Try it in one minute

Save this as `index.html` and open it in a browser. It needs no server. The same file is in [`examples/cdn`](../examples/cdn/index.html).

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>DPDP.js from a CDN</title>
  </head>
  <body>
    <h1>My website</h1>
    <p>Analytics: <strong id="analytics">off</strong></p>
    <button type="button" data-dpdp-open>Privacy choices</button>

    <script
      src="https://cdn.jsdelivr.net/npm/dpdp.js@0.4.2/dist/dpdp.min.js"
      integrity="sha384-e+JahdGDfiic7JaW3HqIopATw7GLuEminxt3dW7h9rQF+1BerMTypvl718oNopVT"
      crossorigin="anonymous"
    ></script>
    <script>
      DPDP.on("change", () => {
        const on = DPDP.hasConsent("analytics");
        document.getElementById("analytics").textContent = on ? "on" : "off";
      });

      // Trial only: placeholder texts, and choices stay in this tab.
      DPDP.init({ mode: "development", purposes: ["analytics", "marketing"] });
    </script>
  </body>
</html>
```

This is a trial. The texts are placeholders, and nothing is recorded as proof.

## 2. Use it on a real website

The CDN has only the browser part. The proof of consent belongs on a server you control, so set up the [server from the quick start](../README.md#quick-start) first. It also holds your purposes and your notice.

Then put this one tag on every page. `data-dpdp` is the address of your consent API:

```html
<script
  src="https://cdn.jsdelivr.net/npm/dpdp.js@0.4.2/dist/dpdp.min.js"
  integrity="sha384-e+JahdGDfiic7JaW3HqIopATw7GLuEminxt3dW7h9rQF+1BerMTypvl718oNopVT"
  crossorigin="anonymous"
  data-dpdp="/api/privacy"
></script>
```

The banner opens by itself, and a "Privacy choices" button stays on the page.

## 3. If the API has another host

For a website on `www.example.com` and an API on `privacy.example.com`, write the full address in the tag:

```html
data-dpdp="https://privacy.example.com/api/privacy"
```

On the server, allow the website:

```js
createDpdp({
  // ...
  allowedOrigins: ["https://www.example.com"],
});
```

Both hosts must belong to the same site, here `example.com`. Browsers do not send the visitor cookie to a different site.

## 4. Wait for consent

Mark a script, and it runs only after consent for its purpose:

```html
<script type="text/plain" data-dpdp-purpose="analytics" src="/analytics.js"></script>
```

Or ask in your own code:

```html
<script>
  DPDP.on("change", () => {
    if (DPDP.hasConsent("marketing")) showOffers();
  });
</script>
```

For colours, texts and position, leave out `data-dpdp` and call `DPDP.init` with [options](guide.md#looks).

## Good to know

- Keep the full version in the address. With `integrity`, the browser refuses a file that was changed. For a new version, change both. The hash is in `integrity.json` of each [release](https://github.com/dpdpjs/dpdp.js/releases).
- For unpkg, use the address `https://unpkg.com/dpdp.js@VERSION/dist/dpdp.min.js` with the same hash.
- With a Content-Security-Policy, add `https://cdn.jsdelivr.net` to `script-src`.
- A CDN sees the IP address of every visitor. To avoid that, your own server already offers the same file at `/api/privacy/dpdp.js`.
- WordPress, Magento and other platforms can use the same tag in the footer or header of the theme. They still need the API on a server.
