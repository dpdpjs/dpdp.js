// Example texts. Write your own with the people who know your processing, and have them reviewed.
import { definePrivacyConfig } from "@dpdpjs/core";

export const privacyConfig = definePrivacyConfig({
  purposes: [
    {
      id: "orders",
      name: "Your orders",
      description: "We use these details to deliver what you order and to send you the receipt.",
      dataItems: ["Name", "Delivery address", "Order details"],
      // Decide the basis with your own advisers. This value is an example.
      basis: "legitimate-use",
      basisReference: "Section 7(a)",
    },
    {
      id: "analytics",
      name: "Analytics",
      description: "We count visits to learn which pages of this shop need work.",
      dataItems: ["Pages you open", "Device type"],
      basis: "consent",
    },
    {
      id: "marketing",
      name: "Marketing emails",
      description: "We send you offers for products like the ones you looked at.",
      dataItems: ["Email address", "Products you looked at"],
      basis: "consent",
    },
  ],
  notice: {
    id: "website",
    version: "2027-01",
    language: "en",
    label: "English",
    title: "Your privacy choices",
    summary:
      "Example Shop asks for your consent for the purposes below. You can say no to each one.",
    links: {
      rights: "/privacy.html#rights",
      complaint: "/privacy.html#complaint",
      policy: "/privacy.html",
    },
    contact: "Privacy desk, privacy@shop.example",
  },
});
