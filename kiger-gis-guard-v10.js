(function () {
  if (window.__KIGER_GIS_GUARD_V10__) return;
  window.__KIGER_GIS_GUARD_V10__ = true;

  const origFetch = window.fetch;
  if (typeof origFetch === "function") {
    window.fetch = function (input, init) {
      const url = typeof input === "string" ? input : (input && input.url) || "";
      if (/services\.nconemap\.gov/i.test(url) && /type=tile/i.test(url) && /f=geojson/i.test(url)) {
        return Promise.resolve(new Response(JSON.stringify({ type: "FeatureCollection", features: [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" }
        }));
      }
      return origFetch.apply(this, arguments);
    };
  }
})();
