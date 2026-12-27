export const styles = `
:host {
  all: initial;
  --dpdp-accent: #1d4ed8;
  --dpdp-on-accent: #ffffff;
  --dpdp-background: #ffffff;
  --dpdp-text: #1f2937;
  --dpdp-border: #6b7280;
  --dpdp-error: #b91c1c;
  --dpdp-radius: 10px;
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
.banner, dialog {
  flex-direction: column;
  overflow: hidden;
  border-radius: var(--card);
  box-shadow: 0 2px 6px rgb(0 0 0 / 0.08), 0 16px 48px rgb(0 0 0 / 0.24);
}
.banner {
  position: fixed;
  z-index: var(--dpdp-z-index);
  inset-inline: 16px;
  bottom: 16px;
  max-width: 760px;
  max-height: min(76vh, 600px);
  margin-inline: auto;
  display: flex;
}
.banner[data-position="top"] { bottom: auto; top: 16px; }
dialog {
  width: min(600px, calc(100vw - 32px));
  max-width: none;
  max-height: calc(100vh - 32px);
  padding: 0;
  margin: auto;
}
dialog[open] { display: flex; }
dialog::backdrop { background: rgb(0 0 0 / 0.55); }
.scroll { overflow-y: auto; padding: 20px 24px 16px; }
.head { display: flex; gap: 12px; align-items: center; justify-content: space-between; padding: 16px 16px 0 24px; }
dialog .scroll { padding-top: 4px; }
.footer { padding: 16px 24px 20px; border-top: 1px solid var(--line); }
h2 { font-size: 21px; line-height: 1.3; letter-spacing: -0.01em; margin: 0 0 6px; }
.head h2 { margin: 0; }
h3 { font-size: 16px; line-height: 1.4; margin: 0; }
p { margin: 0 0 8px; }
.purposes { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(260px, 100%), 1fr)); gap: 12px; margin: 16px 0; }
dialog .purposes { grid-template-columns: 1fr; }
.purpose { padding: 14px 16px; background: var(--soft); border: 1px solid var(--line); border-radius: var(--dpdp-radius); }
.purpose p { margin: 4px 0 0; font-size: 15px; }
.purpose .data { margin-top: 8px; font-size: 14px; color: var(--quiet); }
.purpose-head { display: flex; gap: 12px; align-items: center; justify-content: space-between; }
.purpose-head label { display: flex; align-items: center; justify-content: flex-end; min-width: 52px; min-height: 44px; margin-block: -8px; cursor: pointer; }
.badge { flex-shrink: 0; max-width: 50%; padding: 2px 10px; font-size: 13px; color: var(--quiet); border: 1px solid var(--line); border-radius: 99px; }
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
  .banner { inset-inline: 8px; bottom: 8px; }
  .banner[data-position="top"] { top: 8px; }
  .scroll { padding: 16px 16px 12px; }
  .head { padding: 10px 8px 0 16px; }
  .footer { padding: 12px 16px 14px; }
  .actions { gap: 8px; }
  .actions button { flex-basis: 110px; }
  dialog { width: calc(100vw - 16px); max-height: calc(100vh - 16px); margin-bottom: 8px; }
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
