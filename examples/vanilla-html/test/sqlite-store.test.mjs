import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createConsentEngine } from "@dpdpjs/consent";
import { consentStoreContract } from "@dpdpjs/storage/testing";
import { describe, expect, it } from "vitest";
import { privacyConfig } from "../privacy.config.mjs";
import { SqliteConsentStore } from "../sqlite-store.mjs";

describe("SqliteConsentStore", () => {
  for (const { name, run } of consentStoreContract(() => new SqliteConsentStore(":memory:"))) {
    it(name, run);
  }

  it("keeps consent after the database is closed and opened again", async () => {
    const folder = mkdtempSync(join(tmpdir(), "dpdp-sqlite-"));
    const path = join(folder, "consent.sqlite");
    try {
      const first = new SqliteConsentStore(path);
      await createConsentEngine({ ...privacyConfig, store: first }).grant({
        subjectId: "s1",
        purposes: ["analytics"],
        notice: { id: "website", version: "2027-01", language: "en" },
      });
      first.close();
      const second = new SqliteConsentStore(path);
      const engine = createConsentEngine({ ...privacyConfig, store: second });
      expect(await engine.hasConsent({ subjectId: "s1" }, "analytics")).toBe(true);
      second.close();
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });
});
