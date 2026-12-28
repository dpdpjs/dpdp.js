// Demo only: answers the requests that would go to your own server.
window.demoServer = (() => {
  const KEY = `dpdp-demo:${location.pathname}`;
  let config;
  let events = [];
  try {
    events = JSON.parse(sessionStorage.getItem(KEY)) ?? [];
  } catch {
    // Storage is blocked. Choices then last until the next page load.
  }

  function state() {
    const result = { purposes: {}, needsDecision: [] };
    for (const { id } of config.purposes) {
      const last = events.findLast((event) => event.purpose === id);
      result.purposes[id] = {
        status: last?.type ?? "not_asked",
        notice: last?.notice ?? null,
        updatedAt: last?.at ?? null,
      };
      if (!last) result.needsDecision.push(id);
    }
    return result;
  }

  function save(choices, notice) {
    const before = state().purposes;
    for (const [purpose, yes] of Object.entries(choices)) {
      const old = before[purpose].status;
      const type = yes ? "granted" : old === "granted" ? "withdrawn" : "refused";
      if (type === old || (type === "refused" && old === "withdrawn")) continue;
      events.push({
        type,
        purpose,
        notice: type === "withdrawn" ? null : notice,
        at: new Date().toISOString(),
        source: "web",
      });
    }
    try {
      sessionStorage.setItem(KEY, JSON.stringify(events));
    } catch {
      // See above.
    }
    return state();
  }

  const realFetch = window.fetch.bind(window);
  window.fetch = async (url, options) => {
    const path = String(url).split("/demo-api")[1];
    if (path === undefined) return realFetch(url, options);
    const body = options?.body ? JSON.parse(options.body) : undefined;
    if (path === "/config") return Response.json(config);
    if (path === "/consent/history") return Response.json(events);
    if (path === "/consent/withdraw") {
      const granted = body.purposes.filter((id) => state().purposes[id].status === "granted");
      return Response.json(save(Object.fromEntries(granted.map((id) => [id, false]))));
    }
    return Response.json(body ? save(body.choices, body.notice) : state());
  };

  return {
    /** Sets the purposes and the notice that the "server" sends. */
    use(next) {
      config = next;
    },
    /** Forgets every choice and loads the page again. */
    restart() {
      try {
        sessionStorage.removeItem(KEY);
      } catch {
        // See above.
      }
      location.reload();
    },
  };
})();

document.addEventListener("click", (event) => {
  if (event.target.closest("[data-restart]")) window.demoServer.restart();
});
