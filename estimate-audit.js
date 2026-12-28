(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.KaiwoEstimateAudit = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const text = value => String(value ?? "").normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
  const numeric = value => value === "" || value == null || !Number.isFinite(Number(value)) ? null : Number(value);
  const auditEstimate = rows => {
    const issues = [];
    const names = new Map();
    rows.filter(row => row.enabled !== false).forEach(row => {
      const name = text(row.name);
      const qty = numeric(row.qty);
      const price = numeric(row.price);
      if (!name || qty === null || qty <= 0 || price === null || price <= 0) {
        issues.push({kind:"missing", rows:[row]});
        return;
      }
      if (!names.has(name)) names.set(name, []);
      names.get(name).push({...row, qty, price});
      const expected = qty * price;
      if (row.subtotal && ([row.subtotal.low, row.subtotal.high].some(value =>
        !Number.isFinite(Number(value)) || Math.abs(Number(value) - expected) > 0.51))) {
        issues.push({kind:"amount", rows:[row]});
      }
    });
    names.forEach(matches => {
      const exact = new Map();
      matches.forEach(row => {
        const key = JSON.stringify([row.tradeKey, text(row.area), text(row.unit), row.qty, row.price]);
        if (!exact.has(key)) exact.set(key, []);
        exact.get(key).push(row);
      });
      exact.forEach(group => { if (group.length > 1) issues.push({kind:"duplicate", rows:group}); });
      if (exact.size > 1) issues.push({kind:"similar", rows:matches});
    });
    return issues;
  };
  const auditNumberOrder = groups => {
    const issues = [];
    groups.forEach(group => {
      const seen = new Set();
      let last = null;
      group.areas.forEach(area => {
        if (seen.has(area.area) && last !== area.area) issues.push({kind:"number", trade:group.trade, area:area.area, rows:[]});
        seen.add(area.area);
        last = area.area;
      });
    });
    return issues;
  };
  return {auditEstimate, auditNumberOrder};
});
