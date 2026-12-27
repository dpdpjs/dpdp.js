export type DpdpErrorCode =
  | "INVALID_CONFIG"
  | "INVALID_INPUT"
  | "UNKNOWN_PURPOSE"
  | "PURPOSE_WITHOUT_CONSENT"
  | "UNKNOWN_NOTICE"
  | "IDEMPOTENCY_MISMATCH"
  | "STORE_CONFLICT"
  | "NOT_INITIALIZED"
  | "ALREADY_INITIALIZED"
  | "UNAUTHENTICATED"
  | "FORBIDDEN_ORIGIN"
  | "RATE_LIMITED"
  | "NETWORK"
  | "BACKEND";

/** Every error DPDP.js throws on purpose. Branch on `code`; messages may change. */
export class DpdpError extends Error {
  override readonly name = "DpdpError";
  readonly code: DpdpErrorCode;

  constructor(code: DpdpErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.code = code;
  }
}

/** Matches by shape, so it also works when two copies of this package are loaded. */
export function isDpdpError(value: unknown, code?: DpdpErrorCode): value is DpdpError {
  return (
    value instanceof Error &&
    value.name === "DpdpError" &&
    "code" in value &&
    (code === undefined || value.code === code)
  );
}
