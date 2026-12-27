import { DpdpError } from "./errors.js";
import { isId, isRecord, isSafeUrl } from "./validate.js";

export interface PurposeTranslation {
  name: string;
  description: string;
  dataItems: readonly string[];
}

export interface Purpose extends PurposeTranslation {
  /** Short ID used in your code, for example `"analytics"`. */
  id: string;
  /**
   * The legal reason, when you process this data without consent, for example `"Section 7(a)"`.
   * People then see the purpose, but are not asked about it.
   */
  withoutConsent?: string;
  /** Keyed by language tag, for example `hi`. */
  translations?: Readonly<Record<string, PurposeTranslation>>;
}

export interface NoticeTranslation {
  /** Name of the language in that language, for example `"हिन्दी"`. */
  label: string;
  title: string;
  summary: string;
  dir?: "ltr" | "rtl";
  /** Button texts and other interface strings. */
  messages?: Readonly<Record<string, string>>;
}

export interface Notice {
  /** Change it when the meaning of the notice or a purpose changes. */
  version: string;
  /** Language of the texts below. Default: `"en"`. */
  language?: string;
  /** Needed only with `translations`. Default: `"English"`. */
  label?: string;
  title: string;
  summary: string;
  dir?: "ltr" | "rtl";
  messages?: Readonly<Record<string, string>>;
  /** Where a person uses their rights. */
  rightsUrl: string;
  /** Where a person learns how to complain to the Data Protection Board. */
  complaintUrl: string;
  policyUrl?: string;
  /** Who answers questions about the processing. */
  contact: string;
  translations?: Readonly<Record<string, NoticeTranslation>>;
}

export interface PrivacyConfig {
  purposes: readonly Purpose[];
  notice: Notice;
}

/** The notice a person saw. */
export interface NoticeRef {
  version: string;
  language: string;
}

export const defaultLanguage = (notice: Notice): string => notice.language ?? "en";

export const needsConsent = (purpose: Purpose): boolean => purpose.withoutConsent === undefined;

function fail(message: string): never {
  throw new DpdpError("INVALID_CONFIG", message);
}

function text(value: unknown, path: string): void {
  if (typeof value !== "string" || value.trim() === "") fail(`${path} must be a non-empty string`);
}

function purposeText(value: Record<string, unknown>, path: string): void {
  text(value.name, `${path}.name`);
  text(value.description, `${path}.description`);
  const { dataItems } = value;
  if (!Array.isArray(dataItems) || dataItems.length === 0) {
    fail(`${path}.dataItems must list at least one item of personal data`);
  }
  dataItems.forEach((item, index) => text(item, `${path}.dataItems[${index}]`));
}

function noticeText(value: Record<string, unknown>, path: string): void {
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

function translations(value: unknown, path: string): [string, Record<string, unknown>][] {
  if (value === undefined) return [];
  if (!isRecord(value)) fail(`${path} must be an object`);
  return Object.entries(value).map(([tag, entry]) => {
    if (!isId(tag)) fail(`${path} has a key that is not a language tag`);
    if (!isRecord(entry)) fail(`${path}.${tag} must be an object`);
    return [tag, entry];
  });
}

/** Throws `INVALID_CONFIG` with the path of the first problem. */
export function assertPrivacyConfig(value: unknown): asserts value is PrivacyConfig {
  if (!isRecord(value)) fail("privacy config must be an object");
  const { purposes, notice } = value;
  if (!Array.isArray(purposes) || purposes.length === 0) fail("purposes must not be empty");
  purposes.forEach((entry: unknown, index) => {
    const path = `purposes[${index}]`;
    if (!isRecord(entry)) fail(`${path} must be an object`);
    if (!isId(entry.id)) fail(`${path}.id is not a valid ID`);
    purposeText(entry, path);
    if (entry.withoutConsent !== undefined) text(entry.withoutConsent, `${path}.withoutConsent`);
    for (const [tag, translation] of translations(entry.translations, `${path}.translations`)) {
      purposeText(translation, `${path}.translations.${tag}`);
    }
  });
  const ids = (purposes as Purpose[]).map((entry) => entry.id);
  if (new Set(ids).size !== ids.length) fail("purposes must have unique ids");

  if (!isRecord(notice)) fail("notice must be an object");
  if (!isId(notice.version)) fail("notice.version is not a valid ID");
  if (notice.language !== undefined && !isId(notice.language)) {
    fail("notice.language must be a language tag");
  }
  noticeText(notice, "notice");
  text(notice.contact, "notice.contact");
  if (!isSafeUrl(notice.rightsUrl)) fail("notice.rightsUrl must be a safe URL");
  if (!isSafeUrl(notice.complaintUrl)) fail("notice.complaintUrl must be a safe URL");
  if (notice.policyUrl !== undefined && !isSafeUrl(notice.policyUrl)) {
    fail("notice.policyUrl must be a safe URL");
  }
  for (const [tag, translation] of translations(notice.translations, "notice.translations")) {
    text(translation.label, `notice.translations.${tag}.label`);
    noticeText(translation, `notice.translations.${tag}`);
    // A partly translated notice would mix two languages in one consent request.
    for (const entry of purposes as Purpose[]) {
      if (!entry.translations?.[tag]) {
        fail(`purpose "${entry.id}" has no "${tag}" translation, but the notice has one`);
      }
    }
  }
}
