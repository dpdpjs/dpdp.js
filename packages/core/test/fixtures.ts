import type { Notice, PrivacyConfig, Purpose } from "@dpdpjs/core";

export const purposes: Purpose[] = [
  {
    id: "orders",
    name: "Orders",
    description: "Deliver orders",
    dataItems: ["Address"],
    basis: "legitimate-use",
    basisReference: "Section 7(a)",
  },
  {
    id: "analytics",
    name: "Analytics",
    description: "Count visits",
    dataItems: ["Pages"],
    basis: "consent",
  },
  {
    id: "marketing",
    name: "Marketing",
    description: "Send offers",
    dataItems: ["Email"],
    basis: "consent",
  },
];

export const notice: Notice = {
  id: "website",
  version: "2",
  language: "en",
  label: "English",
  title: "Privacy",
  summary: "Summary",
  links: { rights: "/rights", complaint: "/complaint" },
  contact: "privacy@example.com",
};

export const config: PrivacyConfig = { purposes, notice };
export const noticeRef = { id: "website", version: "2", language: "en" };
