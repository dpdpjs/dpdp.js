import { defineConfig } from "vitepress";

const page = (text, link) => ({ text, link });

export default defineConfig({
  title: "DPDP.js",
  description: "Open-source privacy libraries for JavaScript developers",
  lang: "en",
  ignoreDeadLinks: "localhostLinks",
  themeConfig: {
    search: { provider: "local" },
    socialLinks: [{ icon: "github", link: "https://github.com/dpdpjs/dpdp.js" }],
    sidebar: [
      {
        text: "Guides",
        items: [
          page("Introduction", "/guides/introduction"),
          page("Quick start", "/guides/quick-start"),
          page("Consent", "/guides/consent"),
          page("Withdrawal", "/guides/withdrawal"),
          page("Storage adapters", "/guides/storage-adapters"),
          page("Troubleshooting", "/guides/troubleshooting"),
        ],
      },
      {
        text: "Browser SDK",
        items: [
          page("Overview", "/browser-sdk/"),
          page("Customisation", "/browser-sdk/customisation"),
          page("Self-hosting and CDNs", "/browser-sdk/distribution"),
        ],
      },
      {
        text: "Reference",
        items: [
          page("API reference", "/api-reference/"),
          page("HTTP API", "/api-reference/http"),
          page("Regulatory mapping", "/regulatory-mapping/"),
        ],
      },
      {
        text: "Security",
        items: [
          page("Security guide", "/security/"),
          page("Threat model", "/security/threat-model"),
          page("Security testing", "/security/testing"),
        ],
      },
      {
        text: "Project",
        items: [
          page("Architecture", "/architecture/"),
          page("Decisions", "/architecture/decisions/"),
          page("Roadmap", "/architecture/roadmap"),
        ],
      },
    ],
  },
});
