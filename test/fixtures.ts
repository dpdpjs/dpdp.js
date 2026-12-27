import type { Notice, PrivacyConfig, Purpose } from "../src/shared/config.js";

export const secret = "0123456789abcdef0123456789abcdef";

export const purposes: Purpose[] = [
  {
    id: "orders",
    name: "Orders",
    description: "Deliver orders",
    dataItems: ["Address"],
    withoutConsent: "Section 7(a)",
  },
  { id: "analytics", name: "Analytics", description: "Count visits", dataItems: ["Pages"] },
  { id: "marketing", name: "Marketing", description: "Send offers", dataItems: ["Email"] },
];

export const notice: Notice = {
  version: "2",
  title: "Privacy",
  summary: "Summary",
  rightsUrl: "/rights",
  complaintUrl: "/complaint",
  contact: "privacy@example.com",
};

export const config: PrivacyConfig = { purposes, notice };
export const seen = { version: "2", language: "en" };
