const byId = (id) => document.getElementById(id);
const checked = (name) =>
  Array.from(document.querySelectorAll(`input[name="${name}"]:checked`), (input) => input.value);
let tab = "page";
let run = 0;

function element(tag, className, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}

function colours(node, name) {
  const dark = matchMedia("(prefers-color-scheme: dark)").matches;
  const mode = byId("mode").value;
  const palette =
    DPDP.themes[name][mode === "dark" || (mode === "auto" && dark) ? "dark" : "light"];
  node.style.setProperty("--a", palette.accent);
  node.style.setProperty("--b", palette.background);
  node.style.setProperty("--t", palette.text);
}

function drawThemes() {
  for (const name of Object.keys(DPDP.themes)) {
    const input = element("input");
    Object.assign(input, { type: "radio", name: "theme", value: name, checked: name === "slate" });
    const pair = element("span", "pair", element("span"), element("span"));
    const swatch = element(
      "span",
      "swatch",
      element("span", "line"),
      element("span", "line short"),
    );
    swatch.append(pair);
    const title = element("strong", "", name[0].toUpperCase() + name.slice(1));
    byId("themes").append(element("label", "card", input, title, swatch));
  }
}

function paintThemes() {
  for (const input of document.querySelectorAll('input[name="theme"]')) {
    colours(input.parentElement.querySelector(".swatch"), input.value);
  }
}

/** The `ui` option, with only the values that differ from the defaults. */
function uiOptions() {
  const layout = byId("layout").value;
  const position = byId("position").value;
  const theme = {};
  const [name] = checked("theme");
  if (name !== "slate") theme.name = name;
  if (byId("mode").value !== "auto") theme.mode = byId("mode").value;
  if (byId("corners").value) theme.radius = byId("corners").value;
  const ui = {};
  if (layout !== "box") ui.layout = layout;
  if (position !== "bottom") ui.position = position;
  if (byId("preferences").value !== "center") ui.preferences = byId("preferences").value;
  if (Object.keys(theme).length > 0) ui.theme = theme;
  if (!byId("launcher").checked) ui.launcher = false;
  return ui;
}

/** Offers only the positions that the layout supports. */
function updatePositions() {
  const bar = byId("layout").value === "bar";
  const select = byId("position");
  for (const option of select.options) {
    option.disabled = option.hidden = bar && !["bottom", "top"].includes(option.value);
  }
  if (select.selectedOptions[0].disabled) select.value = select.value.split(" ")[0];
  if (select.selectedIndex < 0 || select.selectedOptions[0].disabled) select.value = "bottom";
}

/** Writes a value as JavaScript source. */
function source(value, indent = "") {
  if (typeof value !== "object") return JSON.stringify(value);
  const next = `${indent}  `;
  if (Array.isArray(value)) {
    if (value.every((item) => typeof item === "string")) {
      return `[${value.map((item) => JSON.stringify(item)).join(", ")}]`;
    }
    return `[\n${value.map((item) => `${next}${source(item, next)},\n`).join("")}${indent}]`;
  }
  const lines = Object.entries(value).map(
    ([key, item]) => `${next}${key}: ${source(item, next)},\n`,
  );
  return `{\n${lines.join("")}${indent}}`;
}

function pageCode(ui) {
  const tag = '<script src="/api/privacy/dpdp.js"';
  if (Object.keys(ui).length === 0) return `${tag} data-dpdp></script>`;
  return `${tag}></script>
<script>
  DPDP.init({
    apiUrl: "/api/privacy",
    ui: ${source(ui, "    ")},
  });
</script>`;
}

function serverCode(config) {
  return `import { createDpdp } from "dpdp.js";
import { sqlite } from "dpdp.js/sqlite";

export const dpdp = createDpdp({
  store: sqlite("consent.db"),
  secret: process.env.DPDP_SECRET,
  purposes: ${source(config.purposes, "  ")},
  notice: ${source(config.notice, "  ")},
});`;
}

/** Colours the strings. Text nodes only, so nothing is parsed as HTML. */
function showCode(text) {
  const parts = text
    .split(/("(?:[^"\\]|\\.)*")/)
    .map((part, index) => (index % 2 ? element("span", "string", part) : part));
  byId("code").replaceChildren(...parts);
}

async function showRecord() {
  const events = await DPDP.getHistory();
  const rows = events.toReversed().map((event) => {
    const time = new Date(event.at).toLocaleTimeString();
    const cells = [time, event.purpose, event.type, event.notice?.language ?? "none"];
    return element("tr", "", ...cells.map((text) => element("td", "", text)));
  });
  byId("history").replaceChildren(...rows);
  byId("empty").hidden = rows.length > 0;
}

async function update(show = "banner") {
  const current = ++run;
  updatePositions();
  paintThemes();
  const ui = uiOptions();
  const config = window.demoConfig(checked("purpose"), checked("language"));
  const asks = config.purposes.some((purpose) => !purpose.withoutConsent);
  byId("nothing").hidden = asks;
  showCode(tab === "page" ? pageCode(ui) : serverCode(config));
  for (const button of document.querySelectorAll("[data-tab]")) {
    button.setAttribute("aria-pressed", String(button.dataset.tab === tab));
  }
  if (show === "nothing") return;

  DPDP.destroy();
  if (!asks) return;
  window.demoServer.use(config);
  DPDP.on("change", () => void showRecord());
  await DPDP.init({ apiUrl: "/demo-api", ui });
  if (current !== run) return;
  if (show === "preferences") DPDP.showPreferences();
  else if (show === "banner") DPDP.showBanner();
  await showRecord();
}

drawThemes();
document.querySelectorAll(".mini").forEach((node) => {
  const { light, dark } = DPDP.themes[node.dataset.theme];
  const palette = node.dataset.mode === "dark" ? dark : light;
  node.style.setProperty("--a", palette.accent);
  node.style.setProperty("--b", palette.background);
  node.style.setProperty("--t", palette.text);
});

byId("options").addEventListener("change", (event) => {
  void update(event.target.id === "preferences" ? "preferences" : "banner");
});
for (const button of document.querySelectorAll("[data-tab]")) {
  button.addEventListener("click", () => {
    tab = button.dataset.tab;
    void update("nothing");
  });
}
byId("copy").addEventListener("click", async () => {
  let done = true;
  try {
    await navigator.clipboard.writeText(byId("code").textContent);
  } catch {
    done = false;
  }
  byId("copied").textContent = done ? "Copied" : "Copying is blocked. Select the text instead.";
  setTimeout(() => (byId("copied").textContent = ""), 3000);
});
byId("withdraw").addEventListener("click", () => void DPDP.withdrawConsent());
byId("reset").addEventListener("click", () => {
  byId("options").reset();
  void update();
});
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", paintThemes);
// Shows the banner only if a choice is missing, as a real website does.
void update("first");
