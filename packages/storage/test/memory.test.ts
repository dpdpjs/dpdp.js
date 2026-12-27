import { MemoryConsentStore } from "@dpdpjs/storage";
import { consentStoreContract } from "@dpdpjs/storage/testing";
import { describe, expect, it } from "vitest";

describe("MemoryConsentStore", () => {
  for (const { name, run } of consentStoreContract(() => new MemoryConsentStore())) it(name, run);
});

describe("consentStoreContract", () => {
  it("fails for a store that accepts duplicates", async () => {
    class Broken extends MemoryConsentStore {
      override append() {
        return Promise.resolve();
      }
    }
    const results = await Promise.allSettled(
      consentStoreContract(() => new Broken()).map((entry) => entry.run()),
    );
    expect(results.filter((result) => result.status === "rejected").length).toBeGreaterThan(5);
  });
});
