export const styles = `
:host {
  all: initial;
  --dpdp-accent: #1d4ed8;
  --dpdp-on-accent: #ffffff;
  --dpdp-background: #ffffff;
  --dpdp-text: #1f2937;
  --dpdp-border: #6b7280;
  --dpdp-error: #b91c1c;
  --dpdp-radius: 4px;
  --dpdp-font: system-ui, sans-serif;
  --dpdp-z-index: 2147483000;
}
:host([data-mode="dark"]) {
  --dpdp-accent: #93c5fd;
  --dpdp-on-accent: #111827;
  --dpdp-background: #111827;
  --dpdp-text: #f3f4f6;
  --dpdp-border: #9ca3af;
  --dpdp-error: #fca5a5;
}
@media (prefers-color-scheme: dark) {
  :host([data-mode="auto"]) {
    --dpdp-accent: #93c5fd;
    --dpdp-on-accent: #111827;
    --dpdp-background: #111827;
    --dpdp-text: #f3f4f6;
    --dpdp-border: #9ca3af;
    --dpdp-error: #fca5a5;
  }
}
* { box-sizing: border-box; }
[hidden] { display: none !important; }
.banner, dialog, .launcher {
  /* Mixed from the theme, so that they fit any colours you set. */
  --quiet: color-mix(in srgb, var(--dpdp-text) 80%, var(--dpdp-background));
  --line: color-mix(in srgb, var(--dpdp-text) 15%, var(--dpdp-background));
  --soft: color-mix(in srgb, var(--dpdp-text) 4%, var(--dpdp-background));
  --card: calc(var(--dpdp-radius) * 1.6);
  font: 16px/1.5 var(--dpdp-font);
  color: var(--dpdp-text);
  background: var(--dpdp-background);
  border: 1px solid var(--line);
}
.banner, dialog { flex-direction: column; overflow: hidden; box-shadow: 0 0 24px rgb(0 0 0 / 0.22); }
.banner {
  position: fixed;
  z-index: var(--dpdp-z-index);
  inset-inline: 0;
  bottom: 0;
  max-height: 60vh;
  display: flex;
  font-size: 14px;
  border-width: 1px 0 0;
}
.banner[data-position="top"] { bottom: auto; top: 0; border-width: 0 0 1px; }
dialog {
  width: min(600px, calc(100vw - 32px));
  max-width: none;
  max-height: calc(100vh - 32px);
  padding: 0;
  margin: auto;
  border-radius: var(--card);
}
dialog[open] { display: flex; }
dialog::backdrop { background: rgb(0 0 0 / 0.55); }
.scroll { overflow-y: auto; padding: 20px 24px 16px; }
.head { display: flex; gap: 12px; align-items: center; justify-content: space-between; padding-block: 16px 0; padding-inline: 24px 16px; }
dialog .scroll { padding-top: 4px; }
.footer { padding: 16px 24px 20px; border-top: 1px solid var(--line); }
h2 { font-size: 21px; line-height: 1.3; letter-spacing: -0.01em; margin: 0 0 6px; }
.head h2 { margin: 0; }
h3 { font-size: 16px; line-height: 1.4; margin: 0; }
p { margin: 0 0 8px; }
/* The bar stays low: one line for each purpose, and one line for the links. */
.banner h2 { font-size: 16px; margin: 0 0 2px; }
.banner h3 { font-size: inherit; }
.banner p { margin: 0; }
.banner .scroll { padding: 14px 24px 10px; }
.banner .footer { padding: 10px 24px 14px; }
.banner .actions { gap: 8px; }
.purposes { margin: 6px 0; }
.purposes h3, .purposes p { display: inline; margin-inline-end: 5px; }
.purposes h3::after { content: ":"; }
.banner .more { display: flex; flex-wrap: wrap; gap: 0 12px; align-items: baseline; }
.banner .links { gap: 0 12px; }
.banner a { padding: 2px 0; }
.data { color: var(--quiet); }
.body .data { font-size: 14px; }
.rows { margin: 16px 0; border: 1px solid var(--line); border-radius: var(--dpdp-radius); }
.row { position: relative; }
.row + .row { border-top: 1px solid var(--line); }
summary {
  display: flex;
  gap: 12px;
  align-items: center;
  min-height: 56px;
  padding: 8px 16px;
  padding-inline-end: 80px;
  background: var(--soft);
  cursor: pointer;
  list-style: none;
}
summary::-webkit-details-marker { display: none; }
summary::before {
  content: "";
  flex-shrink: 0;
  width: 8px;
  height: 8px;
  margin-inline: 3px;
  border: solid;
  border-width: 0 2px 2px 0;
  transform: rotate(-45deg);
}
:host([dir="rtl"]) summary::before { transform: rotate(135deg); }
details[open] summary::before { transform: translateY(-3px) rotate(45deg) !important; }
.row:has(.badge) summary { padding-inline-end: 200px; }
.row > label, .row > .badge { position: absolute; inset-inline-end: 16px; }
.row > label { top: 6px; display: flex; align-items: center; min-height: 44px; cursor: pointer; }
.row > .badge { top: 28px; transform: translateY(-50%); }
.body { padding: 10px 16px 14px; padding-inline-start: 42px; }
.body p { margin: 0 0 4px; font-size: 15px; }
.badge { max-width: 176px; font-size: 14px; line-height: 1.3; font-weight: 600; text-align: end; color: var(--dpdp-accent); }
input[type="checkbox"] {
  appearance: none;
  position: relative;
  flex-shrink: 0;
  width: 46px;
  height: 26px;
  margin: 0;
  background: var(--dpdp-border);
  border-radius: 99px;
  cursor: pointer;
}
input[type="checkbox"]::before {
  content: "";
  position: absolute;
  top: 3px;
  inset-inline-start: 3px;
  width: 20px;
  height: 20px;
  background: var(--dpdp-background);
  border-radius: 50%;
}
input[type="checkbox"]:checked { background: var(--dpdp-accent); }
input[type="checkbox"]:checked::before { inset-inline-start: 23px; }
/* A tick, so that colour is not the only difference between on and off. */
input[type="checkbox"]:checked::after {
  content: "";
  position: absolute;
  top: 7px;
  inset-inline-start: 30px;
  width: 6px;
  height: 10px;
  border: solid var(--dpdp-accent);
  border-width: 0 2px 2px 0;
  transform: rotate(45deg);
}
.more { font-size: 14px; color: var(--quiet); }
.more p { margin: 0 0 4px; }
.links { display: flex; flex-wrap: wrap; gap: 0 20px; padding: 0; margin: 0; list-style: none; }
a { color: var(--dpdp-accent); display: inline-block; padding: 4px 0; text-underline-offset: 3px; }
a:hover { text-decoration-thickness: 2px; }
.actions { display: flex; flex-wrap: wrap; gap: 10px; }
button, select { font: inherit; min-height: 44px; border-radius: var(--dpdp-radius); cursor: pointer; }
select { color: inherit; background: var(--dpdp-background); border: 1px solid var(--dpdp-border); padding: 4px 8px; margin-inline-start: 8px; }
.actions button {
  flex: 1 1 130px;
  padding: 9px 16px;
  font-weight: 600;
  color: var(--dpdp-on-accent);
  background: var(--dpdp-accent);
  border: 2px solid var(--dpdp-accent);
}
.actions button.plain { color: var(--dpdp-accent); background: transparent; }
.actions button:hover { text-decoration: underline; text-underline-offset: 3px; }
button[aria-disabled="true"] { opacity: 0.6; cursor: progress; }
.launcher {
  position: fixed;
  z-index: var(--dpdp-z-index);
  bottom: 16px;
  inset-inline-start: 16px;
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 8px 16px 8px 12px;
  font-size: 15px;
  border-color: var(--dpdp-border);
  border-radius: calc(var(--dpdp-radius) * 3);
  box-shadow: 0 2px 10px rgb(0 0 0 / 0.16);
}
.launcher::before {
  content: "";
  width: 26px;
  height: 16px;
  background: radial-gradient(circle at 18px 50%, var(--dpdp-background) 5px, transparent 5.5px) var(--dpdp-accent);
  border-radius: 99px;
}
.close {
  position: relative;
  flex-shrink: 0;
  width: 44px;
  padding: 0;
  color: inherit;
  background: transparent;
  border: 0;
}
.close::before, .close::after {
  content: "";
  position: absolute;
  top: 21px;
  inset-inline-start: 13px;
  width: 18px;
  border-top: 2px solid;
  transform: rotate(45deg);
}
.close::after { transform: rotate(-45deg); }
.close:hover { background: var(--soft); }
:focus-visible { outline: 3px solid var(--dpdp-accent); outline-offset: 2px; }
.scroll:focus-visible { outline-offset: -3px; }
.error { color: var(--dpdp-error); font-weight: 600; }
.status:empty, .error:empty { display: none; }
@media (max-width: 480px) {
  .scroll { padding: 16px 16px 12px; }
  .banner .scroll { padding: 12px 16px 8px; }
  .banner .footer { padding: 8px 16px 12px; }
  .head { padding-block: 10px 0; padding-inline: 16px 8px; }
  .footer { padding: 12px 16px 14px; }
  .actions { gap: 8px; }
  .actions button { flex-basis: 100px; }
  dialog .actions button { flex-basis: 130px; }
  dialog .scroll { flex: 1; }
  dialog { width: 100vw; height: 100vh; height: 100dvh; max-height: none; border: 0; border-radius: 0; }
  .row:has(.badge) summary { padding-inline-end: 136px; }
  .badge { max-width: 112px; }
}
@media (min-width: 860px) {
  /* Text on the left, buttons on the right. */
  .banner { flex-direction: row; gap: 28px; align-items: center; padding-inline: max(20px, calc((100% - 1240px) / 2)); }
  .banner .scroll { flex: 1; max-height: 60vh; padding: 14px 4px; }
  .banner .footer { flex: 0 0 180px; padding: 14px 4px; border: 0; }
  .banner .actions { flex-direction: column; flex-wrap: nowrap; }
  .banner .actions button { flex: none; min-height: 40px; padding-block: 6px; }
}
@media (prefers-reduced-motion: no-preference) {
  .banner, dialog[open] { animation: rise 0.2s ease-out; }
  .banner[data-position="top"] { animation-name: drop; }
  input[type="checkbox"], input[type="checkbox"]::before { transition: background-color 0.15s, inset-inline-start 0.15s; }
  @keyframes rise { from { opacity: 0; transform: translateY(12px); } }
  @keyframes drop { from { opacity: 0; transform: translateY(-12px); } }
}
@media (forced-colors: active) {
  .actions button { border: 2px solid ButtonText; }
  input[type="checkbox"] { appearance: auto; width: 24px; height: 24px; }
  input[type="checkbox"]::before, input[type="checkbox"]::after, .launcher::before { display: none !important; }
}
`;
