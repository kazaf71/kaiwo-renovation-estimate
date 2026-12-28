(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.KaiwoProfit = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  function calculateInternalProfit(trades, managementTotal, vendorQuotes = {}) {
    const rows = trades.map(({key, name, subtotal, markedSubtotal, markupAdjustment, percent}) => {
      const cost = Math.max(0, Number(subtotal?.high) || 0);
      const rate = Math.max(0, Number(percent) || 0);
      const markup = Math.round(cost * rate / 100) + (Number(markupAdjustment) || 0);
      const input = vendorQuotes?.[key];
      const hasVendorQuote = input !== undefined && input !== null && String(input).trim() !== "" && Number.isFinite(Number(input)) && Number(input) >= 0;
      const vendorQuote = hasVendorQuote ? Number(input) : null;
      const sale = Number(markedSubtotal?.high ?? (cost + markup)) || 0;
      return {key, name, cost, percent:rate, markup, sale, vendorQuote, hasVendorQuote, profit:hasVendorQuote ? Math.round(sale - vendorQuote) : markup};
    }).filter(row => row.cost > 0 || row.hasVendorQuote);
    const markup = rows.reduce((sum, row) => sum + row.markup, 0);
    const tradeProfit = rows.reduce((sum, row) => sum + row.profit, 0);
    const management = Math.max(0, Number(managementTotal?.high) || 0);
    return {rows, markup, tradeProfit, management, total:tradeProfit + management};
  }
  return {calculateInternalProfit};
});
