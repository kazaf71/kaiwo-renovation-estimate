(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.KaiwoProfit = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  function calculateInternalProfit(trades, managementTotal) {
    const rows = trades.map(({key, name, subtotal, percent}) => {
      const cost = Math.max(0, Number(subtotal?.high) || 0);
      const rate = Math.max(0, Number(percent) || 0);
      return {key, name, cost, percent:rate, markup:Math.round(cost * rate / 100)};
    }).filter(row => row.cost > 0);
    const markup = rows.reduce((sum, row) => sum + row.markup, 0);
    const management = Math.max(0, Number(managementTotal?.high) || 0);
    return {rows, markup, management, total:markup + management};
  }
  return {calculateInternalProfit};
});
