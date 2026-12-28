(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.KaiwoEstimateDisplay = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const toComparisonSafeRow = (row, enabled, subtotalText) => {
    if (enabled) {
      return { ...row, qty: 1, unit: "式", unitPrice: subtotalText };
    }
    return toSelectedLengthUnit(row);
  };

  const roundMoneyPair = (range, factor = 1) => ({
    low: Math.round(range.low * factor), high: Math.round(range.high * factor)
  });

  const roundQuoteUnitPrice = value => Math.round(value / 10) * 10;

  const applyRoundedMarkup = (row, factor) => {
    const key = row.actualUnitPrice !== undefined ? "actualUnitPrice" : "price";
    const original = row[key];
    if (original === "" || original == null || !Number.isFinite(Number(original))) {
      return {...row, subtotal:roundMoneyPair(row.subtotal)};
    }
    const base = Number(original);
    const automatic = roundQuoteUnitPrice(Math.max(0, base * factor));
    const override = row.quotedUnitPrice;
    const hasOverride = override !== undefined && override !== null && override !== "" && Number.isFinite(Number(override)) && Number(override) >= 0;
    const rounded = hasOverride ? Number(override) : automatic;
    const quantity = Number(row.billableQuantity ?? row.qty ?? 0);
    const amount = row.enabled === false ? 0 : Math.max(0, quantity) * rounded;
    const subtotal = {low:amount, high:amount};
    const automaticSubtotal = (row.enabled === false ? 0 : Math.max(0, quantity)) * automatic;
    return {...row, ...(hasOverride ? {automaticSubtotal} : {}), [key === "price" ? "basePrice" : "baseActualUnitPrice"]:original,
      [key]:key === "price" ? rounded : String(rounded), subtotal};
  };

  const toSelectedLengthUnit = row => {
    if (row.outputLengthMode !== "cm") return {...row};
    const qty = Number((Number(row.qty || 0) * 30.3).toFixed(1));
    const price = Number(row.unitPriceValue);
    const amount = row.subtotal?.low ?? Number(row.qty || 0) * price;
    const unitPrice = row.unitPriceValue === "" || !Number.isFinite(price) ? row.unitPrice
      : `${Number((qty ? amount / qty : price / 30.3).toFixed(6))}元`;
    return {...row, qty, unit:"公分", unitPrice};
  };

  const isPricedItem = (quantity, price) => {
    if (price === "" || price === null || price === undefined) return false;
    const numericQuantity = Number(quantity);
    const numericPrice = Number(price);
    return Number.isFinite(numericQuantity) && numericQuantity > 0
      && Number.isFinite(numericPrice) && numericPrice > 0;
  };

  const formatCabinetQuantity = (widthFeet, count) =>
    (Number(widthFeet) * Number(count || 0)).toFixed(2);

  const isMetricLength = unit => unit === "公分" || unit === "公尺";
  const quarterFootQuantity = (value, mode) => {
    if (value === "") return "";
    const number = Math.max(0, Number(value) || 0);
    const quarters = (mode === "cm" ? number / 30.3 : number) * 4;
    return Math.max(0, Math.ceil(quarters - Number.EPSILON * Math.max(1, quarters) * 4) / 4);
  };
  const linkedPaintQuantity = (row, woodRows) => {
    const source = row.followWoodQuantity === true && woodRows.find(item => item.id === row.sourceWoodId);
    return source ? {...row, qty: source.qty, unit: source.unit, ...(source.lengthMode ? {lengthMode:source.lengthMode} : {})} : row;
  };
  const selectedLengthQuantity = (feet) => Math.max(0, Number(feet) || 0);
  const cabinetBillableQuantity = (row = {}) => {
    const count = Number(row.qty || 0);
    if (row.lengthMode === "cm" || row.lengthMode === "feet") return count;
    if (row.pricingMode === "direct") return count;
    const widthCm = Number(row.widthCm || 0);
    const divisor = row.unit === "公分" ? 1 : row.unit === "公尺" ? 100 : 30.3;
    return (widthCm / divisor) * count;
  };

  const formatCabinetRowQuantity = (row = {}) => row.pricingMode === "direct" || row.lengthMode === "cm" || row.lengthMode === "feet"
    ? String(Number(row.qty || 0))
    : isMetricLength(row.unit)
      ? String(Number(cabinetBillableQuantity(row).toFixed(8)))
      : cabinetBillableQuantity(row).toFixed(2);

  const estimateDetailHeaders = ["項目", "數量", "單位", "單價", "單項總價", "備註"];
  const estimateDetailColumnWidths = ["30%", "7%", "6%", "12%", "15%", "30%"];
  const estimateOdsColumnWidths = ["5.5cm", "1.3cm", "1.1cm", "2.2cm", "2.8cm", "5.5cm"];

  const buildEstimateTitles = (projectName, brandName) => {
    const name = String(projectName || "").trim();
    return {
      summaryTitle: name ? `${name}裝修預算初估表` : "裝修預算初估表",
      formalTitle: name ? `${brandName} ${name}案估價表` : `${brandName} 估價表`
    };
  };

  const buildEstimateFileName = (projectLocation, projectName, date = new Date(), extension = "json") => {
    const pad = (value) => String(value).padStart(2, "0");
    const timestamp = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}${pad(date.getHours())}${pad(date.getMinutes())}`;
    const cleanPart = (value) => String(value || "")
      .trim()
      .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-")
      .replace(/\s+/g, " ")
      .replace(/[. ]+$/g, "");
    const location = cleanPart(projectLocation);
    const rawProject = cleanPart(projectName);
    const project = rawProject ? (rawProject.endsWith("案") ? rawProject : `${rawProject}案`) : "";
    const label = [location, project].filter(Boolean).join(" ") || "估價草稿";
    const safeExtension = String(extension || "json").replace(/^\.+/, "").replace(/[^a-z0-9]/gi, "") || "json";
    return `${timestamp} ${label}.${safeExtension.toLowerCase()}`;
  };

  const formatProjectLocation = (projectLocation) =>
    String(projectLocation || "").trim() || "未填寫";

  const buildEstimateBasicInfo = ({projectName, projectLocation, customerName, customerPhone} = {}) => [
    ["案件名稱", projectName],
    ["工程地點", projectLocation],
    ["客戶姓名", customerName],
    ["客戶聯絡電話", customerPhone]
  ].map(([label, value]) => [label, String(value ?? "").trim()]).filter(([, value]) => value);

  const buildEstimateHeaderRows = (basicInfo, date) => {
    const fields = new Map(basicInfo);
    const field = label => fields.has(label) ? [label, fields.get(label)] : [];
    return [
      [...field("工程地點"), "日期", date],
      ["工程項目", "室內裝修工程", ...field("客戶姓名")],
      [...field("案件名稱"), ...field("客戶聯絡電話")]
    ].filter(row => row.length);
  };

  const sortEstimateRowsByArea = (rows, areaOrder = [], referenceRows = rows) => {
    const rank = new Map([...new Set(areaOrder)].map((area, index) => [area, index]));
    const areaSorted = rows
      .map((row, index) => ({ row, index }))
      .sort((left, right) => {
        const leftRank = rank.has(left.row.area) ? rank.get(left.row.area) : Number.MAX_SAFE_INTEGER;
        const rightRank = rank.has(right.row.area) ? rank.get(right.row.area) : Number.MAX_SAFE_INTEGER;
        if (leftRank !== rightRank) return leftRank - rightRank;
        if (leftRank === Number.MAX_SAFE_INTEGER) {
          const areaOrderResult = String(left.row.area || "").localeCompare(String(right.row.area || ""), "zh-Hant");
          if (areaOrderResult) return areaOrderResult;
        }
        return left.index - right.index;
      })
      .map(({ row }) => row);
    const itemRanks = new Map();
    const itemKey = row => String(row.name ?? row.customText ?? "").trim();
    const reference = referenceRows === rows ? areaSorted : sortEstimateRowsByArea(referenceRows, areaOrder);
    [...reference, ...areaSorted].forEach(row => {
      if (!itemRanks.has(itemKey(row))) itemRanks.set(itemKey(row), itemRanks.size);
    });
    const areaRanks = new Map([...new Set(areaSorted.map(row => row.area))].map((area, index) => [area, index]));
    return areaSorted.sort((a, b) => areaRanks.get(a.area) - areaRanks.get(b.area)
      || itemRanks.get(itemKey(a)) - itemRanks.get(itemKey(b)));
  };

  const groupEstimateRowsByArea = (rows, areaOrder = [], referenceRows = rows) => {
    const sortedRows = sortEstimateRowsByArea(rows, areaOrder, referenceRows);
    const groups = [];
    sortedRows.forEach((row) => {
      const area = String(row.area || "未填區域").trim() || "未填區域";
      let group = groups[groups.length - 1];
      if (!group || group.area !== area) {
        group = { area, rows: [], subtotal: { low: 0, high: 0 } };
        groups.push(group);
      }
      group.rows.push(row);
      group.subtotal.low += Number(row.subtotal?.low || 0);
      group.subtotal.high += Number(row.subtotal?.high || 0);
    });
    return groups;
  };

  const groupEstimateRowsByTradeAndArea = (rows, tradeOrder = [], areaOrder = [], referenceRows = rows) => {
    const tradeRank = new Map(tradeOrder.map((trade, index) => [trade, index]));
    const tradeGroups = [];
    const tradeMap = new Map();

    rows.forEach((row) => {
      const trade = String(row.trade || "未填工種").trim() || "未填工種";
      if (!tradeMap.has(trade)) {
        const group = { trade, rows: [], firstIndex: tradeGroups.length };
        tradeMap.set(trade, group);
        tradeGroups.push(group);
      }
      tradeMap.get(trade).rows.push(row);
    });

    return tradeGroups
      .sort((left, right) => {
        const leftRank = tradeRank.has(left.trade) ? tradeRank.get(left.trade) : Number.MAX_SAFE_INTEGER;
        const rightRank = tradeRank.has(right.trade) ? tradeRank.get(right.trade) : Number.MAX_SAFE_INTEGER;
        return leftRank - rightRank || left.firstIndex - right.firstIndex;
      })
      .map(({ trade, rows: tradeRows }) => {
        const areas = groupEstimateRowsByArea(tradeRows, areaOrder, referenceRows.filter(row => row.trade === trade));
        const subtotal = areas.reduce((sum, area) => ({
          low: sum.low + Number(area.subtotal.low || 0),
          high: sum.high + Number(area.subtotal.high || 0)
        }), { low: 0, high: 0 });
        return { trade, areas, subtotal };
      });
  };

  const groupEstimateRowsByEditorOrder = (rows, editorGroups) => {
    const remaining = new Map();
    rows.forEach(row => {
      const key = row.tradeKey || row.trade;
      if (!remaining.has(key)) remaining.set(key, []);
      remaining.get(key).push(row);
    });
    const groups = [];
    const appendGroup = (key, trade, ordered) => {
      if (!ordered.length) return;
      const areas = [];
      ordered.forEach(row => {
        const area = String(row.area || "未填區域").trim() || "未填區域";
        let group = areas[areas.length - 1];
        if (!group || group.area !== area) {
          group = {area, rows:[], subtotal:{low:0, high:0}};
          areas.push(group);
        }
        group.rows.push(row);
        group.subtotal.low += Number(row.subtotal?.low || 0);
        group.subtotal.high += Number(row.subtotal?.high || 0);
      });
      const subtotal = areas.reduce((sum, area) => ({low:sum.low + area.subtotal.low, high:sum.high + area.subtotal.high}), {low:0, high:0});
      groups.push({key, trade, areas, subtotal});
    };
    editorGroups.forEach(({key, trade, rows: editorRows}) => {
      const pending = remaining.get(key) || [];
      const byId = new Map(pending.map(row => [row.id, row]));
      const ordered = [];
      editorRows.forEach(row => {
        if (byId.has(row.id)) {
          ordered.push(byId.get(row.id));
          byId.delete(row.id);
        }
      });
      ordered.push(...byId.values());
      appendGroup(key, trade, ordered);
      remaining.delete(key);
    });
    remaining.forEach((pending, key) => appendGroup(key, pending[0].trade, pending));
    return groups;
  };

  const numberEstimateAreas = (groups, orders = {}) => {
    return groups.map(group => {
      const grouped = new Map();
      group.areas.forEach(area => {
        if (!grouped.has(area.area)) grouped.set(area.area, {...area, rows:[], subtotal:{low:0, high:0}});
        const target = grouped.get(area.area);
        target.rows.push(...area.rows);
        target.subtotal.low += Number(area.subtotal?.low || 0);
        target.subtotal.high += Number(area.subtotal?.high || 0);
      });
      const used = [...grouped.keys()];
      const preferred = Array.isArray(orders[group.key]) ? orders[group.key] : [];
      const areas = [...new Set([...preferred, ...used])].filter(area => used.includes(area))
        .map((area, index) => ({area, number:index + 1}));
      const byArea = new Map(areas.map(area => [area.area, {...area, count:0}]));
      const orderedAreas = areas.map(({area}) => grouped.get(area));
      return {...group, spaceAreas:areas, areas:orderedAreas.map(area => {
        const state = byArea.get(area.area);
        return {...area, number:state.number, rows:area.rows.map(row => ({...row, number:`${state.number}-${++state.count}`}))};
      })};
    });
  };

  const formatNumberedEstimateItem = (area, row) => `${row.number}｜${area.area}｜${row.name}`;

  const moveSpaceNumber = (areas, index, direction) => {
    const target = index + direction;
    if (index < 0 || index >= areas.length || target < 0 || target >= areas.length) return areas;
    const next = [...areas];
    [next[index], next[target]] = [next[target], next[index]];
    return next;
  };

  const formatEstimateItemName = (area, name) => `${area}｜${name}`;

  const toEstimateDetailCells = (row, subtotalText) => {
    return [row.name, row.qty, row.unit, row.unitPrice, subtotalText, String(row.note || "").trim()];
  };

  return {
    selectedLengthQuantity,
    roundMoneyPair,
    roundQuoteUnitPrice,
    applyRoundedMarkup,
    toSelectedLengthUnit,
    quarterFootQuantity,
    linkedPaintQuantity,
    cabinetBillableQuantity,
    buildEstimateFileName,
    buildPaymentLines: (stages) => stages.filter((stage) => stage.name.trim()).map((stage, index) => {
      const number = index + 1;
      const digits = "零一二三四五六七八九";
      const ordinal = number < 10 ? digits[number] : number < 100
        ? `${number < 20 ? "" : digits[Math.floor(number / 10)]}十${number % 10 ? digits[number % 10] : ""}`
        : String(number);
      const percent = Number(stage.percent);
      return `第${ordinal}期款項：${stage.name.trim()}${stage.percent !== "" && Number.isInteger(percent) ? `，收取總金額的 ${percent}%` : ""}。`;
    }),
    buildEstimateTitles,
    buildEstimateBasicInfo,
    buildEstimateHeaderRows,
    estimateDetailColumnWidths,
    estimateDetailHeaders,
    estimateOdsColumnWidths,
    formatCabinetQuantity,
    formatCabinetRowQuantity,
    formatEstimateItemName,
    formatProjectLocation,
    groupEstimateRowsByTradeAndArea,
    groupEstimateRowsByEditorOrder,
    numberEstimateAreas,
    formatNumberedEstimateItem,
    moveSpaceNumber,
    groupEstimateRowsByArea,
    isPricedItem,
    sortEstimateRowsByArea,
    toEstimateDetailCells,
    toComparisonSafeRow
  };
});
