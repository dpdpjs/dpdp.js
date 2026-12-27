import {
  assertPrivacyConfig,
  definePrivacyConfig,
  DpdpError,
  isDpdpError,
  isId,
  isSafeUrl,
  randomIds,
  type ConsentStatus,
  type Purpose,
} from "@dpdpjs/core";
import { describe, expect, expectTypeOf, it } from "vitest";
import { config, notice, purposes } from "./fixtures.js";

const [orders, analytics] = purposes as [Purpose, Purpose, Purpose];

describe("isId", () => {
  it.each(["a", "auth0|123", "user_1", "2027-01", "a".repeat(128)])("accepts %s", (id) => {
    expect(isId(id)).toBe(true);
  });
  it.each(["", "a@b.com", "__proto__", " a", "a b", "a".repeat(129), 1, null])(
    "rejects %s",
    (id) => {
      expect(isId(id)).toBe(false);
    },
  );
});

describe("isSafeUrl", () => {
  it.each(["/a", "#a", "https://a.example", "mailto:a@b.c", "tel:+91", "a/b:c"])(
    "accepts %s",
    (url) => {
      expect(isSafeUrl(url)).toBe(true);
    },
  );
  it.each([
    "javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    " javascript:alert(1)",
    "java\nscript:alert(1)",
    "\u0001javascript:alert(1)",
    "data:text/html,x",
    "vbscript:x",
    "",
    undefined,
  ])("rejects %j", (url) => {
    expect(isSafeUrl(url)).toBe(false);
  });
});

describe("assertPrivacyConfig", () => {
  it("accepts a valid config and returns it", () => {
    expect(definePrivacyConfig(config)).toBe(config);
  });

  it.each([
    ["no purposes", { purposes: [], notice }, "purposes must not be empty"],
    ["duplicate ids", { purposes: [analytics, analytics], notice }, "unique"],
    ["no data items", { purposes: [{ ...analytics, dataItems: [] }], notice }, "dataItems"],
    [
      "a legitimate use without a reference",
      { purposes: [{ ...orders, basisReference: undefined }], notice },
      "basisReference",
    ],
    [
      "an unsafe link",
      { purposes, notice: { ...notice, links: { ...notice.links, rights: "javascript:1" } } },
      "links.rights",
    ],
    [
      "a notice translation without purpose translations",
      {
        purposes,
        notice: { ...notice, translations: { hi: { label: "हिन्दी", title: "t", summary: "s" } } },
      },
      'no "hi" translation',
    ],
    ["null", null, "must be an object"],
  ])("rejects %s", (_name, value, message) => {
    expect(() => assertPrivacyConfig(value)).toThrow(message);
  });
});

describe("helpers", () => {
  it("creates unique UUID v4 values", () => {
    const ids = Array.from({ length: 1000 }, () => randomIds.next());
    expect(new Set(ids).size).toBe(1000);
    expect(ids[0]).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it("recognises errors by code", () => {
    const error = new DpdpError("NETWORK", "x");
    expect(isDpdpError(error, "NETWORK")).toBe(true);
    expect(isDpdpError(error, "BACKEND")).toBe(false);
    expect(isDpdpError(new Error("x"))).toBe(false);
  });

  it("has the documented types", () => {
    expectTypeOf<ConsentStatus>().toEqualTypeOf<
      "not_asked" | "granted" | "refused" | "withdrawn"
    >();
    expectTypeOf(definePrivacyConfig(config)).toEqualTypeOf(config);
  });
});
