import { DpdpError } from "./errors.js";
import { isId, isRecord, isSafeUrl } from "./validate.js";

/**
 * Why a purpose may be processed. The implementing organisation decides this.
 *
 * - `consent`: section 4(1)(a) of the Act. The only basis the consent engine records.
 * - `legitimate-use`: section 4(1)(b), one of the uses listed in section 7.
 * - `other`: an exemption or another law, explained in `basisReference`.
 */
export type ProcessingBasis = "consent" | "legitimate-use" | "other";

export interface PurposeTranslation {
  name: string;
  description: string;
  dataItems: readonly string[];
}

export interface Purpose {
  id: string;
  name: string;
  /** What the processing does and which goods, services or uses it enables. */
  description: string;
  /** Itemised personal data, for example `["Pages viewed", "Device type"]`. */
  dataItems: readonly string[];
  basis: ProcessingBasis;
  /** For example `"Section 7(a)"`. Required unless `basis` is `consent`. */
  basisReference?: string;
  /** Keyed by BCP 47 language tag. */
  translations?: Readonly<Record<string, PurposeTranslation>>;
}

export interface NoticeRef {
  id: string;
  version: string;
  /** BCP 47 tag of the language the person read. */
  language: string;
}

export interface NoticeTranslation {
  /** Name of the language in that language, for example `"हिन्दी"`. */
  label: string;
  title: string;
  summary: string;
  dir?: "ltr" | "rtl";
  /** Interface strings for this language. See `Messages` in `@dpdpjs/ui`. */
  messages?: Readonly<Record<string, string>>;
}

export interface Notice extends NoticeRef, NoticeTranslation {
  links: {
    /** Where a person exercises their rights. */
    rights: string;
    /** How a person complains to the Data Protection Board. */
    complaint: string;
    policy?: string;
  };
  /** Contact details of the person who answers questions about the processing. */
  contact: string;
  /** Keyed by BCP 47 language tag. */
  translations?: Readonly<Record<string, NoticeTranslation>>;
}

export interface PrivacyConfig {
  purposes: readonly Purpose[];
  notice: Notice;
}

function fail(message: string): never {
  throw new DpdpError("INVALID_CONFIG", message);
}

function text(value: unknown, path: string): void {
  if (typeof value !== "string" || value.trim() === "") fail(`${path} must be a non-empty string`);
}

function items(value: unknown, path: string): void {
  if (!Array.isArray(value) || value.length === 0) {
    fail(`${path} must list at least one item of personal data`);
  }
  value.forEach((item, index) => text(item, `${path}[${index}]`));
}

function purpose(value: unknown, path: string): void {
  if (!isRecord(value)) fail(`${path} must be an object`);
  if (!isId(value.id)) fail(`${path}.id is not a valid ID`);
  text(value.name, `${path}.name`);
  text(value.description, `${path}.description`);
  items(value.dataItems, `${path}.dataItems`);
  if (value.basis !== "consent" && value.basis !== "legitimate-use" && value.basis !== "other") {
    fail(`${path}.basis must be "consent", "legitimate-use" or "other"`);
  }
  if (value.basis !== "consent") text(value.basisReference, `${path}.basisReference`);
  if (value.translations !== undefined) {
    if (!isRecord(value.translations)) fail(`${path}.translations must be an object`);
    for (const [tag, translation] of Object.entries(value.translations)) {
      const at = `${path}.translations.${tag}`;
      if (!isRecord(translation)) fail(`${at} must be an object`);
      text(translation.name, `${at}.name`);
      text(translation.description, `${at}.description`);
      items(translation.dataItems, `${at}.dataItems`);
    }
  }
}

function noticeText(value: Record<string, unknown>, path: string): void {
  text(value.label, `${path}.label`);
  text(value.title, `${path}.title`);
  text(value.summary, `${path}.summary`);
  if (value.dir !== undefined && value.dir !== "ltr" && value.dir !== "rtl") {
    fail(`${path}.dir must be "ltr" or "rtl"`);
  }
  if (value.messages !== undefined) {
    if (!isRecord(value.messages)) fail(`${path}.messages must be an object`);
    for (const [key, message] of Object.entries(value.messages)) {
      text(message, `${path}.messages.${key}`);
    }
  }
}

/** Throws `INVALID_CONFIG` with the path of the first problem. */
export function assertPrivacyConfig(value: unknown): asserts value is PrivacyConfig {
  if (!isRecord(value)) fail("privacy config must be an object");
  const { purposes, notice } = value;
  if (!Array.isArray(purposes) || purposes.length === 0) fail("purposes must not be empty");
  purposes.forEach((entry, index) => purpose(entry, `purposes[${index}]`));
  const ids = (purposes as Purpose[]).map((entry) => entry.id);
  if (new Set(ids).size !== ids.length) fail("purposes must have unique ids");

  if (!isRecord(notice)) fail("notice must be an object");
  if (!isId(notice.id)) fail("notice.id is not a valid ID");
  if (!isId(notice.version)) fail("notice.version is not a valid ID");
  if (!isId(notice.language)) fail("notice.language must be a language tag");
  noticeText(notice, "notice");
  text(notice.contact, "notice.contact");
  if (!isRecord(notice.links)) fail("notice.links must be an object");
  const { rights, complaint, policy } = notice.links;
  if (!isSafeUrl(rights)) fail("notice.links.rights must be a safe URL");
  if (!isSafeUrl(complaint)) fail("notice.links.complaint must be a safe URL");
  if (policy !== undefined && !isSafeUrl(policy)) fail("notice.links.policy must be a safe URL");
  if (notice.translations !== undefined) {
    if (!isRecord(notice.translations)) fail("notice.translations must be an object");
    for (const [tag, translation] of Object.entries(notice.translations)) {
      if (!isId(tag)) fail("notice.translations has a key that is not a language tag");
      if (!isRecord(translation)) fail(`notice.translations.${tag} must be an object`);
      noticeText(translation, `notice.translations.${tag}`);
      // A partly translated notice would mix two languages in one consent request.
      for (const entry of purposes as Purpose[]) {
        if (!entry.translations?.[tag]) {
          fail(`purpose "${entry.id}" has no "${tag}" translation, but the notice has one`);
        }
      }
    }
  }
}

/** Identity function that checks the config and keeps its type. */
export function definePrivacyConfig<const T extends PrivacyConfig>(config: T): T {
  assertPrivacyConfig(config);
  return config;
}
