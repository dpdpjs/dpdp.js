/**
 * Runs scripts the page author held back with
 * `<script type="text/plain" data-dpdp-purpose="analytics">`. Other scripts are never touched.
 */
export function activateScripts(isGranted: (purposeId: string) => boolean): void {
  const held = document.querySelectorAll<HTMLScriptElement>(
    'script[type="text/plain"][data-dpdp-purpose]',
  );
  for (const placeholder of held) {
    if (!isGranted(placeholder.dataset.dpdpPurpose ?? "")) continue;
    const script = document.createElement("script");
    for (const { name, value } of placeholder.attributes) {
      if (!["type", "data-dpdp-purpose", "data-dpdp-type", "nonce"].includes(name)) {
        script.setAttribute(name, value);
      }
    }
    if (placeholder.dataset.dpdpType) script.type = placeholder.dataset.dpdpType;
    // Browsers hide the nonce attribute but keep the property.
    if (placeholder.nonce) script.nonce = placeholder.nonce;
    // Inserted scripts are async by default, which would change the author's order.
    script.async = placeholder.hasAttribute("async");
    script.text = placeholder.text;
    placeholder.replaceWith(script);
  }
}
