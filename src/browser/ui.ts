import {
  defaultLanguage,
  needsConsent,
  type NoticeTranslation,
  type PrivacyConfig,
  type Purpose,
} from "../shared/config.js";
import type { ConsentState } from "../shared/consent.js";
import { DpdpError } from "../shared/errors.js";
import { isSafeUrl } from "../shared/validate.js";
import { defaultMessages, type Messages } from "./messages.js";
import { styles } from "./styles.js";
import { themeCss, themes, type ThemeName } from "./themes.js";

type Vertical = "bottom" | "top" | "middle";

export interface Theme {
  /** A built-in theme with light and dark colours. Default: `"slate"`. */
  name?: ThemeName;
  /** Default: `"auto"`, which follows the operating system. */
  mode?: "light" | "dark" | "auto";
  accent?: string;
  onAccent?: string;
  background?: string;
  text?: string;
  border?: string;
  error?: string;
  radius?: string;
  font?: string;
  zIndex?: string;
}

export interface UIOptions {
  /** `box` is a small window, `cloud` a wide one, `bar` fills the width. Default: `"box"`. */
  layout?: "box" | "cloud" | "bar";
  /** Without a side, a box is on the right and a cloud in the centre. Default: `"bottom"`. */
  position?: Vertical | `${Vertical} ${"left" | "center" | "right"}`;
  /** Where the window with the switches opens. Default: `"center"`. */
  preferences?: "center" | "left" | "right";
  theme?: Theme;
  /** Replaces strings of the notice's default language. */
  messages?: Partial<Messages>;
  /** Extra CSS, added after the built-in rules. */
  css?: string;
  /** Shows a "Privacy choices" button after the first choice. Default: `true`. */
  launcher?: boolean;
  /** First language to show. Default: the page language when the notice has it. */
  language?: string;
}

interface ConsentUIOptions extends UIOptions, PrivacyConfig {
  getState(): ConsentState | null;
  /** Saves the choices. When it rejects, the interface stays open and shows an error. */
  onSubmit(choices: Record<string, boolean>, language: string): Promise<unknown>;
}

export interface ConsentUI {
  showBanner(): void;
  hideBanner(): void;
  showPreferences(): void;
  destroy(): void;
}

type Child = Node | string | null;

function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attributes: Record<string, string> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  // Strings become text nodes, so markup in a notice is shown as text and never parsed.
  element.append(...children.filter((child) => child !== null));
  return element;
}

export function createConsentUI(options: ConsentUIOptions): ConsentUI {
  const { notice, purposes } = options;
  const layout = oneOf("layout", options.layout ?? "box", ["box", "cloud", "bar"]);
  const preferences = oneOf("preferences", options.preferences ?? "center", [
    "center",
    "left",
    "right",
  ]);
  const [vertical = "", side = layout === "cloud" ? "center" : "right"] = (
    options.position ?? "bottom"
  ).split(" ");
  oneOf("position", vertical, ["bottom", "top", "middle"]);
  oneOf("position", side, ["left", "center", "right"]);
  if (layout === "bar" && vertical === "middle") {
    throw new DpdpError("INVALID_CONFIG", '`ui.position` of a bar must be "bottom" or "top"');
  }
  const themeName = options.theme?.name ?? "slate";
  oneOf("theme.name", themeName, Object.keys(themes));

  const host = h("div", { "data-dpdp-ui": "", "data-mode": options.theme?.mode ?? "auto" });
  applyTheme(host, options.theme);
  const root = host.attachShadow({ mode: "open" });
  // Constructed style sheets work under a strict Content-Security-Policy without a nonce.
  root.adoptedStyleSheets = [styles, themeCss(themeName), options.css ?? ""].map((css) => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    return sheet;
  });

  const banner = h("section", {
    class: "banner",
    part: "banner",
    "data-layout": layout,
    "data-y": vertical,
    "data-x": side,
    "aria-labelledby": "banner-title",
  });
  const dialog = h("dialog", { part: "dialog", "aria-labelledby": "dialog-title" });
  if (preferences !== "center") dialog.dataset.side = preferences;
  const launcher = h("button", { class: "launcher", part: "launcher", type: "button" });
  banner.hidden = true;
  root.append(launcher, banner, dialog);
  launcher.addEventListener("click", () => showPreferences());

  let language = pickLanguage(notice, options.language);
  let busy = false;
  let opener: Element | null = null;
  const consentPurposes = purposes.filter(needsConsent);

  const messages = (): Messages => ({
    ...defaultMessages,
    ...options.messages,
    ...(notice.translations?.[language]?.messages ?? notice.messages),
  });
  const noticeText = (): NoticeTranslation =>
    notice.translations?.[language] ?? { ...notice, label: notice.label ?? "English" };
  const purposeText = (purpose: Purpose) => purpose.translations?.[language] ?? purpose;

  function links(): HTMLElement {
    const m = messages();
    const entries: [string, string | undefined][] = [
      [m.rights, notice.rightsUrl],
      [m.complaint, notice.complaintUrl],
      [m.policy, notice.policyUrl],
    ];
    return h(
      "ul",
      { class: "links", part: "links" },
      ...entries
        .filter((entry): entry is [string, string] => isSafeUrl(entry[1]))
        .map(([label, href]) => h("li", {}, h("a", { href }, label))),
    );
  }

  function details(withLinks = true): HTMLElement {
    const m = messages();
    return h(
      "div",
      { class: "more" },
      h("p", {}, m.withdrawInfo),
      withLinks ? links() : null,
      h("p", {}, h("strong", {}, `${m.contact}: `), notice.contact),
    );
  }

  function languagePicker(): HTMLElement | null {
    const translations = Object.entries(notice.translations ?? {});
    if (translations.length === 0) return null;
    const all: [string, NoticeTranslation][] = [
      [defaultLanguage(notice), { ...notice, label: notice.label ?? "English" }],
      ...translations,
    ];
    const select = h(
      "select",
      {},
      ...all.map(([tag, { label }]) => h("option", { value: tag, lang: tag }, label)),
    );
    select.value = language;
    select.addEventListener("change", () => {
      const surface = dialog.contains(select) ? dialog : banner;
      const draft = surface === dialog ? readToggles() : undefined;
      language = select.value;
      render(draft);
      surface.querySelector("select")?.focus();
    });
    return h("p", {}, h("label", {}, messages().language, select));
  }

  function dataLine(items: readonly string[]): HTMLElement {
    return h(
      "p",
      { class: "data" },
      h("strong", {}, `${messages().dataItems}: `),
      items.join(", "),
    );
  }

  function bannerPurpose(purpose: Purpose): HTMLElement {
    const text = purposeText(purpose);
    return h(
      "div",
      { part: "purpose" },
      h("h3", {}, text.name),
      h("p", {}, text.description),
      dataLine(text.dataItems),
    );
  }

  /** A row that folds. It starts open, so that nobody agrees to something they did not see. */
  function dialogPurpose(purpose: Purpose, control: HTMLElement): HTMLElement {
    const text = purposeText(purpose);
    return h(
      "div",
      { class: "row", part: "purpose" },
      h(
        "details",
        { open: "" },
        h("summary", {}, h("h3", { id: `purpose-${purpose.id}` }, text.name)),
        h(
          "div",
          { class: "body" },
          h("p", { id: `description-${purpose.id}` }, text.description),
          dataLine(text.dataItems),
        ),
      ),
      // Outside the summary, because a control inside a control confuses screen readers.
      control,
    );
  }

  function button(label: string, onClick: () => void, className = ""): HTMLButtonElement {
    const element = h("button", { type: "button", class: className, part: "button" }, label);
    element.addEventListener("click", () => {
      if (!busy) onClick();
    });
    return element;
  }

  const everything = (granted: boolean) =>
    Object.fromEntries(consentPurposes.map(({ id }) => [id, granted]));

  function feedback(): HTMLElement[] {
    return [
      h("p", { class: "status", role: "status" }),
      h("p", { class: "error", role: "alert", part: "error" }),
    ];
  }

  function renderBanner(): void {
    const m = messages();
    const text = noticeText();
    banner.replaceChildren(
      h(
        "div",
        { class: "scroll", tabindex: "0", role: "group", "aria-labelledby": "banner-title" },
        h("h2", { id: "banner-title", part: "title" }, text.title),
        h("p", {}, text.summary),
        languagePicker(),
        h("div", { class: "purposes" }, ...consentPurposes.map(bannerPurpose)),
        details(layout === "bar"),
      ),
      h(
        "div",
        { class: "footer" },
        ...feedback(),
        h(
          "div",
          { class: "actions", part: "actions" },
          button(m.acceptAll, () => void submit(banner, everything(true))),
          button(m.rejectAll, () => void submit(banner, everything(false))),
          button(m.choose, showPreferences, "plain"),
        ),
      ),
      ...(layout === "bar" ? [] : [h("div", { class: "strip" }, links())]),
    );
  }

  function renderDialog(draft?: Record<string, boolean>): void {
    const m = messages();
    const text = noticeText();
    const state = options.getState();
    // The cross is drawn with CSS, so the name comes from the label.
    const close = button("", closePreferences, "close");
    close.setAttribute("aria-label", m.close);
    dialog.replaceChildren(
      h(
        "div",
        { class: "head" },
        h("h2", { id: "dialog-title", part: "title" }, m.preferencesTitle),
        close,
      ),
      h(
        "div",
        { class: "scroll", tabindex: "0", role: "group", "aria-labelledby": "dialog-title" },
        h("p", {}, text.summary),
        languagePicker(),
        h(
          "div",
          { class: "rows" },
          ...purposes.map((purpose) => {
            if (!needsConsent(purpose))
              return dialogPurpose(purpose, h("span", { class: "badge" }, m.alwaysOn));
            const input = h("input", {
              type: "checkbox",
              "data-purpose": purpose.id,
              "aria-labelledby": `purpose-${purpose.id}`,
              "aria-describedby": `description-${purpose.id}`,
            });
            // Off unless the person granted this purpose before.
            input.checked =
              draft?.[purpose.id] ?? state?.purposes[purpose.id]?.status === "granted";
            return dialogPurpose(purpose, h("label", {}, input));
          }),
        ),
        details(),
      ),
      h(
        "div",
        { class: "footer" },
        ...feedback(),
        h(
          "div",
          { class: "actions", part: "actions" },
          button(m.acceptAll, () => void submit(dialog, everything(true)), "plain"),
          button(m.rejectAll, () => void submit(dialog, everything(false)), "plain"),
          button(m.save, () => void submit(dialog, readToggles())),
        ),
      ),
    );
  }

  function readToggles(): Record<string, boolean> {
    return Object.fromEntries(
      Array.from(dialog.querySelectorAll<HTMLInputElement>("input[data-purpose]"), (input) => [
        input.dataset.purpose ?? "",
        input.checked,
      ]),
    );
  }

  function render(draft?: Record<string, boolean>): void {
    host.lang = language;
    host.dir = noticeText().dir ?? "ltr";
    launcher.textContent = messages().launcher;
    renderBanner();
    renderDialog(draft);
  }

  function setBusy(surface: HTMLElement, value: boolean): void {
    busy = value;
    // aria-disabled keeps keyboard focus on the button. `disabled` would drop it.
    for (const element of surface.querySelectorAll("button")) {
      element.setAttribute("aria-disabled", String(value));
    }
    const status = surface.querySelector(".status");
    if (status) status.textContent = value ? messages().saving : "";
  }

  async function submit(surface: HTMLElement, choices: Record<string, boolean>): Promise<void> {
    const error = surface.querySelector(".error");
    if (error) error.textContent = "";
    setBusy(surface, true);
    try {
      await options.onSubmit(choices, language);
    } catch {
      setBusy(surface, false);
      if (error) error.textContent = messages().saveFailed;
      return;
    }
    setBusy(surface, false);
    closePreferences();
    hideBanner();
  }

  function updateLauncher(): void {
    launcher.hidden = options.launcher === false || !banner.hidden;
  }

  function showBanner(): void {
    if (!banner.hidden) return;
    renderBanner();
    banner.hidden = false;
    updateLauncher();
  }

  function hideBanner(): void {
    const hadFocus = banner.contains(root.activeElement);
    banner.hidden = true;
    updateLauncher();
    if (hadFocus && !launcher.hidden) launcher.focus();
  }

  function showPreferences(): void {
    if (dialog.open) return;
    opener = root.activeElement ?? document.activeElement;
    renderDialog();
    dialog.showModal();
  }

  function closePreferences(): void {
    if (dialog.open) dialog.close();
  }

  dialog.addEventListener("cancel", (event) => {
    if (busy) event.preventDefault();
  });
  dialog.addEventListener("close", () => {
    // The button that opened the dialog may be inside a banner that is now hidden.
    queueMicrotask(() => {
      const target = opener instanceof HTMLElement && isVisible(opener) ? opener : launcher;
      if (!target.hidden) target.focus();
      opener = null;
    });
  });

  render();
  updateLauncher();
  document.body.append(host);

  return {
    showBanner,
    hideBanner,
    showPreferences,
    destroy() {
      closePreferences();
      host.remove();
    },
  };
}

/** Finds typing mistakes in options. Without it, the banner would open without a style. */
function oneOf<T extends string>(name: string, value: T, allowed: readonly string[]): T {
  if (!allowed.includes(value)) {
    throw new DpdpError("INVALID_CONFIG", `\`ui.${name}\` must be one of: ${allowed.join(", ")}`);
  }
  return value;
}

function isVisible(element: HTMLElement): boolean {
  return element.isConnected && element !== document.body && element.getClientRects().length > 0;
}

function pickLanguage(notice: PrivacyConfig["notice"], requested?: string): string {
  const available = [defaultLanguage(notice), ...Object.keys(notice.translations ?? {})];
  const wanted = [requested, document.documentElement.lang].filter((tag) => tag !== undefined);
  for (const tag of wanted) {
    const base = tag.split("-")[0]?.toLowerCase();
    const match =
      available.find((entry) => entry.toLowerCase() === tag.toLowerCase()) ??
      available.find((entry) => entry.split("-")[0]?.toLowerCase() === base);
    if (match !== undefined) return match;
  }
  return defaultLanguage(notice);
}

function applyTheme(host: HTMLElement, theme: Theme = {}): void {
  const names = {
    accent: "accent",
    onAccent: "on-accent",
    background: "background",
    text: "text",
    border: "border",
    error: "error",
    radius: "radius",
    font: "font",
    zIndex: "z-index",
  } as const;
  for (const [key, name] of Object.entries(names)) {
    const value = theme[key as keyof typeof names];
    if (value !== undefined) host.style.setProperty(`--dpdp-${name}`, value);
  }
}
