import { DpdpError } from "./errors.js";

const ID = /^[A-Za-z0-9][A-Za-z0-9._:|-]{0,127}$/;

/** Accepts 1 to 128 letters, digits and `. _ : | -`. Email addresses are rejected on purpose. */
export function isId(value: unknown): value is string {
  return typeof value === "string" && ID.test(value);
}

export function assertId(value: unknown, label: string): asserts value is string {
  if (!isId(value)) {
    throw new DpdpError(
      "INVALID_INPUT",
      `${label} must be 1 to 128 characters: letters, digits, and . _ : | - (use an opaque ID, never an email address)`,
    );
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Allows http, https, mailto, tel and relative URLs. Rejects `javascript:` and every other scheme. */
export function isSafeUrl(value: unknown): value is string {
  if (typeof value !== "string" || value === "") return false;
  // Browsers drop tabs, newlines and leading control characters before they read the scheme.
  // eslint-disable-next-line no-control-regex
  const cleaned = value.replace(/[\u0000-\u0020]/g, "");
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(cleaned)?.[1]?.toLowerCase();
  return scheme === undefined || ["http", "https", "mailto", "tel"].includes(scheme);
}
