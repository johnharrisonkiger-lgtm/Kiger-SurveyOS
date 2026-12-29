(function () {
  if (window.__KIGER_STORE_V7__) return;
  window.__KIGER_STORE_V7__ = true;

  const KEY = "kiger_deals_v7";
  const SYNC_QUEUE_KEY = "kiger_supabase_sync_queue_v7";
  const listeners = new Set();

  function readAll() {
    try { return JSON.parse(localStorage.getItem(KEY) || "{}"); }
    catch (_) { return {}; }
  }

  function writeAll(v) {
    try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (_) {}
  }

  function readQueue() {
    try { return JSON.parse(localStorage.getItem(SYNC_QUEUE_KEY) || "[]"); }
    catch (_) { return []; }
  }

  function writeQueue(q) {
    try { localStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(q.slice(-100))); } catch (_) {}
  }

  function emit(eventName, payload) {
    listeners.forEach((fn) => {
      try { fn(eventName, payload); } catch (_) {}
    });
    window.dispatchEvent(new CustomEvent("kiger:store-v7", { detail: { eventName, payload } }));
  }

  function enqueueSupabaseSync(op, deal) {
    const q = readQueue();
    q.push({ op, id: deal.id, name: deal.name, at: new Date().toISOString(), status: "pending" });
    writeQueue(q);
  }

  window.KigerStoreV7 = {
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    list() { return Object.values(readAll()); },
    get(id) { return readAll()[id] || null; },
    upsert(deal) {
      const all = readAll();
      const id = deal.id || ("deal_" + String(deal.name || "untitled").toLowerCase().replace(/[^a-z0-9]+/g, "_"));
      const existing = all[id] || {};
      const next = Object.assign(
        { id, stage: "scout", status: "active", updatedAt: new Date().toISOString() },
        existing,
        deal,
        {
          scout: Object.assign({}, existing.scout || {}, deal.scout || {}),
          geometry: Object.assign({}, existing.geometry || {}, deal.geometry || {}),
          bids: Object.assign({}, existing.bids || {}, deal.bids || {}),
          capital: Object.assign({}, existing.capital || {}, deal.capital || {})
        }
      );
      all[id] = next;
      writeAll(all);
      enqueueSupabaseSync("upsert", next);
      emit("upsert", next);
      return next;
    },
    archive(id, reason) {
      const all = readAll();
      if (!all[id]) return null;
      all[id].status = "archived";
      all[id].archiveReason = reason || "Archived";
      all[id].archivedAt = new Date().toISOString();
      writeAll(all);
      enqueueSupabaseSync("archive", all[id]);
      emit("archive", all[id]);
      return all[id];
    },
    restore(id) {
      const all = readAll();
      if (!all[id]) return null;
      all[id].status = "active";
      delete all[id].archiveReason;
      all[id].restoredAt = new Date().toISOString();
      writeAll(all);
      enqueueSupabaseSync("restore", all[id]);
      emit("restore", all[id]);
      return all[id];
    },
    snapshot(id, label) {
      const all = readAll();
      if (!all[id]) return null;
      all[id].snapshots = all[id].snapshots || [];
      all[id].snapshots.unshift({ label: label || "snap", at: new Date().toISOString(), data: JSON.parse(JSON.stringify(all[id])) });
      all[id].snapshots = all[id].snapshots.slice(0, 15);
      writeAll(all);
      emit("snapshot", all[id]);
      return all[id].snapshots[0];
    },
    pendingSyncQueue() { return readQueue(); },
    async flushSupabase(sbClient, tableName) {
      const table = tableName || "projects";
      if (!sbClient || typeof sbClient.from !== "function") return { ok: false, reason: "no_client" };
      const deals = Object.values(readAll());
      for (const d of deals) {
        try {
          await sbClient.from(table).upsert({
            project_id: d.id,
            name: d.name,
            county: d.county || "Forsyth",
            status: d.status || "active",
            updated_at: d.updatedAt || new Date().toISOString()
          }, { onConflict: "project_id" });
        } catch (err) {
          return { ok: false, reason: err && err.message ? err.message : "upsert_failed" };
        }
      }
      writeQueue([]);
      return { ok: true, count: deals.length };
    }
  };
})();
