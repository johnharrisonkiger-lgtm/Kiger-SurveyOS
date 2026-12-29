(function () {
  if (window.__KIGER_AUTH_GUARD_V7__) return;
  window.__KIGER_AUTH_GUARD_V7__ = true;

  const origRenderSession = window.renderSession;
  if (typeof origRenderSession === "function") {
    window.renderSession = function (...args) {
      try {
        return origRenderSession.apply(this, args);
      } catch (err) {
        if (err && /classList/i.test(err.message || "")) {
          console.warn("renderSession guarded against missing auth DOM element:", err.message);
          return;
        }
        throw err;
      }
    };
  }
})();
