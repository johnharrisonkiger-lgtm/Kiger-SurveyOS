(function () {
  if (window.__KIGER_GIS_GUARD_V10__) return;
  window.__KIGER_GIS_GUARD_V10__ = true;

  const origFetch = window.fetch;
  if (typeof origFetch === "function") {
    window.fetch = function (input, init) {
      const url = typeof input === "string" ? input : (input && input.url) || "";
      if (/services\.nconemap\.gov/i.test(url) && /type=tile|f=geojson/i.test(url)) {
        return Promise.resolve(new Response(JSON.stringify({ type: "FeatureCollection", features: [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" }
        }));
      }
      return origFetch.apply(this, arguments);
    };
  }

  function patchLeafletTiles() {
    if (!window.L || !L.GridLayer || L.GridLayer.prototype.__kigerPatched) return;
    L.GridLayer.prototype.__kigerPatched = true;
    const origCreateTile = L.GridLayer.prototype.createTile;
    L.GridLayer.prototype.createTile = function (coords, done) {
      const url = typeof this.getTileUrl === "function" ? this.getTileUrl(coords) : "";
      if (/services\.nconemap\.gov\/secure\/rest\/services\/NC1Map_Parcels\/MapServer\/tile\//i.test(url)) {
        const canvas = document.createElement("canvas");
        canvas.width = 256;
        canvas.height = 256;
        if (typeof done === "function") setTimeout(() => done(null, canvas), 0);
        return canvas;
      }
      return origCreateTile ? origCreateTile.call(this, coords, done) : document.createElement("canvas");
    };
  }

  document.addEventListener("DOMContentLoaded", patchLeafletTiles);
  setTimeout(patchLeafletTiles, 300);
})();
