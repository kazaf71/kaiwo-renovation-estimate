(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.KaiwoItemEnabled = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const isItemEnabled = (row) => row?.enabled !== false;
  const enabledRows = (rows) => rows.filter(isItemEnabled);
  const enabledSubtotal = (row, subtotal, emptySubtotal) => isItemEnabled(row) ? subtotal : emptySubtotal;
  const updateStoredTradeRows = (trades, id, update) => trades.map(trade =>
    trade.id === id ? {...trade, rows:update(trade.rows)} : trade);
  const mergeImportedDraft = (currentDraft, importedDraft) => {
    const merged = { ...currentDraft, ...importedDraft };
    const perEstimate = {customerName:"", customerPhone:"", contractTotalOverride:"", contractOverrides:{},
      includeSigning:false, includeRepresentative:false};
    for (const [key, fallback] of Object.entries(perEstimate)) {
      if (Object.hasOwn(currentDraft, key) && !Object.hasOwn(importedDraft, key)) merged[key] = fallback;
    }
    if (!Object.hasOwn(importedDraft, "cleanupEnabled")) merged.cleanupEnabled = true;
    return merged;
  };
  return { isItemEnabled, enabledRows, enabledSubtotal, mergeImportedDraft, updateStoredTradeRows };
});
