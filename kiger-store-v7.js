(function () {
  if (window.__KIGER_STORE_V7__) return;
  window.__KIGER_STORE_V7__ = true;
  const KEY = "kiger_deals_v7";
  const readAll = () => { try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (_) { return {}; } };
  const writeAll = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (_) {} };
  window.KigerStoreV7 = {
    list() { return Object.values(readAll()); },
    get(id) { return readAll()[id] || null; },
    upsert(deal) {
      const all = readAll();
      const id = deal.id || ("deal_" + String(deal.name || "untitled").toLowerCase().replace(/[^a-z0-9]+/g, "_"));
      all[id] = Object.assign({ id, stage: "scout", status: "active", updatedAt: new Date().toISOString() }, all[id], deal);
      writeAll(all);
      return all[id];
    },
    archive(id, reason) {
      const all = readAll();
      if (!all[id]) return;
      all[id].status = "archived";
      all[id].archiveReason = reason || "Archived";
      all[id].archivedAt = new Date().toISOString();
      writeAll(all);
    },
    restore(id) {
      const all = readAll();
      if (!all[id]) return;
      all[id].status = "active";
      delete all[id].archiveReason;
      writeAll(all);
    },
    snapshot(id, label) {
      const all = readAll();
      if (!all[id]) return;
      all[id].snapshots = all[id].snapshots || [];
      all[id].snapshots.unshift({ label: label || "snap", at: new Date().toISOString(), data: JSON.parse(JSON.stringify(all[id])) });
      all[id].snapshots = all[id].snapshots.slice(0, 10);
      writeAll(all);
    }
  };
})();
