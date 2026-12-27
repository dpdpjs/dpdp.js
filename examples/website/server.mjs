// A small shop. In your own project, the import names stay the same after `npm install dpdp.js`.
import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { createDpdp } from "dpdp.js";
import { sqlite } from "dpdp.js/sqlite";

const port = Number(process.env.PORT ?? 4173);
const file = (name) => new URL(name, import.meta.url);

if (!process.env.DPDP_SECRET) {
  console.warn("DPDP_SECRET is not set. Visitors are asked again after every restart.");
}

const dpdp = createDpdp({
  store: sqlite(process.env.DATABASE ?? "consent.db"),
  secret: process.env.DPDP_SECRET ?? randomBytes(32).toString("hex"),
  secureCookie: process.env.NODE_ENV === "production",

  // Example texts. Write your own, and have them reviewed.
  purposes: [
    {
      id: "orders",
      name: "Your orders",
      description: "We use these details to deliver what you order and to send you the receipt.",
      dataItems: ["Name", "Delivery address", "Order details"],
      withoutConsent: "Section 7(a)",
    },
    {
      id: "analytics",
      name: "Analytics",
      description: "We count visits to learn which pages of this shop need work.",
      dataItems: ["Pages you open", "Device type"],
    },
    {
      id: "marketing",
      name: "Marketing emails",
      description: "We send you offers for products like the ones you looked at.",
      dataItems: ["Email address", "Products you looked at"],
    },
  ],
  notice: {
    version: "2027-01",
    title: "Your privacy choices",
    summary:
      "Example Shop asks for your consent for the purposes below. You can say no to each one.",
    rightsUrl: "/privacy.html#rights",
    complaintUrl: "/privacy.html#complaint",
    policyUrl: "/privacy.html",
    contact: "Privacy desk, privacy@shop.example",
  },

  onWithdraw({ purpose }) {
    // Remove the person from your mailing list or analytics here.
    console.log(`Consent for "${purpose}" was withdrawn`);
  },
});

const pages = {
  "/": ["public/index.html", "text/html"],
  "/privacy.html": ["public/privacy.html", "text/html"],
  "/site.js": ["public/site.js", "text/javascript"],
  "/analytics.js": ["public/analytics.js", "text/javascript"],
};

async function website(request, response) {
  const path = request.url.split("?")[0];
  if (!Object.hasOwn(pages, path)) return response.writeHead(404).end("Not found");
  const [name, type] = pages[path];
  response.writeHead(200, {
    "content-type": `${type}; charset=utf-8`,
    "content-security-policy": "default-src 'self'; base-uri 'none'; frame-ancestors 'none'",
  });
  response.end(await readFile(file(name)));
}

createServer((request, response) =>
  dpdp.handler(request, response, () => website(request, response)),
).listen(port, "127.0.0.1", () => console.log(`Example shop: http://localhost:${port}`));
