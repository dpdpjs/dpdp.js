export const styles = `
:host {
  all: initial;
  --dpdp-accent: #1d4ed8;
  --dpdp-on-accent: #ffffff;
  --dpdp-background: #ffffff;
  --dpdp-text: #1f2937;
  --dpdp-border: #6b7280;
  --dpdp-error: #b91c1c;
  --dpdp-radius: 8px;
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
  font: 16px/1.5 var(--dpdp-font);
  color: var(--dpdp-text);
  background: var(--dpdp-background);
  border: 1px solid var(--dpdp-border);
  border-radius: var(--dpdp-radius);
}
.banner {
  position: fixed;
  z-index: var(--dpdp-z-index);
  inset-inline: 16px;
  bottom: 16px;
  max-width: 720px;
  max-height: min(70vh, 560px);
  margin-inline: auto;
  display: flex;
  flex-direction: column;
  box-shadow: 0 4px 24px rgb(0 0 0 / 0.25);
}
.banner[data-position="top"] { bottom: auto; top: 16px; }
.scroll { overflow-y: auto; padding: 16px 16px 0; }
.footer { padding: 12px 16px 16px; }
dialog {
  width: min(640px, calc(100vw - 24px));
  max-width: none;
  max-height: calc(100vh - 24px);
  padding: 0;
  margin: auto;
}
dialog[open] { display: flex; flex-direction: column; }
dialog::backdrop { background: rgb(0 0 0 / 0.5); }
h2 { font-size: 20px; line-height: 1.3; margin: 0 0 8px; }
h3 { font-size: 16px; margin: 0; }
p { margin: 0 0 8px; }
.purpose { border-top: 1px solid var(--dpdp-border); padding: 12px 0; }
.purpose-head { display: flex; gap: 12px; align-items: center; justify-content: space-between; }
.purpose-head label { display: flex; align-items: center; min-width: 44px; min-height: 32px; justify-content: flex-end; cursor: pointer; }
input[type="checkbox"] { width: 24px; height: 24px; margin: 0; accent-color: var(--dpdp-accent); cursor: pointer; }
.links { display: flex; flex-wrap: wrap; gap: 4px 16px; padding: 0; margin: 0 0 8px; list-style: none; }
a { color: var(--dpdp-accent); display: inline-block; padding: 4px 0; }
.actions { display: flex; flex-wrap: wrap; gap: 8px; }
button, select { font: inherit; min-height: 44px; border-radius: var(--dpdp-radius); cursor: pointer; }
select { color: inherit; background: inherit; border: 1px solid var(--dpdp-border); padding: 4px 8px; margin-inline-start: 8px; }
.actions button {
  flex: 1 1 140px;
  padding: 8px 16px;
  color: var(--dpdp-on-accent);
  background: var(--dpdp-accent);
  border: 2px solid var(--dpdp-accent);
}
.actions button.plain { color: var(--dpdp-accent); background: transparent; }
button[aria-disabled="true"] { opacity: 0.6; cursor: progress; }
.launcher {
  position: fixed;
  z-index: var(--dpdp-z-index);
  bottom: 12px;
  inset-inline-start: 12px;
  padding: 8px 14px;
}
.close { align-self: flex-end; margin: 8px 8px 0; padding: 4px 12px; color: inherit; background: transparent; border: 1px solid var(--dpdp-border); }
dialog .scroll { padding-top: 4px; }
:focus-visible { outline: 3px solid var(--dpdp-accent); outline-offset: 2px; }
.error { color: var(--dpdp-error); font-weight: 600; }
.status:empty, .error:empty { display: none; }
@media (max-width: 480px) {
  .banner { inset-inline: 8px; bottom: 8px; }
  .banner[data-position="top"] { top: 8px; }
}
@media (forced-colors: active) {
  .actions button { border: 2px solid ButtonText; }
}
`;
