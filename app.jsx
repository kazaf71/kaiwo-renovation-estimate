const pricing = JSON.parse(document.querySelector("#pricing-data").textContent);

const { cleanNote, noteLine } = window.KaiwoNotes;
const { editableNumber, editableText, editableUnit } = window.KaiwoEditableText;
const { unitChoices } = window.KaiwoUnits;
const { isItemEnabled, enabledRows, enabledSubtotal, mergeImportedDraft, updateStoredTradeRows } = window.KaiwoItemEnabled;
const { auditEstimate, auditNumberOrder } = window.KaiwoEstimateAudit;
const { migrateFloorRows, updateFloorRow, removeFloorRow } = window.KaiwoFlooringRows;
const { areaChoices, moveItemToArea, visibleTradeAreas, migrateProtectionRows, updateProtectionRow, removeProtectionRow } = window.KaiwoAreas;
const {
  buildEstimateFileName,
  buildPaymentLines,
  buildEstimateTitles,
  estimateDetailColumnWidths,
  estimateDetailHeaders,
  estimateOdsColumnWidths,
  cabinetBillableQuantity,
  quarterFootQuantity,
  selectedLengthQuantity,
  roundMoneyPair,
  applyRoundedMarkup,
  toSelectedLengthUnit,
  linkedPaintQuantity,
  formatCabinetQuantity,
  formatCabinetRowQuantity,
  formatNumberedEstimateItem,
  numberEstimateAreas,
  buildEstimateBasicInfo,
  buildEstimateHeaderRows,
  groupEstimateRowsByEditorOrder,
  sortEstimateRowsByArea,
  isPricedItem,
  toEstimateDetailCells,
  toComparisonSafeRow
} = window.KaiwoEstimateDisplay;
const {
  paginateRenderedPdf,
  paginateEstimateGroupsForPdf,
  shouldAppendPdfSummaryPage
} = window.KaiwoPdfExport;
pricing.brand.line = "@371leiqg";
const draftKey = "kaiwo-estimate-trial-v1";
let savedDraft = {};
try { savedDraft = JSON.parse(localStorage.getItem(draftKey) || "{}"); } catch (_) {}
if (!savedDraft || typeof savedDraft !== "object" || Array.isArray(savedDraft)) savedDraft = {};
for (const key of ["woodRows", "cabinetRows"]) {
  if (Array.isArray(savedDraft[key])) savedDraft[key] = savedDraft[key].map(row => {
    const measured = row.measurementFeet ?? (row.lengthMode === "cm" && row.lengthInput !== undefined && row.lengthInput !== "" ? Number(row.lengthInput) / 30.3 : row.lengthInput);
    return ["feet", "cm"].includes(row.lengthMode) && measured !== undefined && measured !== ""
      ? {...row, qty:selectedLengthQuantity(measured, "feet")} : row;
  });
}
if (Array.isArray(savedDraft.paintingExtras)) {
  savedDraft.paintingExtras = savedDraft.paintingExtras.map(row => linkedPaintQuantity(row, savedDraft.woodRows || []));
}
if (Array.isArray(savedDraft.cabinetRows)) {
  savedDraft.cabinetRows = savedDraft.cabinetRows.map((row) => {
    if (!["lowA", "lowB"].includes(row.type)) return row;
    return {
      ...row,
      type: "low",
      customText: ["矮櫃A", "矮櫃B"].includes(row.customText) ? "矮櫃" : row.customText,
      low: 4500,
      high: 6100
    };
  });
}
if (!Array.isArray(savedDraft.cleanupRows)) {
  savedDraft.cleanupRows = [{
    id: "cleanup-default",
    enabled: savedDraft.cleanupEnabled ?? true,
    area: savedDraft.cleanupArea || "全室",
    customText: savedDraft.cleanupText || "清運廢棄物工程",
    note: savedDraft.cleanupNote || "",
    qty: savedDraft.cleanupQty ?? 1,
    unit: savedDraft.cleanupUnit || "式",
    actualUnitPrice: savedDraft.cleanupActualUnitPrice ?? ""
  }];
}
function useDraftState(key, fallback) {
  const [value, setValue] = React.useState(() => savedDraft[key] ?? fallback);
  React.useEffect(() => {
    savedDraft[key] = value;
    try {
      localStorage.setItem(draftKey, JSON.stringify(savedDraft));
      document.querySelector("#draft-status")?.replaceChildren("草稿已儲存於本機");
    } catch (_) { document.querySelector("#draft-status")?.replaceChildren("無法自動儲存，請下載備份"); }
  }, [key, value]);
  return [value, setValue];
}
function backupDraft() {
  const url = URL.createObjectURL(new Blob([JSON.stringify({version: 1, data: savedDraft}, null, 2)], {type: "application/json"}));
  const a = document.createElement("a");
  a.href = url;
  a.download = buildEstimateFileName(savedDraft.projectLocation, savedDraft.projectName, new Date(), "json");
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function clearDraft() {
  if (!window.confirm("確定要一鍵清空目前所有估價資料嗎？清空後無法復原，建議先備份草稿。")) return;
  localStorage.removeItem(draftKey);
  location.reload();
}
async function importDraft(event) {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const draft = JSON.parse(await file.text());
    if (draft.version !== 1 || !draft.data || typeof draft.data !== "object" || Array.isArray(draft.data)) throw new Error();
    const clean = {};
    for (const [key, value] of Object.entries(draft.data)) {
      if (!Object.hasOwn(savedDraft, key)) continue;
      const expected = savedDraft[key];
      if (Array.isArray(expected) ? !Array.isArray(value) : typeof value !== typeof expected && !(typeof expected === "number" && typeof value === "string")) throw new Error();
      if (key === "contractOverrides" && (!value || Array.isArray(value) || Object.values(value).some(amount => typeof amount !== "string" && typeof amount !== "number"))) throw new Error();
      clean[key] = value;
    }
    if (!Array.isArray(draft.data.cleanupRows) && Object.keys(draft.data).some((key) => key.startsWith("cleanup"))) {
      clean.cleanupRows = [{
        id: crypto.randomUUID(),
        enabled: draft.data.cleanupEnabled ?? true,
        area: draft.data.cleanupArea || "全室",
        customText: draft.data.cleanupText || "清運廢棄物工程",
        note: draft.data.cleanupNote || "",
        qty: draft.data.cleanupQty ?? 1,
        unit: draft.data.cleanupUnit || "式",
        actualUnitPrice: draft.data.cleanupActualUnitPrice ?? ""
      }];
    }
    if (!Object.keys(clean).length) throw new Error();
    if (!window.confirm("載入草稿會取代目前內容，確定載入？")) return;
    localStorage.setItem(draftKey, JSON.stringify(mergeImportedDraft(savedDraft, clean))); location.reload();
  } catch (_) { window.alert("無法載入，請選擇本試用版下載的草稿 JSON 檔案。"); }
  event.target.value = "";
}

const money = (value) =>
  Math.round(value || 0).toLocaleString("zh-TW", {
    maximumFractionDigits: 0
  });

const moneyRange = (range) => {
  const low = Math.round(range.low || 0);
  const high = Math.round(range.high || 0);
  return low === high ? `${money(low)}元` : `${money(low)}-${money(high)}元`;
};

const numberInputClass = "w-24 rounded-md border border-coffee/20 px-2.5 py-2 text-sm";
const numberInputWideClass = "w-28 rounded-md border border-coffee/20 px-2.5 py-2 text-sm";
const numberInputPanelClass = "w-24 rounded-md border border-coffee/20 bg-white px-2.5 py-2 text-sm disabled:bg-stone-100 disabled:text-stone-400";
const textInputClass = "rounded-md border border-coffee/20 px-2.5 py-2 text-sm";
const fullTextInputClass = "w-full rounded-lg border border-coffee/20 bg-white px-3 py-2 text-sm";

const toFeet = (cm) => Number(cm || 0) / 30.3;

const fixedNumber = (value) => {
  if (value === "" || value === null || value === undefined) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

const pricedPair = (qty, low, high, fixed = "") => {
  const fixedPrice = fixedNumber(fixed);
  const amount = Number(qty || 0);
  if (fixedPrice !== null) return pair(amount * fixedPrice, amount * fixedPrice);
  return pair(amount * Number(low || 0), amount * Number(high || 0));
};

const unitPriceText = (low, high, fixed = "") => moneyRange(pricedPair(1, low, high, fixed));

const referenceText = (item, fallbackUnit = "") => {
  if (!item) return "";
  const unit = item.unit || fallbackUnit;
  const price = moneyRange(pair(item.low, item.high));
  return `${item.name}｜${price}${unit ? `／${unit}` : ""}`;
};

const itemDisplayName = (item, fallback = "") => item?.name || fallback;

const rowText = (row, item, fallback = "") => editableText(row, itemDisplayName(item, row.name || fallback));

const actualUnitPriceText = (value) => {
  const number = fixedNumber(value);
  return number === null ? "未填" : `${money(number)}元`;
};

const actualPricedPair = (qty, actualUnitPrice) => {
  const price = fixedNumber(actualUnitPrice);
  const amount = Number(qty || 0);
  if (price === null) return pair();
  return pair(amount * price, amount * price);
};

function pair(low = 0, high = 0) {
  return { low, high };
}

function addPair(a, b) {
  return pair((a.low || 0) + (b.low || 0), (a.high || 0) + (b.high || 0));
}

function PriceRange({ range, large = false }) {
  return (
    <div className={large ? "text-2xl font-black text-coffee" : "font-bold text-coffee"}>
      NT$ {moneyRange(range)}
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="grid gap-2" data-field={label}>
      <span className="text-sm font-bold text-stone-700">{label}</span>
      {children}
    </label>
  );
}

function MarkedUnitPriceInput({value, originalValue, override, onOverride, onChange, className, label = "實際單價"}) {
  const hasPrice = value !== undefined && value !== null && value !== "";
  const manual = override !== undefined && override !== null && override !== "";
  return <div className="marked-price-fields">
    <div className="marked-original">原始實際單價
      <input className={className} type="number" min="0" step="any" aria-label={`${label}（原始）`} value={originalValue ?? ""} placeholder="自行填入"
        onChange={event => onChange(event.target.value)} />
    </div>
    <div className="marked-result">
      <span>加價後單價</span>
      <input className={className} type="number" min="0" step="1" aria-label="加價後單價（可調整）" disabled={!hasPrice}
        value={override ?? (hasPrice ? value : "")} placeholder="未填" onChange={event => onOverride(event.target.value)}
        onBlur={() => { if (override === "") onOverride(undefined); }} />
      {manual && <button type="button" className="price-auto-reset" onClick={() => onOverride(undefined)}>恢復自動</button>}
    </div>
  </div>;
}

function AreaSelect({ value, onChange, selectedAreas, allAreas, includeWhole = true, allowCustom = false }) {
  const suggestions = areaChoices(value, selectedAreas, allAreas, includeWhole);
  const suggestionId = React.useId();
  return (
    <Field label="施工區域">
      {allowCustom ? (
        <>
          <input aria-label="施工區域" className="rounded-lg border border-coffee/20 bg-white px-3 py-2" list={suggestionId} value={value} placeholder="選擇或輸入區域" onChange={(event) => onChange(event.target.value)} />
          <datalist id={suggestionId}>
            {suggestions.map((area) => <option key={area} value={area} />)}
          </datalist>
        </>
      ) : (
        <select aria-label="施工區域" className="rounded-lg border border-coffee/20 bg-white px-3 py-2" value={value} onChange={(event) => onChange(event.target.value)}>
          {suggestions.map((area) => <option key={area}>{area}</option>)}
        </select>
      )}
    </Field>
  );
}

function LengthBilling({ row, onChange, cabinet = false, compact = false }) {
  const mode = row.lengthMode || "legacy";
  const active = mode === "cm" || mode === "feet";
  const exactFeet = row.measurementFeet ?? (active ? (mode === "cm" ? Number(row.lengthInput || 0) / 30.3 : Number(row.lengthInput || 0)) : (cabinet ? cabinetBillableQuantity(row) : Number(row.qty || 0)));
  const [editing, setEditing] = React.useState(null);
  const update = (next, feet) => {
    onChange({lengthMode:next, measurementFeet:feet, lengthInput:next === "cm" ? feet * 30.3 : feet, legacyQuantity:active ? row.legacyQuantity : row.qty, legacyUnit:active ? row.legacyUnit : row.unit, qty:selectedLengthQuantity(feet, next), unit:"尺"});
  };
  return <div className="length-billing">
    {!compact && <strong>計價方式</strong>}
    {[['feet','台尺計價',2],['cm','公分計價',1]].map(([key,label,digits]) => <Field key={key} label={label}><input type="number" min="0" step={key === 'cm' ? '0.1' : '0.01'} className={mode === key ? 'measurement-active' : 'measurement-inactive'} value={editing?.key === key ? editing.value : active ? (key === 'cm' ? exactFeet * 30.3 : exactFeet).toFixed(digits) : ''} onFocus={() => update(key,exactFeet)} onChange={event => {const value=event.target.value; setEditing({key,value});update(key,key==='cm'?Number(value)/30.3:Number(value));}} onBlur={() => setEditing(null)} /></Field>)}
    <div>計價數量：<b>{active ? mode === 'cm' ? `${(Number(row.qty || 0)*30.3).toFixed(1)} 公分` : `${Number(row.qty || 0).toFixed(2)} 尺` : '原有數量'}</b>{active && <button type="button" onClick={() => onChange({lengthMode:'legacy',qty:row.legacyQuantity ?? row.qty,unit:row.legacyUnit ?? row.unit})}>恢復原有計價</button>}</div>
  </div>;
}

function NoteField({ value, onChange, disabled = false }) {
  const [expanded, setExpanded] = React.useState(Boolean(value));
  return (
    <details className="compact-note" open={expanded} onToggle={event => setExpanded(event.currentTarget.open)}>
    <summary>備註{value ? " ●" : ""}</summary>
    <label className="item-note">
      <span>備註（選填）</span>
      <textarea rows="2" value={value || ""} disabled={disabled} placeholder="填寫此項目的施工備註" onChange={(event) => onChange(event.target.value)} />
    </label>
    </details>
  );
}

function InlineNoteField({value, onChange}) {
  return <label className="wood-inline-note"><span>備註</span>
    <textarea rows="1" value={value || ""} placeholder="填寫備註" onChange={event => onChange(event.target.value)} />
  </label>;
}

function TradeItemFooter({row, onNote, children}) {
  return <div className="trade-item-tools">
    <InlineNoteField value={row.note} onChange={onNote} />
    <b className="inline-subtotal">小計：NT$ {moneyRange(row.subtotal)}</b>
    {children}
  </div>;
}

function ItemReference({text}) {
  return text ? <details className="item-reference"><summary>參考價</summary><span>{text}</span></details> : null;
}

function UnitSelect({ value, onChange, className = numberInputClass }) {
  const [editing, setEditing] = React.useState(false);
  const customOption = "__custom_unit__";
  return (
    <div className="unit-field">
      <span className="text-sm font-bold text-stone-700">單位</span>
      {editing ? <div className="unit-edit">
        <input aria-label="自行輸入單位" autoFocus className={className} value={value ?? ""} placeholder="輸入單位" onFocus={event => event.target.select()}
          onChange={event => onChange(event.target.value)} onKeyDown={event => { if (event.key === "Escape" || event.key === "Enter") { event.preventDefault(); setEditing(false); } }} />
        <button type="button" title="切回下拉快選" aria-label="切回單位快選" onClick={() => setEditing(false)}>▾</button>
      </div> : <select aria-label="單位" className={className} value={value ?? ""} onChange={event => {
        if (event.target.value === customOption) setEditing(true);
        else onChange(event.target.value);
      }}>
        {!value && <option value="">選擇單位</option>}
        {unitChoices(value).map(unit => <option key={unit} value={unit}>{unit}</option>)}
        <option value={customOption}>自行輸入…</option>
      </select>}
    </div>
  );
}

function ItemEnabledToggle({ enabled, onChange, onDelete, children }) {
  return (
    <div className="item-actions"><label className="item-enabled-toggle">
      <input type="checkbox" checked={enabled} onChange={(event) => onChange(event.target.checked)} />
      <span>顯示／計價</span>
    </label>{onDelete && <button type="button" className="item-delete" onClick={onDelete}>刪除</button>}{children}</div>
  );
}

const WorkspaceContext = React.createContext("基本資料");
const VendorQuoteContext = React.createContext(null);
const vendorTradeKeys = {"保護工程":"protection", "木作工程":"wood", "櫃體工程":"cabinet", "水電工程":"plumbing", "油漆工程":"painting", "地板工程":"flooring", "土水工程":"masonry", "空調工程":"air", "拆除工程":"demolition", "清運廢棄物工程":"cleanup", "清潔工程":"cleaning"};

function VendorQuoteControl({tradeKey}) {
  const context = React.useContext(VendorQuoteContext);
  if (!context || !tradeKey) return null;
  const row = context.rows.find(item => item.key === tradeKey);
  return <div className="vendor-quote no-print">
    <label>實際廠商報價 <input type="number" min="0" step="1" placeholder="未填則依原成本" value={context.quotes[tradeKey] ?? ""}
      onChange={event => context.setQuote(tradeKey, event.target.value)} /></label>
    {row?.hasVendorQuote && <span>校正後利潤 <b>NT$ {money(row.profit)}</b></span>}
  </div>;
}
const workSections = ["基本資料", "需要估價的區域", "保護工程", "木作工程估價", "櫃體工程估價", "水電工程估價", "油漆工程估價", "地板工程", "土水工程估價", "空調工程估價", "拆除工程", "清運廢棄物工程", "清潔工程", "自訂工程", "付款方式", "估價除錯"];

const inquiryHeaders = ["編號", "施工區域", "項目", "數量", "單位", "單價", "廠商備註"];
const inquiryCompanyName = "楷沃室內裝修有限公司";
function inquiryRegion(location) {
  const value = String(location || "").trim();
  const district = value.match(/^(.{1,4}市.{1,3}[區鎮鄉]|.{1,3}[區鎮鄉])/);
  if (district) return district[1];
  const road = value.search(/路|街|大道|巷/);
  return road > 0 ? value.slice(0, road) : value || "未填地區";
}
function inquiryTitle({date, location, projectName, tradeName}) {
  const day = `${date.getFullYear()}/${String(date.getMonth() + 1).padStart(2, "0")}/${String(date.getDate()).padStart(2, "0")}`;
  const identifier = String(projectName || "").trim() || inquiryRegion(location);
  return `${day}｜${identifier}｜${tradeName}詢價表`;
}
const inquiryWhite = "#ffffff";
const inquiryGray = "#f2f2f2";
const inquiryAlignment = (index, header = false) =>
  header && index === 5 ? "center" : index === 3 || index === 4 ? "right" : "left";
const isInquiryGroupStart = row => /^\d+-1$/.test(row[0]);
const isGrayInquiryGroup = row => Number(/^(\d+)-\d+$/.exec(row[0])?.[1]) % 2 === 0;
function inquiryCells(rows, areaOrder = []) {
  if (!rows.length) return Array.from({length: 4}, () => inquiryHeaders.map(() => ""));
  const groups = new Map();
  sortEstimateRowsByArea(rows, ["客廳", ...areaOrder]).forEach(row => {
    const area = String(row.area ?? "").trim() || "未填區域";
    if (!groups.has(area)) groups.set(area, []);
    groups.get(area).push(row);
  });
  const areas = [...new Set(["客廳", ...areaOrder, ...groups.keys()])].filter(area => groups.has(area));
  return areas.flatMap((area, groupIndex) => groups.get(area).map(({name, qty, unit}, itemIndex) =>
    [`${groupIndex + 1}-${itemIndex + 1}`, area, name, qty, unit, "", ""]));
}

async function inquiryOds(title, rows, Zip) {
  const esc = value => String(value).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const rowXml = (row, style = "body") => "<table:table-row>" + row.map((value, index) => {
    const type = typeof value === "number" ? `office:value-type="float" office:value="${value}"`
      : value ? 'office:value-type="string"' : "";
    const align = inquiryAlignment(index, style === "heading");
    const alignment = align === "center" ? ' text:style-name="inquiryCenter"'
      : align === "right" ? ' text:style-name="inquiryRight"' : "";
    return `<table:table-cell table:style-name="${style}" ${type}>${value === "" ? "" : `<text:p${alignment}>${esc(value)}</text:p>`}</table:table-cell>`;
  }).join("") + "</table:table-row>";
  const textWidth = value => String(value).split(/\r?\n/).reduce((max, line) =>
    Math.max(max, Array.from(line).reduce((width, char) => width + (char.charCodeAt(0) > 255 ? 0.33 : 0.2), 0)), 0);
  const fit = (index, limit) => Math.min(limit, rows.reduce((width, row) =>
    Math.max(width, textWidth(row[index])), textWidth(inquiryHeaders[index])) + 0.22);
  const numberWidth = fit(0, 2.6);
  const areaWidth = fit(1, 3.7);
  const quantityWidth = fit(3, 3);
  const widths = [numberWidth, areaWidth, 7.2, quantityWidth, 1.5, 2.2, 12.9 - numberWidth - areaWidth - quantityWidth];
  const fullWidthRow = value => `<table:table-row><table:table-cell table:number-columns-spanned="${inquiryHeaders.length}" office:value-type="string"><text:p>${esc(value)}</text:p></table:table-cell><table:covered-table-cell table:number-columns-repeated="${inquiryHeaders.length - 1}"/></table:table-row>`;
  const bodyStyle = (name, background, groupStart = false) =>
    `<style:style style:name="${name}" style:family="table-cell"><style:table-cell-properties fo:background-color="${background}" fo:border="0.5pt solid #cccccc"${groupStart ? ' fo:border-top="1pt solid #808080"' : ""} fo:wrap-option="wrap"/><style:text-properties fo:font-size="9pt" style:font-size-asian="9pt"/></style:style>`;
  const content = `<?xml version="1.0" encoding="UTF-8"?>
<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0" xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0" office:version="1.2">
<office:automatic-styles>
${widths.map((width, i) => `<style:style style:name="col${i}" style:family="table-column"><style:table-column-properties style:column-width="${width.toFixed(2)}cm"/></style:style>`).join("")}
<style:style style:name="inquiryRight" style:family="paragraph"><style:paragraph-properties fo:text-align="end"/></style:style>
<style:style style:name="inquiryCenter" style:family="paragraph"><style:paragraph-properties fo:text-align="center"/></style:style>
${bodyStyle("body", inquiryWhite)}${bodyStyle("bodyGray", inquiryGray)}
${bodyStyle("groupStart", inquiryWhite, true)}${bodyStyle("groupStartGray", inquiryGray, true)}
<style:style style:name="heading" style:family="table-cell"><style:table-cell-properties fo:background-color="#303030"/><style:text-properties fo:color="#ffffff" fo:font-weight="bold" fo:font-size="9pt" style:font-size-asian="9pt"/></style:style>
</office:automatic-styles><office:body><office:spreadsheet><table:table table:name="詢價表">
${widths.map((_, i) => `<table:table-column table:style-name="col${i}"/>`).join("")}
${fullWidthRow(inquiryCompanyName)}${fullWidthRow(title)}
${rowXml(inquiryHeaders, "heading")}${rows.map(row => rowXml(row, (isInquiryGroupStart(row) ? "groupStart" : "body") + (isGrayInquiryGroup(row) ? "Gray" : ""))).join("")}
</table:table></office:spreadsheet></office:body></office:document-content>`;
  const mime = "application/vnd.oasis.opendocument.spreadsheet";
  const zip = new Zip();
  zip.file("mimetype", mime, {compression: "STORE"});
  zip.file("content.xml", content);
  zip.file("META-INF/manifest.xml", `<?xml version="1.0" encoding="UTF-8"?>
<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.2"><manifest:file-entry manifest:full-path="/" manifest:media-type="${mime}" manifest:version="1.2"/><manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/></manifest:manifest>`);
  return zip.generateAsync({type: "uint8array", compression: "DEFLATE"});
}

function inquiryPdf(title, rows, Pdf) {
  const pdf = new Pdf({orientation: "portrait", unit: "mm", format: "a4", compress: true});
  const canvas = document.createElement("canvas");
  canvas.width = 1240;
  canvas.height = 1754;
  const ctx = canvas.getContext("2d");
  const font = ' "Microsoft JhengHei", "Noto Sans TC", sans-serif';
  const padding = index => [0, 1, 3].includes(index) ? 8 : 10;
  const fit = (index, limit) => {
    ctx.font = "bold 21px" + font;
    const headerWidth = ctx.measureText(inquiryHeaders[index]).width;
    ctx.font = "22px" + font;
    const width = rows.reduce((max, row) => String(row[index]).split(/\r?\n/)
      .reduce((largest, line) => Math.max(largest, ctx.measureText(line).width), max), headerWidth);
    return Math.min(limit, Math.ceil(width) + padding(index) * 2);
  };
  const numberWidth = fit(0, 130), areaWidth = fit(1, 170), quantityWidth = fit(3, 135);
  const widths = [numberWidth, areaWidth, 329, quantityWidth, 75, 130, 586 - numberWidth - areaWidth - quantityWidth];
  const drawCellText = (text, x, baseline, index, header = false) => {
    const inset = padding(index);
    const align = inquiryAlignment(index, header);
    ctx.textAlign = align;
    const anchor = align === "center" ? x + widths[index] / 2 : align === "right" ? x + widths[index] - inset : x + inset;
    ctx.fillText(text, anchor, baseline, widths[index] - inset * 2);
  };
  let y, pages = 0;
  const startPage = () => {
    ctx.textAlign = "left";
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#444"; ctx.font = "bold 22px" + font;
    ctx.fillText(inquiryCompanyName, 60, 63, 1120);
    ctx.fillStyle = "#222"; ctx.font = "bold 34px" + font;
    ctx.fillText(title, 60, 108, 1120);
    ctx.font = "20px" + font;
    ctx.fillText("請廠商填寫單價及備註後回傳。", 60, 144);
    ctx.fillStyle = "#303030"; ctx.fillRect(60, 164, 1120, 52);
    ctx.fillStyle = "#fff"; ctx.font = "bold 21px" + font;
    let x = 60;
    inquiryHeaders.forEach((label, index) => { drawCellText(label, x, 198, index, true); x += widths[index]; });
    ctx.font = "22px" + font;
    y = 216;
  };
  const finishPage = () => {
    ctx.textAlign = "left";
    ctx.fillStyle = "#555"; ctx.font = "22px" + font;
    ctx.fillText(`第 ${pages + 1} 頁`, 1060, 1708);
    if (pages++) pdf.addPage();
    pdf.addImage(canvas, "PNG", 0, 0, 210, 297, undefined, "FAST");
  };
  const wrap = (value, width) => String(value).split(/\r?\n/).flatMap(paragraph => {
    const lines = [];
    let current = "";
    for (const char of paragraph) {
      if (current && ctx.measureText(current + char).width > width) { lines.push(current); current = ""; }
      current += char;
    }
    return [...lines, current];
  });
  startPage();
  rows.forEach(row => {
    const cells = row.map((value, i) => wrap(value, widths[i] - padding(i) * 2));
    const lineCount = Math.max(...cells.map(lines => lines.length));
    for (let offset = 0; offset < lineCount;) {
      const capacity = Math.floor((1640 - y - 24) / 34);
      if (capacity < 1) { finishPage(); startPage(); continue; }
      const count = Math.min(capacity, lineCount - offset);
      const height = 24 + count * 34;
      ctx.fillStyle = isGrayInquiryGroup(row) ? inquiryGray : inquiryWhite;
      ctx.fillRect(60, y, 1120, height);
      let x = 60;
      cells.forEach((lines, index) => {
        ctx.strokeStyle = "#aaa"; ctx.strokeRect(x, y, widths[index], height);
        ctx.fillStyle = "#222";
        lines.slice(offset, offset + count).forEach((value, j) => drawCellText(value, x, y + 36 + j * 34, index));
        x += widths[index];
      });
      if (offset === 0 && isInquiryGroupStart(row)) {
        ctx.fillStyle = "#808080"; ctx.fillRect(60, y, 1120, 2);
      }
      offset += count;
      y += height;
    }
  });
  finishPage();
  return pdf;
}

function inquiryItems(rows, getName, getQuantity = row => row.qty) {
  return rows.filter(isItemEnabled).flatMap(row => {
    const name = String(getName(row) ?? "").trim();
    const qty = Number(getQuantity(row));
    if (!name || !Number.isFinite(qty) || qty <= 0) return [];
    const display = toSelectedLengthUnit({...row, qty, outputLengthMode:row.lengthMode});
    return [{area: row.area || "", name, qty:display.qty, unit:display.unit || ""}];
  });
}

function InquiryButtons({onInquiry}) {
  return <>{["PDF", "ODS"].map(format => <button key={format}
    className="inquiry-button rounded border border-coffee/25 px-3 py-2 text-sm font-bold" type="button"
    onClick={() => onInquiry(format)}>匯出詢價表（{format}）</button>)}</>;
}

const TradeSpaceContext = React.createContext(null);

function TradeSpacePicker({ tradeKey }) {
  const context = React.useContext(TradeSpaceContext);
  const [picked, setPicked] = React.useState([]);
  const spaces = context?.spaces[tradeKey] || [];
  if (!spaces.length) return null;
  const order = context.orders[tradeKey] || [];
  const update = next => {
    setPicked(next);
    context.setOrders(previous => ({...previous, [tradeKey]:next}));
  };
  return <div className="no-print trade-space-picker">
    <strong>本工種空間順序</strong>
    <div className="trade-space-buttons">{spaces.map(area => {
      const index = order.indexOf(area);
      return <button type="button" key={area} aria-pressed={index >= 0}
        disabled={picked.includes(area)} onClick={() => update([...picked, area])}>
        {index >= 0 ? `${index + 1} ${area}` : area}
      </button>;
    })}</div>
    <div className="trade-space-actions">
      <button type="button" disabled={!picked.length} onClick={() => update(picked.slice(0, -1))}>上一步</button>
      <button type="button" onClick={() => {
        if (picked.length) { setPicked([]); }
        else { context.setOrders(previous => ({...previous, [tradeKey]:[]})); }
      }}>{picked.length ? "重新點選" : "恢復預設"}</button>
    </div>
  </div>;
}

function Card({ title, children, defaultOpen = true, onInquiry, markupPercent, onMarkupChange, originalSubtotal, markedSubtotal }) {
  const active = React.useContext(WorkspaceContext);
  return (
    <details open={true} hidden={active !== title} className={`work-panel print-card rounded-lg border border-coffee/15 bg-creamSoft shadow-md shadow-coffee/5 ${title === "估價除錯" ? "no-print" : ""}`}>
      <summary onClick={(event) => event.preventDefault()} className="no-print flex cursor-pointer items-center justify-between gap-3 px-4 py-3">
        <h2 className="text-lg font-black text-coffee">{title}</h2>
        <span className="rounded-md bg-wood/35 px-2.5 py-1 text-xs font-bold text-coffee">展開／收合</span>
      </summary>
      <div className="border-t border-coffee/10 p-4">
        {onMarkupChange && <TradeSpacePicker tradeKey={title.replace(/估價$/, "")} />}
        {onMarkupChange && <div className="no-print mb-4 flex flex-wrap items-end justify-between gap-3 rounded-md border border-coffee/15 bg-white px-4 py-3">
          <strong className="text-sm">本工種加價</strong>
          <label className="flex items-center gap-2 text-sm font-bold">加價比例
            <input className="w-24 rounded border border-stone-400 bg-white px-3 py-2" aria-label={`${title}加價比例`} type="number" min="0" step="0.1" value={markupPercent} onChange={event => onMarkupChange(event.target.value)} />%
          </label>
          <div className="text-sm">原小計 <b>NT$ {moneyRange(originalSubtotal)}</b><span className="px-3">→</span>加價後 <b className="text-base">NT$ {moneyRange(markedSubtotal)}</b></div>
        </div>}
        {onMarkupChange && <VendorQuoteControl tradeKey={vendorTradeKeys[title.replace(/估價$/, "")]} />}
        {onInquiry && <div className="no-print mb-3 flex flex-wrap justify-end gap-2">
          <InquiryButtons onInquiry={onInquiry} />
        </div>}
        {children}
      </div>
    </details>
  );
}

function App() {
  const pendingItemFocus = React.useRef(null);
  const focusNewItem = (id) => { pendingItemFocus.current = id; };
  React.useLayoutEffect(() => {
    const id = pendingItemFocus.current;
    if (!id) return;
    const target = document.querySelector(`[data-estimate-item-id="${id}"]`);
    if (!target) return;
    pendingItemFocus.current = null;
    target.scrollIntoView({behavior: "smooth", block: "center", inline: "nearest"});
    window.setTimeout(() => target.querySelector("input:not([type=checkbox]), textarea, select")?.focus(), 180);
  });
  const [contractPreviewMode, setContractPreviewMode] = React.useState(null);
  const [completionDate, setCompletionDate] = useDraftState("completionDate", "");
  const [contractTotalOverride, setContractTotalOverride] = useDraftState("contractTotalOverride", "");
  const [contractOverrides, setContractOverrides] = useDraftState("contractOverrides", {});
  const [includeSigning, setIncludeSigning] = useDraftState("includeSigning", false);
  const [includeRepresentative, setIncludeRepresentative] = useDraftState("includeRepresentative", false);
  const [paymentStages, setPaymentStages] = useDraftState("paymentStages", []);
  const paymentLines = buildPaymentLines(paymentStages);
  const paymentTotal = paymentStages.filter((stage) => stage.name.trim()).reduce((sum, stage) => sum + Number(stage.percent || 0), 0);
  const updatePaymentStage = (id, patch) => {
    setPaymentStages((stages) => stages.map((stage) => stage.id === id ? {...stage, ...patch} : stage));
  };
  const [activeSection, setActiveSection] = React.useState(() =>
    ["localhost", "127.0.0.1"].includes(location.hostname) && location.hash === "#wood-preview" ? "木作工程估價" : "基本資料");
  const [quickAddArea, setQuickAddArea] = React.useState("");
  const [customTrades, setCustomTrades] = useDraftState("customTrades", []);
  const [tradeMarkup, setTradeMarkup] = useDraftState("tradeMarkup", {});
  const [vendorQuotes, setVendorQuotes] = useDraftState("vendorQuotes", {});
  const setVendorQuote = (key, value) => setVendorQuotes(current => ({...current, [key]:value}));
  const setTradeMarkupValue = (trade, value) => { setTradeMarkup(current => ({...current, [trade]: value})); setShowResult(false); };
  const applyTradeMarkup = (rows, trade) => {
    const factor = 1 + Math.max(0, Number(tradeMarkup[trade]) || 0) / 100;
    return rows.map(row => applyRoundedMarkup(row, factor));
  };
  const rawTradeSubtotal = rows => rows.reduce((sum, row) => addPair(sum, row.subtotal), pair());
  const updateCustomTrade = (id, patch) => {
    setCustomTrades((trades) => trades.map((trade) => trade.id === id ? {...trade, ...patch} : trade));
    setShowResult(false);
  };
  const updateCustomRows = (id, update) => {
    setCustomTrades(trades => updateStoredTradeRows(trades, id, update));
    setShowResult(false);
  };
  const customTotals = customTrades.map((trade) => {
    const rows = trade.rows.map(row => ({...row, subtotal: enabledSubtotal(row, actualPricedPair(row.qty, row.price), pair())}));
    const markedRows = applyTradeMarkup(rows, `custom-${trade.id}`);
    return {...trade, rows: markedRows, baseSubtotal: rawTradeSubtotal(rows), subtotal: rawTradeSubtotal(markedRows)};
  });
  const customTotal = customTotals.reduce((sum, trade) => addPair(sum, trade.subtotal), pair());
  const [projectName, setProjectName] = useDraftState("projectName", "");
  const [customerName, setCustomerName] = useDraftState("customerName", "");
  const [projectLocation, setProjectLocation] = useDraftState("projectLocation", "");
  const [customerPhone, setCustomerPhone] = useDraftState("customerPhone", "");
  const { summaryTitle, formalTitle } = buildEstimateTitles(projectName, pricing.brand.name);
  const basicInfo = React.useMemo(() => buildEstimateBasicInfo({projectName, projectLocation, customerName, customerPhone}),
    [projectName, projectLocation, customerName, customerPhone]);
  const [selectedAreas, setSelectedAreas] = useDraftState("selectedAreas", ["全室"]);
  const [tradeSpaceOrders, setTradeSpaceOrders] = useDraftState("tradeSpaceOrders", {});
  const [customAreas, setCustomAreas] = useDraftState("customAreas", []);
  const [hiddenTradeAreas, setHiddenTradeAreas] = useDraftState("hiddenTradeAreas", {});
  const hideTradeArea = (trade, area) => setHiddenTradeAreas(current => ({...current, [trade]: [...new Set([...(current[trade] || []), area])]}));
  const restoreTradeAreas = trade => setHiddenTradeAreas(current => ({...current, [trade]: []}));
  const tradeAreas = (trade, rows) => visibleTradeAreas(selectedAreas, rows, hiddenTradeAreas[trade] || []);
  const hiddenAreaCount = (trade, rows) => selectedAreas.length - tradeAreas(trade, rows).length;
  const [newArea, setNewArea] = React.useState("");
  const [areaMessage, setAreaMessage] = React.useState("");
  const allAreas = [...new Set(["全室", ...pricing.areas, ...customAreas])];
  const ensureWholeArea = (area) => {
    if (area === "全室") setSelectedAreas((areas) => areas.includes(area) ? areas : [area, ...areas]);
  };
  React.useEffect(() => {
    const supportedTrades = ["拆除工程", "櫃體工程估價", "木作工程估價", "地板工程", "土水工程估價", "保護工程", "清運廢棄物工程", "清潔工程", "水電工程估價", "油漆工程估價", "空調工程估價", "自訂工程"];
    if (!supportedTrades.includes(activeSection)) return;
    const syncAreaToViewport = () => {
      const anchor = Math.max(120, window.innerHeight * 0.45);
      const candidates = [...document.querySelectorAll("[data-quick-add-area]")]
        .filter((element) => element.getClientRects().length && !element.closest("[hidden]") && selectedAreas.includes(element.dataset.quickAddArea));
      if (!candidates.length) return;
      const current = candidates.find((element) => {
        const rect = element.getBoundingClientRect();
        return rect.top <= anchor && rect.bottom >= anchor;
      });
      const target = current || candidates.reduce((nearest, element) => {
        const distance = Math.abs(element.getBoundingClientRect().top - anchor);
        return !nearest || distance < nearest.distance ? { element, distance } : nearest;
      }, null)?.element;
      const area = target?.dataset.quickAddArea;
      if (area) setQuickAddArea((previous) => previous === area ? previous : area);
    };
    window.addEventListener("scroll", syncAreaToViewport, {passive: true});
    window.addEventListener("resize", syncAreaToViewport);
    syncAreaToViewport();
    return () => {
      window.removeEventListener("scroll", syncAreaToViewport);
      window.removeEventListener("resize", syncAreaToViewport);
    };
  }, [activeSection, selectedAreas]);
  const addCustomArea = (event) => {
    event.preventDefault();
    const name = newArea.trim();
    if (!name) { setAreaMessage("請填入區域名稱"); return; }
    if (!allAreas.includes(name)) setCustomAreas((areas) => [...areas, name]);
    setSelectedAreas((areas) => areas.includes(name) ? areas : [...areas, name]);
    setNewArea("");
    setAreaMessage(allAreas.includes(name) ? `已選取「${name}」` : `已新增並選取「${name}」`);
    setShowResult(false);
  };
  const [floorRows, setFloorRows] = useDraftState("floorRows", migrateFloorRows(savedDraft, () => crypto.randomUUID()));
  const [protectionRows, setProtectionRows] = useDraftState("protectionRows", migrateProtectionRows(savedDraft, () => crypto.randomUUID()));
  const [cleanupRows, setCleanupRows] = useDraftState("cleanupRows", savedDraft.cleanupRows);
  const [invoiceNeeded, setInvoiceNeeded] = useDraftState("invoiceNeeded", false);
  const finalTotalLabel = invoiceNeeded ? "含稅總額" : "未稅總額";
  const [comparisonSafeMode, setComparisonSafeMode] = useDraftState("comparisonSafeMode", false);
  const [managementPercent, setManagementPercent] = useDraftState("managementPercent", "");
  const [showResult, setShowResult] = React.useState(false);
  const [auditRun, setAuditRun] = React.useState(false);
  const [auditKept, setAuditKept] = React.useState(new Set());
  const [copied, setCopied] = React.useState(false);
  const [pdfDownloading, setPdfDownloading] = React.useState(false);
  const [cabinetRows, setCabinetRows] = useDraftState("cabinetRows", []);
  const [woodRows, setWoodRows] = useDraftState("woodRows", []);
  const [plumbingExtras, setPlumbingExtras] = useDraftState("plumbingExtras", []);
  const [paintingExtras, setPaintingExtras] = useDraftState("paintingExtras", []);
  const [airConditioningRows, setAirConditioningRows] = useDraftState("airConditioningRows", []);
  const [masonryRows, setMasonryRows] = useDraftState("masonryRows", []);
  const [demolitionRows, setDemolitionRows] = useDraftState("demolitionRows", []);
  const [cleaningRows, setCleaningRows] = useDraftState("cleaningRows", []);

  const cabinetTypeMap = React.useMemo(() => Object.fromEntries(
    [...pricing.cabinetTypes, ...(pricing.legacyCabinetTypes || [])].map((item) => [item.id, item])
  ), []);
  const woodItemMap = React.useMemo(() => Object.fromEntries(pricing.woodworkItems.map((item) => [item.id, item])), []);
  const plumbingItemMap = React.useMemo(() => Object.fromEntries(pricing.plumbingExtraItems.map((item) => [item.id, item])), []);
  const paintingItemMap = React.useMemo(() => Object.fromEntries(pricing.paintingExtraItems.map((item) => [item.id, item])), []);
  const airConditioningItemMap = React.useMemo(() => Object.fromEntries(pricing.airConditioningItems.map((item) => [item.id, item])), []);
  const masonryItemMap = React.useMemo(() => Object.fromEntries(pricing.masonryItems.map((item) => [item.id, item])), []);
  const floorReference = pair(
    Math.min(...pricing.flooring.map((item) => Number(item.low || 0))),
    Math.max(...pricing.flooring.map((item) => Number(item.high || 0)))
  );

  const visibleCabinetRows = cabinetRows.filter((row) => selectedAreas.includes(row.area));

  const cabinetBaseTotals = visibleCabinetRows.map((row) => {
    const type = cabinetTypeMap[row.type] || pricing.cabinetTypes[0];
    const widthFeet = toFeet(row.widthCm);
    const billableQuantity = cabinetBillableQuantity(row);
    return {
      ...row,
      typeName: type.name,
      customText: editableText(row, row.name || itemDisplayName(type, "新增櫃體")),
      unit: editableUnit(row, "尺"),
      unitLow: Number(row.low || 0),
      unitHigh: Number(row.high || 0),
      widthFeet,
      billableQuantity,
      subtotal: enabledSubtotal(row, actualPricedPair(billableQuantity, row.actualUnitPrice), pair())
    };
  });
  const cabinetTotals = applyTradeMarkup(cabinetBaseTotals, "cabinet");

  const visibleWoodRows = woodRows.filter((row) => selectedAreas.includes(row.area));

  const woodBaseTotals = visibleWoodRows.map((row) => {
    const item = woodItemMap[row.itemId] || pricing.woodworkItems[0];
    return {
      ...row,
      item,
      customText: rowText(row, item),
      unit: editableUnit(row, item.unit),
      subtotal: enabledSubtotal(row, actualPricedPair(row.qty, row.actualUnitPrice), pair())
    };
  });
  const woodTotals = applyTradeMarkup(woodBaseTotals, "wood");

  const cabinetTotal = cabinetTotals.reduce((sum, row) => addPair(sum, row.subtotal), pair());
  const woodTotal = woodTotals.reduce((sum, row) => addPair(sum, row.subtotal), pair());
  const flooringBaseTotals = floorRows.map((row) => ({
    ...row,
    subtotal: enabledSubtotal(row, actualPricedPair(row.qty, row.actualUnitPrice), pair())
  }));
  const flooringTotals = applyTradeMarkup(flooringBaseTotals, "flooring");
  const flooringTotal = flooringTotals.reduce((sum, row) => addPair(sum, row.subtotal), pair());
  const plumbingExtraBaseTotals = plumbingExtras.map((row) => ({
    ...row,
    item: plumbingItemMap[row.itemId] || pricing.plumbingExtraItems[0],
    customText: rowText(row, plumbingItemMap[row.itemId] || pricing.plumbingExtraItems[0]),
    unit: editableUnit(row, (plumbingItemMap[row.itemId] || pricing.plumbingExtraItems[0]).unit),
    subtotal: enabledSubtotal(row, actualPricedPair(row.qty, row.actualUnitPrice), pair())
  }));
  const plumbingExtraTotals = applyTradeMarkup(plumbingExtraBaseTotals, "plumbing");
  const paintingExtraBaseTotals = paintingExtras.map(row => linkedPaintQuantity(row, woodRows)).map((row) => ({
    ...row,
    item: paintingItemMap[row.itemId] || pricing.paintingExtraItems[0],
    customText: rowText(row, paintingItemMap[row.itemId] || pricing.paintingExtraItems[0]),
    unit: editableUnit(row, (paintingItemMap[row.itemId] || pricing.paintingExtraItems[0]).unit),
    subtotal: enabledSubtotal(row, actualPricedPair(row.qty, row.actualUnitPrice), pair())
  }));
  const paintingExtraTotals = applyTradeMarkup(paintingExtraBaseTotals, "painting");
  const airConditioningBaseTotals = airConditioningRows.map((row) => ({
    ...row,
    item: airConditioningItemMap[row.itemId] || pricing.airConditioningItems[0],
    customText: rowText(row, airConditioningItemMap[row.itemId] || pricing.airConditioningItems[0]),
    unit: editableUnit(row, (airConditioningItemMap[row.itemId] || pricing.airConditioningItems[0]).unit),
    subtotal: enabledSubtotal(row, actualPricedPair(row.qty, row.actualUnitPrice), pair())
  }));
  const airConditioningTotals = applyTradeMarkup(airConditioningBaseTotals, "air");
  const masonryBaseTotals = masonryRows.map((row) => ({
    ...row,
    item: masonryItemMap[row.itemId] || pricing.masonryItems[0],
    customText: rowText(row, masonryItemMap[row.itemId] || pricing.masonryItems[0]),
    unit: editableUnit(row, (masonryItemMap[row.itemId] || pricing.masonryItems[0]).unit),
    subtotal: enabledSubtotal(row, actualPricedPair(row.qty, row.actualUnitPrice), pair())
  }));
  const masonryTotals = applyTradeMarkup(masonryBaseTotals, "masonry");
  const demolitionBaseTotals = demolitionRows.map(row => ({...row, subtotal: enabledSubtotal(row, actualPricedPair(row.qty, row.actualUnitPrice), pair())}));
  const demolitionTotals = applyTradeMarkup(demolitionBaseTotals, "demolition");
  const demolitionTotal = demolitionTotals.reduce((sum, row) => addPair(sum, row.subtotal), pair());
  const cleaningBaseTotals = cleaningRows.map(row => ({...row, subtotal: enabledSubtotal(row, actualPricedPair(row.qty, row.actualUnitPrice), pair())}));
  const cleaningTotals = applyTradeMarkup(cleaningBaseTotals, "cleaning");
  const cleaningTotal = cleaningTotals.reduce((sum, row) => addPair(sum, row.subtotal), pair());
  const plumbingExtraTotal = plumbingExtraTotals.reduce((sum, row) => addPair(sum, row.subtotal), pair());
  const paintingExtraTotal = paintingExtraTotals.reduce((sum, row) => addPair(sum, row.subtotal), pair());
  const airConditioningTotal = airConditioningTotals.reduce((sum, row) => addPair(sum, row.subtotal), pair());
  const masonryTotal = masonryTotals.reduce((sum, row) => addPair(sum, row.subtotal), pair());
  const protectionBaseTotals = protectionRows.map((row) => ({
    ...row,
    subtotal: enabledSubtotal(row, actualPricedPair(row.qty, row.actualUnitPrice), pair())
  }));
  const protectionTotals = applyTradeMarkup(protectionBaseTotals, "protection");
  const protectionTotal = protectionTotals.reduce((sum, row) => addPair(sum, row.subtotal), pair());
  const cleanupBaseTotals = cleanupRows.map((row) => ({
    ...row,
    subtotal: enabledSubtotal(row, actualPricedPair(row.qty, row.actualUnitPrice), pair())
  }));
  const cleanupTotals = applyTradeMarkup(cleanupBaseTotals, "cleanup");
  const cleanupTotal = cleanupTotals.reduce((sum, row) => addPair(sum, row.subtotal), pair());
  const plumbingTotal = plumbingExtraTotal;
  const paintingTotal = paintingExtraTotal;
  const grandTotal = [demolitionTotal, cleaningTotal, cabinetTotal, woodTotal, flooringTotal, masonryTotal, protectionTotal, cleanupTotal, plumbingTotal, paintingTotal, airConditioningTotal, customTotal].reduce(addPair, pair());
  const invoiceTotal = invoiceNeeded ? roundMoneyPair(grandTotal, 0.05) : pair();
  const managementRate = Number(managementPercent || 0) / 100;
  const managementTotal = managementRate > 0 ? roundMoneyPair(grandTotal, managementRate) : pair();
  const internalProfit = window.KaiwoProfit.calculateInternalProfit([
    ...[
      ["protection", "保護工程", protectionBaseTotals], ["wood", "木作工程", woodBaseTotals],
      ["cabinet", "櫃體工程", cabinetBaseTotals], ["plumbing", "水電工程", plumbingExtraBaseTotals],
      ["painting", "油漆工程", paintingExtraBaseTotals], ["flooring", "地板工程", flooringBaseTotals],
      ["masonry", "土水工程", masonryBaseTotals], ["air", "空調工程", airConditioningBaseTotals],
      ["demolition", "拆除工程", demolitionBaseTotals], ["cleanup", "清運廢棄物工程", cleanupBaseTotals],
      ["cleaning", "清潔工程", cleaningBaseTotals]
    ].map(([key, name, rows]) => {
      const marked = applyTradeMarkup(rows, key);
      const markupAdjustment = marked.reduce((sum, row) => sum + (row.automaticSubtotal === undefined ? 0 : row.subtotal.high - row.automaticSubtotal), 0);
      return {key, name, subtotal:rawTradeSubtotal(rows), markedSubtotal:rawTradeSubtotal(marked), markupAdjustment, percent:tradeMarkup[key]};
    }),
    ...customTotals.map(trade => ({key:`custom-${trade.id}`, name:trade.name || "自訂工程",
      subtotal:trade.baseSubtotal, markedSubtotal:trade.subtotal,
      markupAdjustment:trade.rows.reduce((sum, row) => sum + (row.automaticSubtotal === undefined ? 0 : row.subtotal.high - row.automaticSubtotal), 0),
      percent:tradeMarkup[`custom-${trade.id}`]}))
  ], managementTotal, vendorQuotes);
  const managementLabel = Number.isInteger(Number(managementPercent)) ? `監管費（${Number(managementPercent)}%）` : "監管費";
  const finalTotal = [grandTotal, invoiceTotal, managementTotal].reduce(addPair, pair());
  const customerContract = (now = new Date()) => buildContractDocument({
    total: previewNumber(contractTotalOverride) ?? Math.round(finalTotal.high), totalLabel: finalTotalLabel,
    stages: paymentStages, overrides: contractOverrides, includeSigning, includeRepresentative,
    customerName, customerPhone, contractorPhone: pricing.brand.phone, now
  });
  const contractPaymentNote = contract => contract.payments.length ? contractPaymentInstruction : "簽約訂金及各期工程款依雙方約定支付。";
  const contractCompletion = completionDate ? `預計完工日：${completionDate}` : "";
  const signingTextLines = signing => signing ? ["立約雙方簽署", "甲方｜屋主",
    ...signing.owner.map(([label,value]) => `${label}：${value || "________________"}`), "乙方｜承攬人",
    ...signing.contractor.map(([label,value]) => `${label}：${value || "________________"}`)] : [];
  const hasAmount = (range) => Number(range.low || 0) !== 0 || Number(range.high || 0) !== 0;

  const updateCabinet = (id, patch) => {
    setCabinetRows((rows) => rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));
    setShowResult(false);
  };

  const updateWood = (id, patch) => {
    const source = woodRows.find(row => row.id === id);
    if (source) setPaintingExtras(rows => rows.map(row => linkedPaintQuantity(row, [{...source, ...patch}])));
    setWoodRows((rows) => rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));
    setShowResult(false);
  };

  const updateFloor = (id, patch) => {
    setFloorRows((rows) => updateFloorRow(rows, id, patch));
    setShowResult(false);
  };

  const updateCleanup = (id, patch) => {
    setCleanupRows((rows) => rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));
    setShowResult(false);
  };

  const addCleanupItem = (area = selectedAreas[0] || "全室") => {
    const id = crypto.randomUUID();
    setCleanupRows((rows) => [...rows, { id, enabled: true, area, customText: "", note: "", qty: 1, unit: "式", actualUnitPrice: "" }]);
    focusNewItem(id);
    setShowResult(false);
  };

  const addFloor = (area = selectedAreas[0] || "全室") => {
    const id = crypto.randomUUID();
    setFloorRows((rows) => [...rows, {
      id, enabled: true, area, customText: "地板工程",
      qty: "", unit: "坪", actualUnitPrice: "", note: ""
    }]);
    focusNewItem(id);
    setShowResult(false);
  };

  const updateCabinetType = (id, typeId) => {
    const item = cabinetTypeMap[typeId] || pricing.cabinetTypes[0];
    updateCabinet(id, { type: typeId, low: item.low, high: item.high, fixed: "", customText: itemDisplayName(item), unit: "尺", actualUnitPrice: "" });
  };

  const updateWoodItem = (id, itemId) => {
    const item = woodItemMap[itemId] || pricing.woodworkItems[0];
    updateWood(id, { itemId, low: item.low, high: item.high, fixed: "", customText: itemDisplayName(item), unit: item.unit, actualUnitPrice: "" });
  };

  const updatePlumbingExtra = (id, patch) => {
    setPlumbingExtras((rows) => rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));
    setShowResult(false);
  };

  const updatePaintingExtra = (id, patch) => {
    setPaintingExtras((rows) => rows.map((row) => (row.id === id ? linkedPaintQuantity({ ...linkedPaintQuantity(row, woodRows), ...patch }, woodRows) : row)));
    setShowResult(false);
  };

  const updateAirConditioning = (id, patch) => {
    setAirConditioningRows((rows) => rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));
    setShowResult(false);
  };

  const updateMasonry = (id, patch) => {
    setMasonryRows((rows) => rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));
    setShowResult(false);
  };

  const updateDemolition = (id, patch) => {
    setDemolitionRows(rows => rows.map(row => row.id === id ? {...row, ...patch} : row));
    setShowResult(false);
  };

  const addDemolition = (area = selectedAreas[0] || "全室") => {
    ensureWholeArea(area);
    const id = crypto.randomUUID();
    setDemolitionRows(rows => [...rows, {id, enabled:true, area, customText:"", qty:1, unit:"式", actualUnitPrice:"", note:""}]);
    focusNewItem(id);
    setShowResult(false);
  };

  const updateCleaning = (id, patch) => {
    setCleaningRows(rows => rows.map(row => row.id === id ? {...row, ...patch} : row));
    setShowResult(false);
  };
  const addCleaning = (area = selectedAreas[0] || "全室") => {
    ensureWholeArea(area);
    const id = crypto.randomUUID();
    setCleaningRows(rows => [...rows, {id, enabled:true, area, customText:"", qty:1, unit:"式", actualUnitPrice:"", note:""}]);
    focusNewItem(id);
    setShowResult(false);
  };

  const updateProtection = (id, patch) => {
    setProtectionRows((rows) => updateProtectionRow(rows, id, patch));
    setShowResult(false);
  };

  const addProtection = (area = selectedAreas[0] || "") => {
    const id = crypto.randomUUID();
    setProtectionRows((rows) => [...rows, {
      id,
      enabled: true,
      area,
      customText: "保護工程",
      note: "",
      qty: 1,
      unit: "式",
      actualUnitPrice: ""
    }]);
    focusNewItem(id);
    setShowResult(false);
  };

  const updatePlumbingItem = (id, itemId) => {
    const item = plumbingItemMap[itemId] || pricing.plumbingExtraItems[0];
    updatePlumbingExtra(id, { itemId, low: item.low, high: item.high, fixed: "", customText: itemDisplayName(item), unit: item.unit, actualUnitPrice: "" });
  };

  const updatePaintingItem = (id, itemId) => {
    const item = paintingItemMap[itemId] || pricing.paintingExtraItems[0];
    updatePaintingExtra(id, { itemId, low: item.low, high: item.high, fixed: "", customText: itemDisplayName(item), unit: item.unit, actualUnitPrice: "" });
  };

  const updateAirConditioningItem = (id, itemId) => {
    const item = airConditioningItemMap[itemId] || pricing.airConditioningItems[0];
    updateAirConditioning(id, { itemId, low: item.low, high: item.high, fixed: "", customText: itemDisplayName(item), unit: item.unit, actualUnitPrice: "" });
  };

  const updateMasonryItem = (id, itemId) => {
    const item = masonryItemMap[itemId] || pricing.masonryItems[0];
    updateMasonry(id, { itemId, low: item.low, high: item.high, fixed: "", customText: itemDisplayName(item), unit: item.unit, actualUnitPrice: "" });
  };

  const addCabinet = (area = selectedAreas[0] || "客廳") => {
    ensureWholeArea(area);
    const item = cabinetTypeMap.tall || pricing.cabinetTypes[0];
    const id = crypto.randomUUID();
    setCabinetRows((rows) => [
      ...rows,
      { id, enabled: true, area, name: "新增櫃體", customText: itemDisplayName(item), note: "", type: "tall", widthCm: 120, qty: 1, unit: "尺", low: item.low, high: item.high, fixed: "", actualUnitPrice: "" }
    ]);
    focusNewItem(id);
    setShowResult(false);
  };

  const addDirectCabinetItem = (area = selectedAreas[0] || "客廳") => {
    ensureWholeArea(area);
    const id = crypto.randomUUID();
    setCabinetRows((rows) => [
      ...rows,
      { id, enabled: true, pricingMode: "direct", area, name: "新增單項", customText: "", note: "", type: "tall", widthCm: 0, qty: 1, unit: "式", low: 0, high: 0, fixed: "", actualUnitPrice: "" }
    ]);
    focusNewItem(id);
    setShowResult(false);
  };

  const addWood = (area = selectedAreas[0] || "全室") => {
    ensureWholeArea(area);
    const item = woodItemMap.flatCeiling || pricing.woodworkItems[0];
    const id = crypto.randomUUID();
    setWoodRows((rows) => [...rows, { id, enabled: true, area, itemId: item.id, customText: itemDisplayName(item), note: "", qty: 1, unit: item.unit, low: item.low, high: item.high, fixed: "", actualUnitPrice: "" }]);
    focusNewItem(id);
    setShowResult(false);
  };

  const addDirectWoodItem = (area = selectedAreas[0] || "全室") => {
    ensureWholeArea(area);
    const id = crypto.randomUUID();
    setWoodRows((rows) => [...rows, { id, enabled: true, pricingMode: "direct", area, itemId: pricing.woodworkItems[0].id, customText: "", note: "", qty: 1, unit: "式", low: 0, high: 0, fixed: "", actualUnitPrice: "" }]);
    focusNewItem(id);
    setShowResult(false);
  };

  const addPlumbingExtra = (area = selectedAreas[0] || "客廳") => {
    const item = pricing.plumbingExtraItems[0];
    const id = crypto.randomUUID();
    setPlumbingExtras((rows) => [...rows, { id, enabled: true, area, itemId: item.id, customText: itemDisplayName(item), note: "", qty: 1, unit: item.unit, low: item.low, high: item.high, fixed: "", actualUnitPrice: "" }]);
    focusNewItem(id);
    setShowResult(false);
  };

  const addDirectPlumbingItem = () => {
    const id = crypto.randomUUID();
    setPlumbingExtras((rows) => [...rows, { id, enabled: true, pricingMode: "direct", area: selectedAreas[0] || "客廳", itemId: pricing.plumbingExtraItems[0].id, customText: "", note: "", qty: 1, unit: "式", low: 0, high: 0, fixed: "", actualUnitPrice: "" }]);
    focusNewItem(id);
    setShowResult(false);
  };

  const addPaintingExtra = (area = selectedAreas[0] || "客廳") => {
    const item = pricing.paintingExtraItems[0];
    const id = crypto.randomUUID();
    setPaintingExtras((rows) => [...rows, { id, enabled: true, area, itemId: item.id, customText: itemDisplayName(item), note: "", qty: 1, unit: item.unit, low: item.low, high: item.high, fixed: "", actualUnitPrice: "" }]);
    focusNewItem(id);
    setShowResult(false);
  };

  const addDirectPaintingItem = () => {
    const id = crypto.randomUUID();
    setPaintingExtras((rows) => [...rows, { id, enabled: true, pricingMode: "direct", area: selectedAreas[0] || "客廳", itemId: pricing.paintingExtraItems[0].id, customText: "", note: "", qty: 1, unit: "式", low: 0, high: 0, fixed: "", actualUnitPrice: "" }]);
    focusNewItem(id);
    setShowResult(false);
  };

  const addAirConditioning = (area = selectedAreas[0] || "客廳") => {
    const item = pricing.airConditioningItems[0];
    const id = crypto.randomUUID();
    setAirConditioningRows((rows) => [...rows, { id, enabled: true, area, itemId: item.id, customText: itemDisplayName(item), note: "", qty: 1, unit: item.unit, low: item.low, high: item.high, fixed: "", actualUnitPrice: "" }]);
    focusNewItem(id);
    setShowResult(false);
  };

  const addDirectAirConditioningItem = () => {
    const id = crypto.randomUUID();
    setAirConditioningRows((rows) => [...rows, { id, enabled: true, pricingMode: "direct", area: selectedAreas[0] || "客廳", itemId: pricing.airConditioningItems[0].id, customText: "", note: "", qty: 1, unit: "式", low: 0, high: 0, fixed: "", actualUnitPrice: "" }]);
    focusNewItem(id);
    setShowResult(false);
  };

  const addMasonry = (area = selectedAreas[0] || "廁所／浴室") => {
    const item = pricing.masonryItems[0];
    const id = crypto.randomUUID();
    setMasonryRows((rows) => [...rows, { id, enabled: true, area, itemId: item.id, customText: itemDisplayName(item), note: "", qty: 1, unit: item.unit, low: item.low, high: item.high, fixed: "", actualUnitPrice: "" }]);
    focusNewItem(id);
    setShowResult(false);
  };

  const addDirectMasonryItem = () => {
    const id = crypto.randomUUID();
    setMasonryRows((rows) => [...rows, { id, enabled: true, pricingMode: "direct", area: selectedAreas[0] || "廁所／浴室", itemId: pricing.masonryItems[0].id, customText: "", note: "", qty: 1, unit: "式", low: 0, high: 0, fixed: "", actualUnitPrice: "" }]);
    focusNewItem(id);
    setShowResult(false);
  };

  const quickAddTrades = [
    ["清潔工程", "清潔工程"],
    ["拆除工程", "拆除工程"],
    ["櫃體工程估價", "櫃體工程"], ["木作工程估價", "木作工程"], ["地板工程", "地板工程"],
    ["土水工程估價", "土水工程"], ["保護工程", "保護工程"], ["清運廢棄物工程", "廢棄物清運"],
    ["水電工程估價", "水電工程"], ["油漆工程估價", "油漆工程"], ["空調工程估價", "空調工程"],
    ["自訂工程", "自訂工程"]
  ];
  const addQuickTradeItem = () => {
    const area = quickAddArea === "全室" || selectedAreas.includes(quickAddArea) ? quickAddArea : selectedAreas[0] || "全室";
    setShowResult(false);
    switch (activeSection) {
      case "清潔工程": return addCleaning(area);
      case "拆除工程": return addDemolition(area);
      case "櫃體工程估價": return addCabinet(area);
      case "木作工程估價": return addWood(area);
      case "地板工程": return addFloor(area);
      case "土水工程估價": return addMasonry(area);
      case "保護工程": return addProtection(area);
      case "清運廢棄物工程": return addCleanupItem(area);
      case "水電工程估價": return addPlumbingExtra(area);
      case "油漆工程估價": return addPaintingExtra(area);
      case "空調工程估價": return addAirConditioning(area);
      case "自訂工程": {
        const rowId = crypto.randomUUID();
        const row = {id: rowId, enabled: true, name: "", area, qty: 1, unit: "式", price: "", note: ""};
        setCustomTrades((trades) => trades.length
          ? trades.map((trade, index) => index === 0 ? {...trade, rows: [...trade.rows, row]} : trade)
          : [{id: crypto.randomUUID(), name: "自訂工程", rows: [row]}]);
        focusNewItem(rowId);
        return;
      }
      default: return;
    }
  };

  const toggleArea = (area) => {
    setSelectedAreas((areas) => (areas.includes(area) ? areas.filter((item) => item !== area) : [...areas, area]));
    setShowResult(false);
  };

  const estimateNoteLines = [
    ...enabledRows(customTrades).flatMap((trade) => enabledRows(trade.rows).map((row) => cleanNote(row.note) ? `- ${trade.name.trim() || "自訂工程"}｜${row.area || "全室"}｜${row.name.trim() || "未命名項目"}：${cleanNote(row.note)}` : "")),
    ...enabledRows(cabinetTotals).map((row) => cleanNote(row.note) ? `- 櫃體工程｜${row.area}｜${row.customText}：${cleanNote(row.note)}` : ""),
    ...enabledRows(woodTotals).map((row) => cleanNote(row.note) ? `- 木作工程｜${row.area}｜${row.customText}：${cleanNote(row.note)}` : ""),
    ...enabledRows(flooringTotals).map((row) => hasAmount(row.subtotal) && cleanNote(row.note) ? `- 地板工程｜${row.area}｜${row.customText}：${cleanNote(row.note)}` : ""),
    ...enabledRows(masonryTotals).map((row) => hasAmount(row.subtotal) && cleanNote(row.note) ? `- 土水工程｜${row.area}｜${row.customText}：${cleanNote(row.note)}` : ""),
    ...enabledRows(protectionTotals).map((row) => hasAmount(row.subtotal) && cleanNote(row.note) ? `- 保護工程｜${row.area || "未填區域"}｜${row.customText || "保護工程"}：${cleanNote(row.note)}` : ""),
    ...enabledRows(cleanupTotals).map((row) => hasAmount(row.subtotal) && cleanNote(row.note) ? `- 清運廢棄物工程｜${row.area}｜${row.customText || "清運廢棄物工程"}：${cleanNote(row.note)}` : ""),
    ...enabledRows(plumbingExtraTotals).map((row) => hasAmount(row.subtotal) && cleanNote(row.note) ? `- 水電工程｜${row.area}｜${row.customText}：${cleanNote(row.note)}` : ""),
    ...enabledRows(paintingExtraTotals).map((row) => hasAmount(row.subtotal) && cleanNote(row.note) ? `- 油漆工程｜${row.area}｜${row.customText}：${cleanNote(row.note)}` : ""),
    ...enabledRows(airConditioningTotals).map((row) => hasAmount(row.subtotal) && cleanNote(row.note) ? `- 空調工程｜${row.area}｜${row.customText}：${cleanNote(row.note)}` : "")
  ].filter(Boolean);
  const estimateNoteText = estimateNoteLines.join("\n");
  const buildSummaryText = () => {
    const contract = customerContract();
    const lines = [
      summaryTitle,
      `${pricing.brand.name}｜${pricing.brand.positioning}`,
      ...basicInfo.map(([label, value]) => `${label}：${value}`),
      ``,
      `估價區域：${selectedAreas.join("、") || "未選擇"}`,
      ``,
      ...estimateTradeGroups.flatMap(group => [
        `${group.trade}：NT$ ${moneyRange(group.subtotal)}`,
        ...group.areas.flatMap(area => area.rows.map(row => `  - ${formatNumberedEstimateItem(area, row)} × ${row.qty}${row.unit} × ${row.unitPrice}：NT$ ${moneyRange(row.subtotal)}`))
      ]),
      ...(estimateNoteText ? [`項目備註：`, estimateNoteText, ``] : []),
      `稅前工程總額：NT$ ${moneyRange(grandTotal)}`,
      ...(managementRate > 0 ? [`${managementLabel}：NT$ ${moneyRange(managementTotal)}`] : []),
      ...(invoiceNeeded ? [`發票稅金（5%）：NT$ ${moneyRange(invoiceTotal)}`] : []),
      `${finalTotalLabel}：NT$ ${moneyRange(finalTotal)}`,
      `估價條款與說明`,
      ...contract.clauses,
      `款項期別`,
      ...contract.payments.map(row => row.join("｜")),
      contractPaymentNote(contract),
      ...(contractCompletion ? [contractCompletion] : []),
      ...signingTextLines(contract.signing),
      ``,
      `免責說明：此為線上初估金額，實際報價仍需依現場丈量、材質選擇、施工條件與圖面內容為準。`,
      `日期：${contract.date}`
    ];
    return lines.join("\n");
  };

  const rawEstimateRows = [
    ...customTotals.flatMap((trade) => trade.rows.map((row) => ({id:row.id, tradeKey:`custom-${trade.id}`, enabled: row.enabled, trade: trade.name.trim() || "自訂工程", area: row.area || "全室", name: row.name.trim() || "未命名項目", note: row.note || "", qty: row.qty, unit: row.unit, unitPriceValue: row.price, unitPrice: actualUnitPriceText(row.price), subtotal: row.subtotal}))),
    ...cabinetTotals.map((row) => ({
      id: row.id,
      enabled: row.enabled,
      trade: "櫃體工程",
      outputLengthMode: row.lengthMode,
      unitPriceValue: row.actualUnitPrice,
      area: row.area,
      name: row.customText,
      note: row.note || "",
      qty: formatCabinetRowQuantity(row),
      unit: row.unit,
      unitPrice: actualUnitPriceText(row.actualUnitPrice),
      subtotal: row.subtotal
    })),
    ...woodTotals.map((row) => ({
      id: row.id,
      enabled: row.enabled,
      trade: "木作工程",
      outputLengthMode: row.lengthMode,
      unitPriceValue: row.actualUnitPrice,
      area: row.area,
      name: row.customText,
      note: row.note || "",
      qty: row.qty,
      unit: row.unit,
      unitPrice: actualUnitPriceText(row.actualUnitPrice),
      subtotal: row.subtotal
    })),
    ...flooringTotals.filter((row) => isPricedItem(row.qty, row.actualUnitPrice)).map((row) => ({
      id: row.id,
      enabled: row.enabled,
      trade: "地板工程",
      area: row.area,
      name: row.customText,
      note: row.note || "",
      qty: row.qty,
      unit: row.unit,
      unitPrice: actualUnitPriceText(row.actualUnitPrice),
      subtotal: row.subtotal
    })),
    ...cleaningTotals.filter(row => isPricedItem(row.qty, row.actualUnitPrice)).map(row => ({
      id:row.id, enabled:row.enabled, trade:"清潔工程", area:row.area, name:row.customText,
      note:row.note || "", qty:row.qty, unit:row.unit,
      unitPrice:actualUnitPriceText(row.actualUnitPrice), subtotal:row.subtotal
    })),
    ...demolitionTotals.filter(row => isPricedItem(row.qty, row.actualUnitPrice)).map(row => ({
      id:row.id, enabled:row.enabled, trade:"拆除工程", area:row.area, name:row.customText,
      note:row.note || "", qty:row.qty, unit:row.unit,
      unitPrice:actualUnitPriceText(row.actualUnitPrice), subtotal:row.subtotal
    })),
    ...masonryTotals.filter((row) => isPricedItem(row.qty, row.actualUnitPrice)).map((row) => ({
      id: row.id,
      enabled: row.enabled,
      trade: "土水工程",
      area: row.area,
      name: row.customText,
      note: row.note || "",
      qty: row.qty,
      unit: row.unit,
      unitPrice: actualUnitPriceText(row.actualUnitPrice),
      subtotal: row.subtotal
    })),
    ...protectionTotals.filter((row) => isPricedItem(row.qty, row.actualUnitPrice)).map((row) => ({
      id: row.id,
      enabled: row.enabled,
      trade: "保護工程",
      area: row.area || "未填區域",
      name: row.customText || "保護工程",
      note: row.note || "",
      qty: row.qty,
      unit: row.unit,
      unitPrice: actualUnitPriceText(row.actualUnitPrice),
      subtotal: row.subtotal
    })),
    ...cleanupTotals.filter((row) => isPricedItem(row.qty, row.actualUnitPrice)).map((row) => ({
      id: row.id,
      enabled: row.enabled,
      trade: "清運廢棄物工程",
      area: row.area,
      name: row.customText || "清運廢棄物工程",
      note: row.note || "",
      qty: row.qty,
      unit: row.unit,
      unitPrice: actualUnitPriceText(row.actualUnitPrice),
      subtotal: row.subtotal
    })),
    ...plumbingExtraTotals.filter((row) => isPricedItem(row.qty, row.actualUnitPrice)).map((row) => ({
      id: row.id,
      enabled: row.enabled,
      trade: "水電工程",
      area: row.area,
      name: row.customText,
      note: row.note || "",
      qty: row.qty,
      unit: row.unit,
      unitPrice: actualUnitPriceText(row.actualUnitPrice),
      subtotal: row.subtotal
    })),
    ...paintingExtraTotals.filter((row) => isPricedItem(row.qty, row.actualUnitPrice)).map((row) => ({
      id: row.id,
      enabled: row.enabled,
      trade: "油漆工程",
      outputLengthMode: row.lengthMode,
      unitPriceValue: row.actualUnitPrice,
      area: row.area,
      name: row.customText,
      note: row.note || "",
      qty: row.qty,
      unit: row.unit,
      unitPrice: actualUnitPriceText(row.actualUnitPrice),
      subtotal: row.subtotal
    })),
    ...airConditioningTotals.filter((row) => isPricedItem(row.qty, row.actualUnitPrice)).map((row) => ({
      id: row.id,
      enabled: row.enabled,
      trade: "空調工程",
      area: row.area,
      name: row.customText,
      note: row.note || "",
      qty: row.qty,
      unit: row.unit,
      unitPrice: actualUnitPriceText(row.actualUnitPrice),
      subtotal: row.subtotal
    }))
  ].filter(isItemEnabled).filter((row) => hasAmount(row.subtotal));
  const estimateRows = rawEstimateRows.map((row) => toComparisonSafeRow(row, comparisonSafeMode, `NT$ ${moneyRange(row.subtotal)}`));
  const exportInquiry = async (format, tradeName, rows, getName = row => row.customText, getQuantity) => {
    const cells = inquiryCells(inquiryItems(rows, getName, getQuantity), selectedAreas);
    const title = inquiryTitle({date: new Date(), location: projectLocation, projectName, tradeName});
    const filename = `${title.replace(/[\\/:*?"<>|\x00-\x1f]/g, "_").slice(0, 140)}.${format.toLowerCase()}`;
    try {
      if (format === "PDF") {
        if (document.fonts?.ready) await document.fonts.ready;
        inquiryPdf(title, cells, window.jspdf.jsPDF).save(filename);
        return;
      }
      const data = await inquiryOds(title, cells, window.JSZip);
      const url = URL.createObjectURL(new Blob([data], {type: "application/vnd.oasis.opendocument.spreadsheet"}));
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      console.error("Inquiry export failed", error);
      window.alert("詢價表匯出失敗，請重新整理後再試一次。");
    }
  };

  const editorAreaRows = (key, rows) => tradeAreas(key, rows).flatMap(area => rows.filter(row => row.area === area));
  const editorGroups = [
    ["保護工程", protectionTotals], ["木作工程", editorAreaRows("wood", woodTotals)],
    ["櫃體工程", editorAreaRows("cabinet", cabinetTotals)], ["水電工程", plumbingExtraTotals],
    ["油漆工程", paintingExtraTotals], ["地板工程", flooringTotals], ["土水工程", masonryTotals],
    ["空調工程", airConditioningTotals], ["拆除工程", demolitionTotals], ["清運廢棄物工程", cleanupTotals],
    ["清潔工程", cleaningTotals]
  ].map(([trade, rows]) => ({key:trade, trade, rows}));
  editorGroups.push(...customTotals.map(trade => ({key:`custom-${trade.id}`, trade:trade.name.trim() || "自訂工程", rows:trade.rows})));
  const orderedEstimateGroups = groupEstimateRowsByEditorOrder(estimateRows, editorGroups);
  const estimateTradeGroups = numberEstimateAreas(orderedEstimateGroups, tradeSpaceOrders);
  const spaceRows = {
    "保護工程":protectionTotals, "木作工程":woodTotals, "櫃體工程":cabinetTotals,
    "水電工程":plumbingExtraTotals, "油漆工程":paintingExtraTotals, "地板工程":flooringTotals,
    "土水工程":masonryTotals, "空調工程":airConditioningTotals, "拆除工程":demolitionTotals,
    "清運廢棄物工程":cleanupTotals, "清潔工程":cleaningTotals,
    ...Object.fromEntries(customTotals.map(trade => [`custom-${trade.id}`, trade.rows]))
  };
  const tradeSpaces = Object.fromEntries(Object.entries(spaceRows).map(([key, rows]) => {
    const areas = key === "木作工程" ? tradeAreas("wood", rows) :
      key === "櫃體工程" ? tradeAreas("cabinet", rows) : selectedAreas;
    return [key, [...new Set([...areas, ...rows.map(row => String(row.area || "").trim()).filter(Boolean)])]];
  }));
  const auditRows = Object.entries(spaceRows).flatMap(([key, rows]) => {
    const custom = customTotals.find(trade => `custom-${trade.id}` === key);
    return rows.map((row, index) => ({
      id:row.id, tradeKey:key, trade:custom ? custom.name || "自訂工程" : key,
      area:row.area || "未填區域", name:row.customText ?? row.name ?? "",
      qty:row.billableQuantity ?? row.qty, unit:row.unit,
      price:row.actualUnitPrice ?? row.price, subtotal:row.subtotal,
      enabled:row.enabled, position:index + 1
    }));
  });
  const auditIssues = auditRun ? [...auditEstimate(auditRows), ...auditNumberOrder(estimateTradeGroups)] : [];
  const auditKey = issue => JSON.stringify([issue.kind, issue.trade, issue.area,
    issue.rows.map(row => [row.tradeKey, row.id, row.name, row.qty, row.unit, row.price])]);
  const auditLabels = {duplicate:"重複項目", similar:"疑似重複", missing:"資料未填完整", amount:"金額異常", number:"編號順序異常"};
  const goToAuditRow = row => {
    const section = row.tradeKey.startsWith("custom-") ? "自訂工程" :
      workSections.find(title => title.replace(/估價$/, "") === row.tradeKey);
    if (!section) return;
    setActiveSection(section);
    window.setTimeout(() => {
      const target = [...document.querySelectorAll("[data-estimate-item-id]")]
        .find(element => element.dataset.estimateItemId === String(row.id) && !element.closest("[hidden]"));
      target?.scrollIntoView({behavior:"smooth", block:"center"});
      target?.querySelector("input, textarea, select")?.focus({preventScroll:true});
    }, 100);
  };
  const disableAuditRow = row => {
    if (!window.confirm(`確定停用「${row.name}」？停用後不列入估價及利潤。`)) return;
    const updates = {"保護工程":updateProtection, "木作工程":updateWood, "櫃體工程":updateCabinet,
      "水電工程":updatePlumbingExtra, "油漆工程":updatePaintingExtra, "地板工程":updateFloor,
      "土水工程":updateMasonry, "空調工程":updateAirConditioning, "拆除工程":updateDemolition,
      "清運廢棄物工程":updateCleanup, "清潔工程":updateCleaning};
    if (row.tradeKey.startsWith("custom-")) {
      updateCustomRows(row.tradeKey.slice(7), rows => rows.map(item => item.id === row.id ? {...item, enabled:false} : item));
    } else {
      updates[row.tradeKey]?.(row.id, {enabled:false});
    }
  };
  const summaryText = buildSummaryText();
  const totalRows = [
    ["稅前工程總額", grandTotal],
    ...(managementRate > 0 ? [[managementLabel, managementTotal]] : []),
    ...(invoiceNeeded ? [["發票稅金（5%）", invoiceTotal]] : [])
  ];

  const copySummary = async () => {
    await navigator.clipboard.writeText(summaryText);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const xmlEscape = (value) => String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

  const odsCell = (cell) => {
    const normalized = cell && typeof cell === "object" && !Array.isArray(cell)
      ? cell
      : { value: cell };
    const styleAttr = normalized.style ? ` table:style-name="${normalized.style}"` : "";
    const span = Number(normalized.span || 1);
    const spanAttr = span > 1 ? ` table:number-columns-spanned="${span}"` : "";
    const coveredCells = span > 1
      ? Array.from({ length: span - 1 }, () => "<table:covered-table-cell/>").join("")
      : "";
    return `<table:table-cell office:value-type="string"${styleAttr}${spanAttr}><text:p>${xmlEscape(normalized.value)}</text:p></table:table-cell>${coveredCells}`;
  };

  const odsRow = (values, style = "") => (
    `<table:table-row>${values.map((value) => odsCell(
      value && typeof value === "object" && !Array.isArray(value)
        ? { style, ...value }
        : { value, style }
    )).join("")}</table:table-row>`
  );

  const odsCellsRow = (cells) => `<table:table-row>${cells.map(odsCell).join("")}</table:table-row>`;

  const downloadOds = async () => {
    if (!window.JSZip) {
      alert("ODS 產生器尚未載入，請確認網路連線後重新整理頁面。");
      return;
    }

    const now = new Date();
    const contract = customerContract(now);
    const today = contract.date;
    const tableRows = [
      odsCellsRow([{ value: formalTitle, span: 6, style: "title" }]),
      ...buildEstimateHeaderRows(basicInfo, today).map(row => odsCellsRow(row.map((value, index) =>
        index % 2 ? {value, span: row.length === 2 ? 5 : 2, style: "meta"} : {value, style: "metaLabel"}))),
      odsRow(["", "", "", "", "", ""], "spacer"),
      odsCellsRow([
        { value: estimateDetailHeaders[0], style: "head" },
        { value: estimateDetailHeaders[1], style: "headCenter" },
        { value: estimateDetailHeaders[2], style: "headCenter" },
        { value: estimateDetailHeaders[3], style: "headAmount" },
        { value: estimateDetailHeaders[4], style: "headAmount" },
        { value: estimateDetailHeaders[5], style: "head" }
      ])
    ];

    estimateTradeGroups.forEach((tradeGroup) => {
      tableRows.push(odsCellsRow([{ value: tradeGroup.trade, span: 6, style: "section" }]));
      tradeGroup.areas.forEach((areaGroup) => {
        areaGroup.rows.forEach((row) => {
          const item = { ...row, name: formatNumberedEstimateItem(areaGroup, row) };
          const cells = toEstimateDetailCells(item, `NT$ ${moneyRange(row.subtotal)}`);
          tableRows.push(odsCellsRow([
            { value: cells[0], style: "bodyItem" },
            { value: cells[1], style: "bodyCenter" },
            { value: cells[2], style: "bodyCenter" },
            { value: cells[3], style: "bodyAmount" },
            { value: cells[4], style: "bodyAmountStrong" },
            { value: cells[5], style: "note" }
          ]));
        });
      });
      tableRows.push(odsCellsRow([
        { value: `${tradeGroup.trade} 小計`, span: 4, style: "tradeSubtotalLabel" },
        { value: `NT$ ${moneyRange(tradeGroup.subtotal)}`, style: "tradeSubtotalAmount" },
        { value: "", style: "tradeSubtotal" }
      ]));
      tableRows.push(odsRow(["", "", "", "", "", ""], "spacer"));
    });

    totalRows.forEach(([label, total]) => {
      tableRows.push(odsCellsRow([
        { value: label, span: 4, style: "totalLabel" },
        { value: `NT$ ${moneyRange(total)}`, style: "totalAmount" },
        { value: "", style: "total" }
      ]));
    });
    tableRows.push(odsCellsRow([
      { value: finalTotalLabel, span: 4, style: "grandLabel" },
      { value: `NT$ ${moneyRange(finalTotal)}`, style: "grandAmount" },
      { value: "", style: "grand" }
    ]));
    tableRows.push(odsRow(["", "", "", "", "", ""], "spacer"));
    const addNote = value => tableRows.push(odsRow([{value, span:6, style:"note"}]));
    ["估價條款與說明", ...contract.clauses, "款項期別"].forEach(addNote);
    if (contract.payments.length) [contractPaymentHeaders, ...contract.payments].forEach((row,i) =>
      tableRows.push(odsCellsRow(row.map((value,index) => ({value, span:index === 1 ? 3 : 1, style:i === 0 ? "head" : "meta"})))));
    [contractPaymentNote(contract), ...(contractCompletion ? [contractCompletion] : []), ...signingTextLines(contract.signing)].forEach(addNote);
    tableRows.push(odsCellsRow([{value:`日期：${contract.date}`, span:6, style:"metaRight"}]));

    const contentXml = `<?xml version="1.0" encoding="UTF-8"?>
<office:document-content
  xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0"
  xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0"
  xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0"
  xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0"
  xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0"
  office:version="1.2">
  <office:automatic-styles>
    <style:style style:name="colItem" style:family="table-column"><style:table-column-properties style:column-width="${estimateOdsColumnWidths[0]}"/></style:style>
    <style:style style:name="colQty" style:family="table-column"><style:table-column-properties style:column-width="${estimateOdsColumnWidths[1]}"/></style:style>
    <style:style style:name="colUnit" style:family="table-column"><style:table-column-properties style:column-width="${estimateOdsColumnWidths[2]}"/></style:style>
    <style:style style:name="colUnitPrice" style:family="table-column"><style:table-column-properties style:column-width="${estimateOdsColumnWidths[3]}"/></style:style>
    <style:style style:name="colTotal" style:family="table-column"><style:table-column-properties style:column-width="${estimateOdsColumnWidths[4]}"/></style:style>
    <style:style style:name="colNote" style:family="table-column"><style:table-column-properties style:column-width="${estimateOdsColumnWidths[5]}"/></style:style>
    <style:style style:name="title" style:family="table-cell"><style:table-cell-properties fo:border-bottom="1.5pt solid #3F3F3F" fo:padding="0.2cm"/><style:paragraph-properties fo:text-align="center"/><style:text-properties fo:font-size="20pt" fo:font-weight="bold" fo:color="#171717"/></style:style>
    <style:style style:name="meta" style:family="table-cell"><style:table-cell-properties fo:border="0.5pt solid #BDBDBD" fo:padding="0.08cm"/><style:text-properties fo:font-size="9.5pt" fo:color="#252525"/></style:style>
    <style:style style:name="metaLabel" style:family="table-cell"><style:table-cell-properties fo:background-color="#E4E4E4" fo:border="0.5pt solid #BDBDBD" fo:padding="0.08cm"/><style:text-properties fo:font-size="9.5pt" fo:font-weight="bold" fo:color="#222222"/></style:style>
    <style:style style:name="metaRight" style:family="table-cell"><style:paragraph-properties fo:text-align="end"/></style:style>
    <style:style style:name="head" style:family="table-cell"><style:table-cell-properties fo:background-color="#3F3F3F" fo:border="0.5pt solid #3F3F3F" fo:padding="0.09cm"/><style:text-properties fo:font-size="9.5pt" fo:font-weight="bold" fo:color="#FFFFFF"/></style:style>
    <style:style style:name="headCenter" style:family="table-cell"><style:table-cell-properties fo:background-color="#3F3F3F" fo:border="0.5pt solid #3F3F3F" fo:padding="0.09cm"/><style:paragraph-properties fo:text-align="center"/><style:text-properties fo:font-size="9.5pt" fo:font-weight="bold" fo:color="#FFFFFF"/></style:style>
    <style:style style:name="headAmount" style:family="table-cell"><style:table-cell-properties fo:background-color="#3F3F3F" fo:border="0.5pt solid #3F3F3F" fo:padding="0.09cm"/><style:paragraph-properties fo:text-align="end"/><style:text-properties fo:font-size="9.5pt" fo:font-weight="bold" fo:color="#FFFFFF"/></style:style>
    <style:style style:name="section" style:family="table-cell"><style:table-cell-properties fo:background-color="#D4D4D4" fo:border="0.5pt solid #A8A8A8" fo:padding="0.09cm"/><style:text-properties fo:font-size="10.5pt" fo:font-weight="bold" fo:color="#111111"/></style:style>
    <style:style style:name="body" style:family="table-cell"><style:table-cell-properties fo:border="0.5pt solid #B8B8B8" fo:padding="0.07cm"/><style:text-properties fo:font-size="9.3pt" fo:color="#252525"/></style:style>
    <style:style style:name="bodyItem" style:family="table-cell"><style:table-cell-properties fo:border="0.5pt solid #B8B8B8" fo:padding="0.07cm"/><style:text-properties fo:font-size="9.3pt" fo:color="#252525"/></style:style>
    <style:style style:name="bodyCenter" style:family="table-cell"><style:table-cell-properties fo:border="0.5pt solid #B8B8B8" fo:padding="0.07cm"/><style:paragraph-properties fo:text-align="center"/><style:text-properties fo:font-size="9.3pt" fo:color="#252525"/></style:style>
    <style:style style:name="bodyAmount" style:family="table-cell"><style:table-cell-properties fo:border="0.5pt solid #B8B8B8" fo:padding="0.07cm"/><style:paragraph-properties fo:text-align="end"/><style:text-properties fo:font-size="9.3pt" fo:color="#252525"/></style:style>
    <style:style style:name="bodyAmountStrong" style:family="table-cell"><style:table-cell-properties fo:border="0.5pt solid #B8B8B8" fo:padding="0.07cm"/><style:paragraph-properties fo:text-align="end"/><style:text-properties fo:font-size="9.3pt" fo:font-weight="bold" fo:color="#252525"/></style:style>
    <style:style style:name="tradeSubtotal" style:family="table-cell"><style:table-cell-properties fo:background-color="#EDEDED" fo:border="0.5pt solid #A8A8A8" fo:padding="0.08cm"/></style:style>
    <style:style style:name="tradeSubtotalLabel" style:family="table-cell"><style:table-cell-properties fo:background-color="#EDEDED" fo:border="0.5pt solid #A8A8A8" fo:padding="0.08cm"/><style:paragraph-properties fo:text-align="end"/><style:text-properties fo:font-size="9.8pt" fo:font-weight="bold" fo:color="#111111"/></style:style>
    <style:style style:name="tradeSubtotalAmount" style:family="table-cell"><style:table-cell-properties fo:background-color="#EDEDED" fo:border="0.5pt solid #A8A8A8" fo:padding="0.08cm"/><style:paragraph-properties fo:text-align="end"/><style:text-properties fo:font-size="9.8pt" fo:font-weight="bold" fo:color="#111111"/></style:style>
    <style:style style:name="total" style:family="table-cell"><style:table-cell-properties fo:border="0.5pt solid #777777" fo:padding="0.08cm"/></style:style>
    <style:style style:name="totalLabel" style:family="table-cell"><style:table-cell-properties fo:border="0.5pt solid #777777" fo:padding="0.08cm"/><style:paragraph-properties fo:text-align="end"/><style:text-properties fo:font-size="9.8pt" fo:font-weight="bold" fo:color="#252525"/></style:style>
    <style:style style:name="totalAmount" style:family="table-cell"><style:table-cell-properties fo:border="0.5pt solid #777777" fo:padding="0.08cm"/><style:paragraph-properties fo:text-align="end"/><style:text-properties fo:font-size="9.8pt" fo:font-weight="bold" fo:color="#252525"/></style:style>
    <style:style style:name="grand" style:family="table-cell"><style:table-cell-properties fo:background-color="#2F2F2F" fo:border="0.5pt solid #2F2F2F" fo:padding="0.11cm"/></style:style>
    <style:style style:name="grandLabel" style:family="table-cell"><style:table-cell-properties fo:background-color="#2F2F2F" fo:border="0.5pt solid #2F2F2F" fo:padding="0.11cm"/><style:paragraph-properties fo:text-align="end"/><style:text-properties fo:font-size="11.5pt" fo:font-weight="bold" fo:color="#FFFFFF"/></style:style>
    <style:style style:name="grandAmount" style:family="table-cell"><style:table-cell-properties fo:background-color="#2F2F2F" fo:border="0.5pt solid #2F2F2F" fo:padding="0.11cm"/><style:paragraph-properties fo:text-align="end"/><style:text-properties fo:font-size="11.5pt" fo:font-weight="bold" fo:color="#FFFFFF"/></style:style>
    <style:style style:name="note" style:family="table-cell"><style:table-cell-properties fo:border="0.5pt solid #B8B8B8" fo:padding="0.06cm"/><style:text-properties fo:font-size="8.5pt" fo:color="#555555"/></style:style>
    <style:style style:name="spacer" style:family="table-cell"><style:table-cell-properties fo:padding="0.02cm"/></style:style>
  </office:automatic-styles>
  <office:body>
    <office:spreadsheet>
      <table:table table:name="工程估價單">
        <table:table-column table:style-name="colItem"/>
        <table:table-column table:style-name="colQty"/>
        <table:table-column table:style-name="colUnit"/>
        <table:table-column table:style-name="colUnitPrice"/>
        <table:table-column table:style-name="colTotal"/>
        <table:table-column table:style-name="colNote"/>
        ${tableRows.join("\n")}
      </table:table>
    </office:spreadsheet>
  </office:body>
</office:document-content>`;

    const templateResponse = await fetch("assets/estimate-template.ods");
    if (!templateResponse.ok) {
      alert("找不到 ODS 模板檔，請確認 assets/estimate-template.ods 是否存在。");
      return;
    }

    const zip = await window.JSZip.loadAsync(await templateResponse.arrayBuffer());
    const templateStyles = await zip.file("styles.xml")?.async("string");
    if (templateStyles) {
      const compactStyles = templateStyles
        .replace(/fo:margin-top="[^"]*"/g, 'fo:margin-top="0.8cm"')
        .replace(/fo:margin-bottom="[^"]*"/g, 'fo:margin-bottom="0.8cm"')
        .replace(/fo:margin-left="[^"]*"/g, 'fo:margin-left="0.8cm"')
        .replace(/fo:margin-right="[^"]*"/g, 'fo:margin-right="0.8cm"');
      zip.file("styles.xml", compactStyles);
    }
    zip.file("content.xml", contentXml);
    zip.file("mimetype", "application/vnd.oasis.opendocument.spreadsheet", { compression: "STORE" });

    const blob = await zip.generateAsync({ type: "blob", mimeType: "application/vnd.oasis.opendocument.spreadsheet" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = buildEstimateFileName(projectLocation, projectName, now, "ods");
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const downloadExcel = () => {
    const now = new Date();
    const contract = customerContract(now);
    const today = contract.date;
    const htmlCell = (value, tag = "td", extra = "") => `<${tag} ${extra}>${xmlEscape(value)}</${tag}>`;
    const colgroup = `<colgroup>${estimateDetailColumnWidths.map((width) => `<col style="width:${width}">`).join("")}</colgroup>`;
    const rows = [
      `<tr>${htmlCell(formalTitle, "th", 'colspan="6" class="title"')}</tr>`,
      ...buildEstimateHeaderRows(basicInfo, today).map(row => `<tr>${row.map((value, index) =>
        index % 2 ? htmlCell(value, "td", `colspan="${row.length === 2 ? 5 : 2}" style="mso-number-format:'\\@'"`) : htmlCell(value)).join("")}</tr>`),
      `<tr>${estimateDetailHeaders.map((value) => htmlCell(value, "th")).join("")}</tr>`
    ];

    estimateTradeGroups.forEach((tradeGroup) => {
      rows.push(`<tr>${htmlCell(tradeGroup.trade, "th", 'colspan="6" class="trade-section"')}</tr>`);
      tradeGroup.areas.forEach((areaGroup) => {
        areaGroup.rows.forEach((row) => {
          const item = { ...row, name: formatNumberedEstimateItem(areaGroup, row) };
          const cells = toEstimateDetailCells(item, `NT$ ${moneyRange(row.subtotal)}`);
          rows.push(`<tr>${cells.map((value, index) => htmlCell(value, "td", index === 5 ? 'class="note item-note-output"' : "")).join("")}</tr>`);
        });
      });
      rows.push(`<tr>${htmlCell(`${tradeGroup.trade} 小計`, "td", 'colspan="4" class="trade-subtotal"')}${htmlCell(`NT$ ${moneyRange(tradeGroup.subtotal)}`, "td", 'class="trade-subtotal amount"')}${htmlCell("", "td", 'class="trade-subtotal"')}</tr>`);
    });

    [...totalRows, [finalTotalLabel, finalTotal]].forEach(([label, total]) => {
      rows.push(`<tr>${htmlCell(label, "td", 'colspan="4" class="total"')}${htmlCell(`NT$ ${moneyRange(total)}`, "td", 'class="total amount"')}${htmlCell("", "td", 'class="total"')}</tr>`);
    });

    const addNote = value => rows.push(`<tr>${htmlCell(value,"td",'colspan="6" class="note"')}</tr>`);
    ["估價條款與說明", ...contract.clauses, "款項期別"].forEach(addNote);
    if (contract.payments.length) [contractPaymentHeaders, ...contract.payments].forEach((row,i) => rows.push(
      `<tr>${row.map((value,index) => htmlCell(value,i === 0 ? "th" : "td",index === 1 ? 'colspan="3"' : "")).join("")}</tr>`));
    [contractPaymentNote(contract), ...(contractCompletion ? [contractCompletion] : []), ...signingTextLines(contract.signing)].forEach(addNote);
    rows.push(`<tr>${htmlCell(`日期：${contract.date}`,"td",'colspan="6" style="text-align:right"')}</tr>`);

    const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    body { font-family: "Microsoft JhengHei", Arial, sans-serif; margin: 18px; color: #252525; }
    table { border-collapse: collapse; table-layout: fixed; width: 100%; }
    th, td { border: 1px solid #b8b8b8; padding: 7px 8px; font-size: 12px; vertical-align: middle; word-break: break-word; white-space: normal; }
    th { background: #3f3f3f; color: #fff; }
    .title { background: #fff; color: #171717; border-bottom: 3px solid #3f3f3f; font-size: 24px; text-align: center; padding: 12px; }
    .trade-section { background: #d4d4d4; color: #111; text-align: left; font-size: 13px; }
    .trade-subtotal { background: #ededed; font-weight: bold; }
    .total { font-weight: bold; }
    .amount { text-align: right; }
    .note { color: #555; }
  </style>
</head>
<body><table>${colgroup}${rows.join("")}</table></body>
</html>`;
    const blob = new Blob(["\ufeff", html], { type: "application/vnd.ms-excel;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = buildEstimateFileName(projectLocation, projectName, now, "xls");
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const downloadPdf = async () => {
    if (!window.html2canvas || !window.jspdf?.jsPDF) {
      window.alert("PDF 產生器尚未載入，請重新整理頁面後再試一次。");
      return;
    }

    const now = new Date();
    const contract = customerContract(now);
    const today = contract.date;
    const pages = [estimateTradeGroups];

    const host = document.createElement("div");
    host.setAttribute("aria-hidden", "true");
    host.style.cssText = "position:fixed;left:-12000px;top:0;width:794px;background:#fff;z-index:-1;";
    document.body.appendChild(host);
    setPdfDownloading(true);

    try {
      const pdf = new window.jspdf.jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
      for (let pageIndex = 0; pageIndex < pages.length; pageIndex += 1) {
        const pageGroups = pages[pageIndex];
        const includeSummary = pageIndex === pages.length - 1;
        const sheet = document.createElement("section");
        sheet.style.cssText = "box-sizing:border-box;width:794px;min-height:1123px;padding:34px;background:#fff;color:#252525;font-family:'Microsoft JhengHei','Noto Sans TC',Arial,sans-serif;display:flex;flex-direction:column;";

        const tableRows = pageGroups.flatMap((tradeGroup) => {
          const rows = [`<tr class="trade"><td colspan="6">${xmlEscape(tradeGroup.trade)}</td></tr>`];
          tradeGroup.areas.forEach((areaGroup) => {
            areaGroup.rows.forEach((row) => {
              const item = { ...row, name: formatNumberedEstimateItem(areaGroup, row) };
              const cells = toEstimateDetailCells(item, `NT$ ${moneyRange(row.subtotal)}`);
              rows.push(`<tr>${cells.map((value, index) => `<td class="${[3, 4].includes(index) ? "amount" : ""}">${xmlEscape(value)}</td>`).join("")}</tr>`);
            });
          });
          rows.push(`<tr class="trade-subtotal"><td colspan="4">${xmlEscape(tradeGroup.trade)} 小計</td><td class="amount">NT$ ${xmlEscape(moneyRange(tradeGroup.subtotal))}</td><td></td></tr>`);
          return rows;
        }).join("");

        const totals = includeSummary ? `
          <table class="totals">
            <tbody>
              ${totalRows.map(([label, total]) => `<tr><td>${xmlEscape(label)}</td><td>NT$ ${xmlEscape(moneyRange(total))}</td></tr>`).join("")}
              <tr class="grand"><td>${xmlEscape(finalTotalLabel)}</td><td>NT$ ${xmlEscape(moneyRange(finalTotal))}</td></tr>
            </tbody>
          </table>
          <section class="terms"><h2>估價條款與說明</h2>${contract.clauses.map(term => `<p>${xmlEscape(term)}</p>`).join("")}
            <h2 class="payment-title">款項期別</h2>
            ${contract.payments.length ? `<table class="contract-payment"><thead><tr>${contractPaymentHeaders.map(value => `<th>${xmlEscape(value)}</th>`).join("")}</tr></thead><tbody>${contract.payments.map(row => `<tr>${row.map(value => `<td>${xmlEscape(value)}</td>`).join("")}</tr>`).join("")}</tbody></table>` : ""}
            <p>${xmlEscape(contractPaymentNote(contract))}</p>${contractCompletion ? `<p>${xmlEscape(contractCompletion)}</p>` : ""}
          </section>
        ` : "";
        const signParty = (heading, fields) => `<div><h3>${heading}</h3>${fields.map(([label,value]) =>
          `<p><b>${xmlEscape(label)}</b><span>${xmlEscape(value) || "&nbsp;"}</span></p>`).join("")}</div>`;
        const signatures = contract.signing ? `<section class="contract-signatures"><h2>立約雙方簽署</h2><div class="contract-parties">${signParty("甲方｜屋主",contract.signing.owner)}${signParty("乙方｜承攬人",contract.signing.contractor)}</div></section>` : "";
        const pageHeader = pageIndex === 0 ? `
          <header class="pdf-head">
            <span class="pdf-page-label">第 ${pageIndex + 1} / ${pages.length} 頁</span>
            <div class="pdf-brand">楷沃室內裝修有限公司 | 統包整合 × 工程規劃</div>
            <h1 class="pdf-title">裝修工程 估價表</h1>
          </header>
          <table class="pdf-meta"><tbody>
            ${buildEstimateHeaderRows(basicInfo, today).map(([left, leftValue, right, rightValue]) =>
              right === undefined
                ? `<tr><th>${xmlEscape(left)}</th><td colspan="3">${xmlEscape(leftValue)}</td></tr>`
                : `<tr><th>${xmlEscape(left)}</th><td>${xmlEscape(leftValue)}</td><th>${xmlEscape(right)}</th><td>${xmlEscape(rightValue)}</td></tr>`).join("")}
          </tbody></table>
        ` : `
          <header class="continuation-head">
            <h1>裝修工程 估價表</h1>
            <span class="pdf-page-label">第 ${pageIndex + 1} / ${pages.length} 頁</span>
          </header>
        `;

        sheet.innerHTML = `
          <style>
            .pdf-head { border-bottom: 3px solid #403c34; padding-bottom: 14px; }
            .continuation-head { border-bottom: 2px solid #555; padding-bottom: 10px; display: flex; align-items: baseline; justify-content: space-between; gap: 20px; }
            .continuation-head h1 { margin: 0; font-size: 15px; font-weight: 900; color: #171717; }
            .pdf-brand { font-size: 13px; font-weight: 700; color: #555; }
            .pdf-title { margin: 5px 0 0; font-size: 25px; font-weight: 900; color: #171717; }
            .pdf-meta { width: 100%; margin: 14px 0; border-collapse: collapse; table-layout: fixed; }
            .pdf-meta th, .pdf-meta td { border: 1px solid #bdb9af; padding: 7px 8px; font-size: 11px; text-align: left; word-break: break-word; }
            .pdf-meta th { width: 96px; background: #e4e0d6; color: #302d26; }
            .pdf-page-label { float: right; color: #666; font-size: 10px; }
            .detail { width: 100%; border-collapse: collapse; table-layout: fixed; }
            .detail th, .detail td { border: 1px solid #bdb9af; padding: 6px; font-size: 10px; line-height: 1.35; vertical-align: top; word-break: break-word; }
            .detail thead th { background: #403c34; color: #fff; text-align: left; }
            .detail .trade td { background: linear-gradient(to right, #514a3e, #e4e0d6); font-weight: 900; color: #fff; }
            .detail .trade-subtotal td { background: #f0ede6; font-weight: 900; text-align: right; }
            .detail .amount { text-align: right; font-weight: 700; }
            .empty { border: 1px solid #bbb; padding: 24px; text-align: center; color: #666; font-size: 12px; }
            .totals { width: 100%; margin-top: 15px; border-collapse: collapse; }
            .totals td { border: 1px solid #bdb9af; padding: 8px 10px; font-size: 11px; font-weight: 700; }
            .totals td:last-child { width: 190px; text-align: right; }
            .totals .grand td { background: #403c34; color: #fff; font-size: 13px; font-weight: 900; }
            .terms { margin-top: 15px; border-top: 2px solid #777; padding-top: 10px; }
            .terms h2 { margin: 0 0 6px; font-size: 12px; }
            .terms p { margin: 2px 0; font-size: 9.5px; line-height: 1.45; }
            .terms .payment-title { margin-top: 8px; }
            .contract-payment { width:100%; border-collapse:collapse; font-size:9.5px; margin:4px 0; }
            .contract-payment th,.contract-payment td { border:1px solid #b8b8b8; padding:4px 6px; text-align:left; }
            .contract-payment th { background:#e4e4e4; }
            .contract-payment :is(th,td):nth-child(n+3) { text-align:right; white-space:nowrap; }
            .contract-signatures { margin-top:18px; font-size:10px; }
            .contract-signatures h2,.contract-signatures h3 { font-size:12px; margin:0 0 4px; }
            .contract-parties { display:grid; grid-template-columns:1fr 1fr; gap:24px; }
            .contract-parties p { display:grid; grid-template-columns:76px 1fr; gap:6px; margin:4px 0; }
            .contract-parties span { border-bottom:1px solid #777; min-height:15px; padding-bottom:3px; line-height:1.5; overflow-wrap:anywhere; }
            .contract-date { text-align:right; margin:14px 0 0; font-size:10px; }
            .pdf-footer { margin-top: auto; border-top: 1px solid #aaa; padding-top: 8px; color: #555; font-size: 9px; display: flex; justify-content: space-between; }
          </style>
          ${pageHeader}
          ${pageGroups.length ? `
            <table class="detail">
              <colgroup>${estimateDetailColumnWidths.map((width) => `<col style="width:${width}">`).join("")}</colgroup>
              <thead><tr>${estimateDetailHeaders.map((header) => `<th>${xmlEscape(header)}</th>`).join("")}</tr></thead>
              <tbody>${tableRows}</tbody>
            </table>
          ` : "<div class=\"empty\">本頁為估價總計與條款</div>"}
          ${totals}
          ${includeSummary ? `${signatures}<p class="contract-date">日期：${xmlEscape(contract.date)}</p>` : ""}
          <footer class="pdf-footer"><span>楷沃室內裝修有限公司 | LINE ${xmlEscape(pricing.brand.line)} | ${xmlEscape(pricing.brand.phone)}</span><span>${pageIndex + 1} / ${pages.length}</span></footer>
        `;
        host.replaceChildren(sheet);
        if (document.fonts?.ready) await document.fonts.ready;
        const renderedPages = paginateRenderedPdf(sheet);
        for (let renderedIndex = 0; renderedIndex < renderedPages.length; renderedIndex++) {
        const canvas = await window.html2canvas(renderedPages[renderedIndex], {
          scale: 2,
          backgroundColor: "#ffffff",
          logging: false,
          useCORS: true,
          windowWidth: 794
        });
        if (renderedIndex > 0) pdf.addPage("a4", "portrait");
        const pageWidth = 210;
        const pageHeight = 297;
        let imageWidth = pageWidth;
        let imageHeight = canvas.height * imageWidth / canvas.width;
        if (imageHeight > pageHeight) {
          imageHeight = pageHeight;
          imageWidth = canvas.width * imageHeight / canvas.height;
        }
        pdf.addImage(canvas.toDataURL("image/jpeg", 0.94), "JPEG", (pageWidth - imageWidth) / 2, 0, imageWidth, imageHeight, undefined, "FAST");
        }
      }
      pdf.save(buildEstimateFileName(projectLocation, projectName, now, "pdf"));
    } catch (error) {
      console.error("PDF export failed", error);
      window.alert("PDF 產生失敗，請重新整理頁面後再試一次。");
    } finally {
      host.remove();
      setPdfDownloading(false);
    }
  };

  const detailText = [
    "各工種估價明細",
    estimateDetailHeaders.join("｜"),
    ...estimateTradeGroups.flatMap((tradeGroup) => [
      tradeGroup.trade,
      ...tradeGroup.areas.flatMap((areaGroup) => areaGroup.rows.map((row) => {
        const item = { ...row, name: formatNumberedEstimateItem(areaGroup, row) };
        return toEstimateDetailCells(item, `NT$ ${moneyRange(row.subtotal)}`).join("｜");
      })),
      [`${tradeGroup.trade}小計`, "", "", "", `NT$ ${moneyRange(tradeGroup.subtotal)}`, ""].join("｜")
    ]),
    ...totalRows.map(([label, total]) => [label, "", "", "", `NT$ ${moneyRange(total)}`, ""].join("｜")),
    [finalTotalLabel, "", "", "", `NT$ ${moneyRange(finalTotal)}`, ""].join("｜")
  ].join("\n");

  const copyDetail = async () => {
    await navigator.clipboard.writeText(detailText);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <TradeSpaceContext.Provider value={{spaces:tradeSpaces, orders:tradeSpaceOrders, setOrders:setTradeSpaceOrders}}>
    <VendorQuoteContext.Provider value={{quotes:vendorQuotes, setQuote:setVendorQuote, rows:internalProfit.rows}}>
    <WorkspaceContext.Provider value={activeSection}>
    <main className="trial-workspace mx-auto w-full max-w-[1680px] px-4 py-4 pb-28 sm:px-6 xl:px-8">
      <header className="mb-6 rounded-lg border border-coffee/15 bg-creamSoft/90 p-5 shadow-xl shadow-coffee/10 md:p-8">
        <div className="header-row grid gap-5 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <p className="mb-2 text-xs font-black uppercase tracking-normal text-cocoa">工程報價 / 正式版</p>
            <h1 className="text-3xl font-black leading-tight text-coffee md:text-5xl">{pricing.brand.name}</h1>
            <p className="mt-3 text-lg font-bold text-stone-700">{pricing.brand.positioning}</p>
          </div>
          <div className="header-contact grid gap-2 rounded-lg bg-wood/20 p-4 text-sm text-stone-700">
            <div><span className="font-bold text-coffee">LINE</span> {pricing.brand.line}</div>
            <div><span className="font-bold text-coffee">電話</span> {pricing.brand.phone}</div>
          </div>
        </div>
      </header>
      <div className="draft-toolbar no-print">
        <button type="button" onClick={() => setContractPreviewMode("internal")}>估價條款與說明（內部試算）</button>
        <button type="button" onClick={() => setContractPreviewMode("customer")}>估價條款與說明（客戶版預覽）</button>
        <ContractPreview mode={contractPreviewMode} onClose={() => setContractPreviewMode(null)}
          basicInfo={basicInfo} customerName={customerName} customerPhone={customerPhone}
          contractorPhone={pricing.brand.phone} finalTotal={finalTotal.high}
          totalLabel={finalTotalLabel} stages={paymentStages}
          totalOverride={contractTotalOverride} setTotalOverride={setContractTotalOverride} overrides={contractOverrides} setOverrides={setContractOverrides}
          includeSigning={includeSigning} setIncludeSigning={setIncludeSigning}
          includeRepresentative={includeRepresentative} setIncludeRepresentative={setIncludeRepresentative} />
        <span id="draft-status" role="status">草稿已儲存於本機</span>
        <button type="button" onClick={backupDraft}>備份草稿</button>
        <label className="draft-import">載入草稿<input type="file" accept="application/json,.json" onChange={importDraft} /></label>
          <button type="button" onClick={clearDraft}>新增空白估價單（一鍵清空）</button>
      </div>

      <nav className="trade-nav no-print" aria-label="估價工種">
        {workSections.map((title, index) => <button type="button" key={title} aria-pressed={activeSection === title} onClick={() => setActiveSection(title)}><span>{String(index + 1).padStart(2, "0")}</span>{title.replace("工程估價", "工程").replace("需要估價的區域", "估價區域")}</button>)}
      </nav>
      <div className="estimate-layout grid gap-5 2xl:grid-cols-[minmax(0,1fr)_340px] 2xl:items-start 2xl:gap-8">
        <section className="grid gap-4">
          <Card title="基本資料">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Field label="案件名稱">
                  <input className={fullTextInputClass} value={projectName} maxLength="60" placeholder="例如：王先生新居" onChange={(e) => { setProjectName(e.target.value); setShowResult(false); }} />
                </Field>
              </div>
              <Field label="客戶姓名">
                <input className={fullTextInputClass} value={customerName} maxLength="60" onChange={(e) => setCustomerName(e.target.value)} />
              </Field>
              <div>
                <Field label="工程地點">
                  <input className={fullTextInputClass} value={projectLocation} maxLength="120" placeholder="例如：台北市中山區中山路 100 號" onChange={(e) => { setProjectLocation(e.target.value); setShowResult(false); }} />
                </Field>
              </div>
              <Field label="客戶聯絡電話">
                <input className={fullTextInputClass} type="tel" value={customerPhone} maxLength="40" onChange={(e) => setCustomerPhone(e.target.value)} />
              </Field>
            </div>
          </Card>

          <Card title="需要估價的區域">
            <form className="custom-area-form" onSubmit={addCustomArea}>
              <Field label="自訂區域名稱"><input className={fullTextInputClass} value={newArea} maxLength={60} placeholder="例如：佛堂、工作室、三樓露台" onChange={(e) => { setNewArea(e.target.value); setAreaMessage(""); }} /></Field>
              <button className="custom-add" type="submit">＋ 新增區域</button>
            </form>
            <p className="area-status" role="status">{areaMessage}</p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {allAreas.map((area) => (
                <label key={area} className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 ${selectedAreas.includes(area) ? "border-coffee bg-wood/25 text-coffee" : "border-coffee/15 bg-white text-stone-600"}`}>
                  <input type="checkbox" checked={selectedAreas.includes(area)} onChange={() => toggleArea(area)} />
                  <span className="font-bold">{area}</span>
                </label>
              ))}
            </div>
          </Card>

          <Card title="清潔工程" defaultOpen={false} markupPercent={tradeMarkup.cleaning ?? ""} onMarkupChange={value => setTradeMarkupValue("cleaning", value)} originalSubtotal={rawTradeSubtotal(cleaningBaseTotals)} markedSubtotal={cleaningTotal} onInquiry={format => exportInquiry(format, "清潔工程", cleaningTotals)}>
            <div className="grid gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-lg font-black text-coffee">清潔項目</h3>
                <button type="button" className="custom-add" onClick={() => addCleaning()}>＋ 新增清潔項目</button>
              </div>
              {cleaningTotals.length === 0 && <p className="text-sm text-stone-600">尚未新增清潔項目。</p>}
              {cleaningTotals.map(row => (
                <div key={row.id} data-estimate-item-id={row.id} data-quick-add-area={row.area} className={`rounded-lg border border-coffee/10 bg-white p-4 ${isItemEnabled(row) ? "" : "item-paused"}`}>
                  <ItemEnabledToggle enabled={isItemEnabled(row)} onChange={enabled => updateCleaning(row.id, {enabled})} onDelete={() => { setCleaningRows(rows => rows.filter(item => item.id !== row.id)); setShowResult(false); }} />
                  <div className="entry-fields grid gap-3 md:grid-cols-[130px_1fr_100px_100px_140px_auto] md:items-end">
                    <AreaSelect value={row.area} selectedAreas={selectedAreas} allAreas={allAreas} allowCustom onChange={area => updateCleaning(row.id, {area})} />
                    <Field label="項目文字"><input className={fullTextInputClass} value={row.customText} onChange={e => updateCleaning(row.id, {customText:e.target.value})} /></Field>
                    <div className="billing-fields">
                    <Field label="數量"><input className={numberInputClass} type="number" min="0" value={row.qty} onChange={e => updateCleaning(row.id, {qty:editableNumber(e.target.value)})} /></Field>
                    <UnitSelect value={row.unit} onChange={unit => updateCleaning(row.id, {unit})} />
                    <Field label="實際單價"><MarkedUnitPriceInput className={numberInputClass} value={row.actualUnitPrice} originalValue={row.baseActualUnitPrice ?? row.actualUnitPrice} override={row.quotedUnitPrice} onOverride={quotedUnitPrice => updateCleaning(row.id, {quotedUnitPrice})} onChange={value => updateCleaning(row.id, {actualUnitPrice:value})} /></Field>
                    </div>
                  </div>
                  <TradeItemFooter row={row} onNote={note => updateCleaning(row.id, {note})} />
                </div>
              ))}
            </div>
          </Card>

          <Card title="拆除工程" defaultOpen={false} markupPercent={tradeMarkup.demolition ?? ""} onMarkupChange={value => setTradeMarkupValue("demolition", value)} originalSubtotal={rawTradeSubtotal(demolitionBaseTotals)} markedSubtotal={demolitionTotal} onInquiry={format => exportInquiry(format, "拆除工程", demolitionTotals)}>
            <div className="grid gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-lg font-black text-coffee">拆除項目</h3>
                <button type="button" className="custom-add" onClick={() => addDemolition()}>＋ 新增拆除項目</button>
              </div>
              {demolitionTotals.length === 0 && <p className="text-sm text-stone-600">尚未新增拆除項目。</p>}
              {demolitionTotals.map(row => (
                <div key={row.id} data-estimate-item-id={row.id} data-quick-add-area={row.area} className={`rounded-lg border border-coffee/10 bg-white p-4 ${isItemEnabled(row) ? "" : "item-paused"}`}>
                  <ItemEnabledToggle enabled={isItemEnabled(row)} onChange={enabled => updateDemolition(row.id, {enabled})} onDelete={() => { setDemolitionRows(rows => rows.filter(item => item.id !== row.id)); setShowResult(false); }} />
                  <div className="entry-fields grid gap-3 md:grid-cols-[130px_1fr_100px_100px_140px_auto] md:items-end">
                    <AreaSelect value={row.area} selectedAreas={selectedAreas} allAreas={allAreas} allowCustom onChange={area => updateDemolition(row.id, {area})} />
                    <Field label="項目文字"><input className={fullTextInputClass} value={row.customText} onChange={e => updateDemolition(row.id, {customText:e.target.value})} /></Field>
                    <div className="billing-fields">
                    <Field label="數量"><input className={numberInputClass} type="number" min="0" value={row.qty} onChange={e => updateDemolition(row.id, {qty:editableNumber(e.target.value)})} /></Field>
                    <UnitSelect value={row.unit} onChange={unit => updateDemolition(row.id, {unit})} />
                    <Field label="實際單價"><MarkedUnitPriceInput className={numberInputClass} value={row.actualUnitPrice} originalValue={row.baseActualUnitPrice ?? row.actualUnitPrice} override={row.quotedUnitPrice} onOverride={quotedUnitPrice => updateDemolition(row.id, {quotedUnitPrice})} onChange={value => updateDemolition(row.id, {actualUnitPrice:value})} /></Field>
                    </div>
                  </div>
                  <TradeItemFooter row={row} onNote={note => updateDemolition(row.id, {note})} />
                </div>
              ))}
            </div>
          </Card>

          <Card title="櫃體工程估價" markupPercent={tradeMarkup.cabinet ?? ""} onMarkupChange={value => setTradeMarkupValue("cabinet", value)} originalSubtotal={rawTradeSubtotal(cabinetBaseTotals)} markedSubtotal={cabinetTotal} onInquiry={format => exportInquiry(format, "櫃體工程", cabinetTotals, undefined, formatCabinetRowQuantity)}>
            <div className="grid gap-4">
              {selectedAreas.length === 0 && (
                <div className="rounded-lg border border-dashed border-coffee/25 bg-white p-5 text-stone-600">
                  請先在上方「需要估價的區域」勾選區域，下方會自動出現對應的櫃體工程區。
                </div>
              )}

              {hiddenAreaCount("cabinet", cabinetTotals) > 0 && <button type="button" className="restore-areas" onClick={() => restoreTradeAreas("cabinet")}>顯示已隱藏區域（{hiddenAreaCount("cabinet", cabinetTotals)}）</button>}
              {tradeAreas("cabinet", cabinetTotals).map((area) => {
                const areaRows = cabinetTotals.filter((row) => row.area === area);
                const areaTotal = areaRows.reduce((sum, row) => addPair(sum, row.subtotal), pair());

                return (
                  <section key={area} data-quick-add-area={area} className="rounded-lg border border-coffee/15 bg-white p-4">
                    <div className={`${areaRows.length ? "mb-4" : ""} flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between`}>
                      <div>
                        <h3 className="text-xl font-black text-coffee">{area}區櫃體工程</h3>
                        <p className="text-sm text-stone-500">此區小計：NT$ {moneyRange(areaTotal)}</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {!areaRows.length && <button type="button" className="hide-area" aria-label={`隱藏櫃體 ${area}`} title="隱藏此空白區域" onClick={() => hideTradeArea("cabinet", area)}>×</button>}
                        <button className="rounded-lg border border-coffee/20 bg-wood/25 px-4 py-2 text-sm font-black text-coffee" type="button" onClick={() => addCabinet(area)}>
                          新增{area}櫃體
                        </button>
                        <button className="rounded-lg border border-coffee/20 bg-white px-4 py-2 text-sm font-black text-coffee" type="button" onClick={() => addDirectCabinetItem(area)}>
                          新增單項（直接計價）
                        </button>
                      </div>
                    </div>

                    {areaRows.length > 0 && (
                      <div className="grid gap-3">
                        {areaRows.map((row) => (
                          <div key={row.id} data-estimate-item-id={row.id} className={`rounded-lg border border-coffee/10 bg-creamSoft p-4 ${isItemEnabled(row) ? "" : "item-paused"}`}>
                            <ItemEnabledToggle enabled={isItemEnabled(row)} onChange={(enabled) => updateCabinet(row.id, { enabled })} onDelete={() => { setCabinetRows(rows => rows.filter(item => item.id !== row.id)); setShowResult(false); }} />
                            <div className={`entry-fields cabinet-entry-grid ${row.pricingMode === "direct" ? "cabinet-entry-direct" : ""}`}>
                              <AreaSelect value={row.area} selectedAreas={selectedAreas} allAreas={allAreas} allowCustom onChange={(area) => { ensureWholeArea(area); setCabinetRows((rows) => moveItemToArea(rows, row.id, area)); setShowResult(false); }} />
                              {row.pricingMode !== "direct" && (
                                <Field label="高度分類">
                                  <select className="rounded-lg border border-coffee/20 px-3 py-2" value={row.type} onChange={(e) => updateCabinetType(row.id, e.target.value)}>
                                    {row.type === "furniture" && <option value="furniture">舊版綜合櫃體</option>}
                                    {pricing.cabinetTypes.map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}
                                  </select>
                                </Field>
                              )}
                              <Field label="項目文字">
                                <input className={fullTextInputClass} value={row.customText} placeholder={row.pricingMode === "direct" ? "例如：鞋櫃透氣孔" : ""} onChange={(e) => updateCabinet(row.id, { customText: e.target.value })} />
                              </Field>
                              {row.pricingMode !== "direct" && !["cm", "feet"].includes(row.lengthMode) && (
                                <Field label="寬度公分">
                                  <input className={numberInputClass} type="number" min="0" value={row.widthCm} onChange={(e) => updateCabinet(row.id, { widthCm: editableNumber(e.target.value) })} />
                                </Field>
                              )}
                              <div className="billing-fields">
                              <Field label="數量">
                                <input className={numberInputClass} type="number" min="0" disabled={["cm", "feet"].includes(row.lengthMode)} value={row.qty} onChange={(e) => updateCabinet(row.id, { qty: editableNumber(e.target.value) })} />
                              </Field>
                              <UnitSelect value={row.unit} onChange={(unit) => updateCabinet(row.id, { unit, lengthMode:"legacy" })} />
                              <Field label={["cm", "feet"].includes(row.lengthMode) ? "實際單價（元／台尺）" : "實際單價"}>
                                <MarkedUnitPriceInput className={numberInputClass} value={row.actualUnitPrice} originalValue={row.baseActualUnitPrice ?? row.actualUnitPrice} override={row.quotedUnitPrice} onOverride={quotedUnitPrice => updateCabinet(row.id, {quotedUnitPrice})} label="台尺單價" onChange={value => updateCabinet(row.id, { actualUnitPrice: value })} />
                              </Field>
                              </div>
                            </div>
                            <TradeItemFooter row={row} onNote={note => updateCabinet(row.id, {note})}>
                              {row.pricingMode !== "direct" && <ItemReference text={`${["cm", "feet"].includes(row.lengthMode) ? "計價台尺" : "寬度台尺"}：${["cm", "feet"].includes(row.lengthMode) ? row.qty : row.widthFeet.toFixed(2)}；${referenceText(cabinetTypeMap[row.type] || pricing.cabinetTypes[0], row.unit)}`} />}
                              <LengthBilling row={row} cabinet compact onChange={patch => updateCabinet(row.id, patch)} />
                            </TradeItemFooter>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          </Card>

          <Card title="木作工程估價" defaultOpen={false} markupPercent={tradeMarkup.wood ?? ""} onMarkupChange={value => setTradeMarkupValue("wood", value)} originalSubtotal={rawTradeSubtotal(woodBaseTotals)} markedSubtotal={woodTotal} onInquiry={format => exportInquiry(format, "木作工程", woodTotals)}>
            <div className="grid gap-4">
              {selectedAreas.length === 0 && (
                <div className="rounded-lg border border-dashed border-coffee/25 bg-white p-5 text-stone-600">
                  請先到「02 估價區域」勾選區域，這裡會自動出現各區的木作工程欄位。
                </div>
              )}

              {hiddenAreaCount("wood", woodTotals) > 0 && <button type="button" className="restore-areas" onClick={() => restoreTradeAreas("wood")}>顯示已隱藏區域（{hiddenAreaCount("wood", woodTotals)}）</button>}
              {tradeAreas("wood", woodTotals).map((area) => {
                const areaRows = woodTotals.filter((row) => row.area === area);
                const areaTotal = areaRows.reduce((sum, row) => addPair(sum, row.subtotal), pair());

                return (
                  <section key={area} data-quick-add-area={area} className="rounded-lg border border-coffee/15 bg-white p-4">
                    <div className={`${areaRows.length ? "mb-4" : ""} flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between`}>
                      <h3 className="text-lg font-black text-coffee">{area}區木作工程</h3>
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="text-sm font-bold text-stone-700">此區小計：NT$ {moneyRange(areaTotal)}</span>
                        <button className="rounded-lg border border-coffee/20 bg-wood/25 px-4 py-2 text-sm font-black text-coffee" type="button" onClick={() => addWood(area)}>新增{area}木作項目</button>
                        <button className="rounded-lg border border-coffee/20 bg-white px-4 py-2 text-sm font-black text-coffee" type="button" onClick={() => addDirectWoodItem(area)}>新增單項（直接計價）</button>
                        {!areaRows.length && <button type="button" className="hide-area" aria-label={`隱藏木作 ${area}`} title="隱藏此空白區域" onClick={() => hideTradeArea("wood", area)}>×</button>}
                      </div>
                    </div>

                    <div className="grid gap-3">
                      {areaRows.map((row) => (
                        <div key={row.id} data-estimate-item-id={row.id} className={`wood-item rounded-lg border border-coffee/10 bg-cream p-3 ${isItemEnabled(row) ? "" : "item-paused"}`}>
                          <ItemEnabledToggle enabled={isItemEnabled(row)} onChange={(enabled) => updateWood(row.id, { enabled })} onDelete={() => { setWoodRows(rows => rows.filter(item => item.id !== row.id)); setShowResult(false); }} />
                          <div className={`entry-fields wood-entry-grid ${row.pricingMode === "direct" ? "wood-entry-direct" : ""}`}>
                            <AreaSelect value={row.area} selectedAreas={selectedAreas} allAreas={allAreas} allowCustom onChange={(area) => { ensureWholeArea(area); setWoodRows((rows) => moveItemToArea(rows, row.id, area)); setShowResult(false); }} />
                            {row.pricingMode !== "direct" && (
                              <Field label="木作項目">
                                <select title={referenceText(row.item)} className="rounded-lg border border-coffee/20 px-3 py-2" value={row.itemId} onChange={(e) => updateWoodItem(row.id, e.target.value)}>
                                  {pricing.woodworkItems.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                                </select>
                              </Field>
                            )}
                            <Field label="項目文字">
                              <input className={`${fullTextInputClass} wood-text-input`} value={row.customText} placeholder={`填寫${area}要施作的木作內容`} onChange={(e) => updateWood(row.id, { customText: e.target.value })} />
                            </Field>
                            <div className="billing-fields">
                            <Field label="數量／尺寸">
                              <input className={numberInputClass} type="number" min="0" disabled={["cm", "feet"].includes(row.lengthMode)} value={row.qty} onChange={(e) => updateWood(row.id, { qty: editableNumber(e.target.value) })} />
                            </Field>
                            <UnitSelect value={row.unit} onChange={(unit) => updateWood(row.id, { unit, lengthMode:"legacy" })} />
                            <Field label={["cm", "feet"].includes(row.lengthMode) ? "實際單價（元／台尺）" : "實際單價"}>
                              <MarkedUnitPriceInput className={numberInputClass} value={row.actualUnitPrice} originalValue={row.baseActualUnitPrice ?? row.actualUnitPrice} override={row.quotedUnitPrice} onOverride={quotedUnitPrice => updateWood(row.id, {quotedUnitPrice})} onChange={value => updateWood(row.id, { actualUnitPrice: value })} />
                            </Field>
                            </div>
                          </div>
                          <div className="wood-item-tools">
                          <button type="button" className="custom-add" disabled={paintingExtras.some((item) => item.sourceWoodId === row.id)} onClick={() => {
                            if (!paintingExtras.some((item) => item.sourceWoodId === row.id)) {
                              setPaintingExtras((items) => [...items, {id:crypto.randomUUID(),sourceWoodId:row.id,followWoodQuantity:true,enabled:true,pricingMode:"direct",area:row.area,itemId:pricing.paintingExtraItems[0].id,customText:`${row.customText || row.item.name}油漆`,qty:row.qty,unit:row.unit,actualUnitPrice:"",note:row.note || ""}]);
                            }
                            setShowResult(false);
                          }}>{paintingExtras.some((item) => item.sourceWoodId === row.id) ? "已加入油漆" : "＋ 加入油漆"}</button>
                          <InlineNoteField value={row.note} onChange={note => updateWood(row.id, {note})} />
                          <b className="inline-subtotal">小計：NT$ {moneyRange(row.subtotal)}</b>
                          <LengthBilling row={row} compact onChange={patch => updateWood(row.id, patch)} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          </Card>

          <Card title="地板工程" defaultOpen={false} markupPercent={tradeMarkup.flooring ?? ""} onMarkupChange={value => setTradeMarkupValue("flooring", value)} originalSubtotal={rawTradeSubtotal(flooringBaseTotals)} markedSubtotal={flooringTotal} onInquiry={format => exportInquiry(format, "地板工程", flooringTotals)}>
            <div className="grid gap-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="text-sm leading-7 text-stone-700">價位建議：{moneyRange(floorReference)}／坪　地板工程小計：<b>NT$ {moneyRange(flooringTotal)}</b></div>
                <button className="rounded-lg border border-coffee/20 bg-wood/25 px-4 py-2 text-sm font-black text-coffee" type="button" onClick={() => addFloor()}>新增地板單項（直接計價）</button>
              </div>
              {flooringTotals.map((row) => (
                <div key={row.id} data-estimate-item-id={row.id} data-quick-add-area={row.area} className={`rounded-lg border border-coffee/10 bg-white p-4 ${isItemEnabled(row) ? "" : "item-paused"}`}>
                  <ItemEnabledToggle enabled={isItemEnabled(row)} onChange={(enabled) => updateFloor(row.id, { enabled })} onDelete={() => { if (window.confirm("確定刪除此地板區域？")) { setFloorRows(rows => removeFloorRow(rows, row.id)); setShowResult(false); } }} />
                  <div className="entry-fields grid gap-3 md:grid-cols-[130px_1fr_100px_90px_120px_auto] md:items-end">
                    <AreaSelect value={row.area} selectedAreas={selectedAreas} allAreas={allAreas} includeWhole allowCustom onChange={(area) => updateFloor(row.id, { area })} />
                    <Field label="項目文字">
                      <input className={fullTextInputClass} value={row.customText} onChange={(event) => updateFloor(row.id, { customText: event.target.value })} />
                    </Field>
                    <div className="billing-fields">
                    <Field label="數量／坪數">
                      <input className={numberInputPanelClass} type="number" min="0" value={row.qty} onChange={(event) => updateFloor(row.id, { qty: editableNumber(event.target.value) })} />
                    </Field>
                    <UnitSelect className={numberInputPanelClass} value={row.unit} onChange={(unit) => updateFloor(row.id, { unit })} />
                    <Field label="實際單價">
                      <MarkedUnitPriceInput className={numberInputPanelClass} value={row.actualUnitPrice} originalValue={row.baseActualUnitPrice ?? row.actualUnitPrice} override={row.quotedUnitPrice} onOverride={quotedUnitPrice => updateFloor(row.id, {quotedUnitPrice})} onChange={value => updateFloor(row.id, { actualUnitPrice: value })} />
                    </Field>
                    </div>
                  </div>
                  <TradeItemFooter row={row} onNote={note => updateFloor(row.id, {note})} />
                </div>
              ))}
            </div>
          </Card>

          <Card title="土水工程估價" defaultOpen={false} markupPercent={tradeMarkup.masonry ?? ""} onMarkupChange={value => setTradeMarkupValue("masonry", value)} originalSubtotal={rawTradeSubtotal(masonryBaseTotals)} markedSubtotal={masonryTotal} onInquiry={format => exportInquiry(format, "土水工程", masonryTotals)}>
            <div className="grid gap-4">
              <div className="rounded-lg border border-coffee/20 bg-white px-3 py-3 text-sm text-stone-700">新增項目並填入實際單價後，自動列入估價。</div>

              <div className="rounded-lg bg-white p-4 text-sm leading-7 text-stone-700">
                <div>土水工程小計：<b>NT$ {moneyRange(masonryTotal)}</b></div>
              </div>

              <div className="grid gap-3">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <h3 className="text-lg font-black text-coffee">土水項目</h3>
                  <div className="flex flex-wrap gap-2">
                    <button className="rounded-lg border border-coffee/20 bg-wood/25 px-4 py-2 text-sm font-black text-coffee" type="button" onClick={() => addMasonry()}>新增土水項目</button>
                    <button className="rounded-lg border border-coffee/20 bg-white px-4 py-2 text-sm font-black text-coffee" type="button" onClick={() => addDirectMasonryItem()}>新增單項（直接計價）</button>
                  </div>
                </div>

                {masonryTotals.map((row) => (
                  <div key={row.id} data-estimate-item-id={row.id} data-quick-add-area={row.area} className={`rounded-lg border border-coffee/10 bg-white p-4 ${isItemEnabled(row) ? "" : "item-paused"}`}>
                    <ItemEnabledToggle enabled={isItemEnabled(row)} onChange={(enabled) => updateMasonry(row.id, { enabled })} onDelete={() => { setMasonryRows(rows => rows.filter(item => item.id !== row.id)); setShowResult(false); }} />
                    <div className={`entry-fields grid gap-3 md:items-end ${row.pricingMode === "direct" ? "md:grid-cols-[130px_1fr_90px_90px_120px_auto]" : "md:grid-cols-[130px_1fr_1fr_90px_90px_120px_auto]"}`}>
                      <AreaSelect value={row.area} selectedAreas={selectedAreas} allAreas={allAreas} allowCustom onChange={(area) => updateMasonry(row.id, { area })} />
                            {row.pricingMode !== "direct" && (
                        <Field label="土水項目">
                          <select className="rounded-lg border border-coffee/20 px-3 py-2" value={row.itemId} onChange={(e) => updateMasonryItem(row.id, e.target.value)}>
                            {pricing.masonryItems.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                          </select>
                        </Field>
                      )}
                      <Field label="項目文字">
                        <input className={fullTextInputClass} value={row.customText} onChange={(e) => updateMasonry(row.id, { customText: e.target.value })} />
                      </Field>
                      <div className="billing-fields">
                      <Field label="數量">
                        <input className={numberInputClass} type="number" min="0" value={row.qty} onChange={(e) => updateMasonry(row.id, { qty: editableNumber(e.target.value) })} />
                      </Field>
                      <UnitSelect value={row.unit} onChange={(unit) => updateMasonry(row.id, { unit })} />
                      <Field label="實際單價">
                        <MarkedUnitPriceInput className={numberInputClass} value={row.actualUnitPrice} originalValue={row.baseActualUnitPrice ?? row.actualUnitPrice} override={row.quotedUnitPrice} onOverride={quotedUnitPrice => updateMasonry(row.id, {quotedUnitPrice})} onChange={value => updateMasonry(row.id, { actualUnitPrice: value })} />
                      </Field>
                      </div>
                    </div>
                    <TradeItemFooter row={row} onNote={note => updateMasonry(row.id, {note})}>
                      {row.pricingMode !== "direct" && <ItemReference text={referenceText(row.item)} />}
                    </TradeItemFooter>
                  </div>
                ))}
              </div>
            </div>
          </Card>

          <Card title="保護工程" defaultOpen={false} markupPercent={tradeMarkup.protection ?? ""} onMarkupChange={value => setTradeMarkupValue("protection", value)} originalSubtotal={rawTradeSubtotal(protectionBaseTotals)} markedSubtotal={protectionTotal} onInquiry={format => exportInquiry(format, "保護工程", protectionTotals)}>
            <div className="grid gap-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <h3 className="text-lg font-black text-coffee">保護區域</h3>
                <button className="rounded-lg border border-coffee/20 bg-wood/25 px-4 py-2 text-sm font-black text-coffee" type="button" onClick={() => addProtection()}>新增保護單項（直接計價）</button>
              </div>
              {protectionTotals.map((row) => (
                <div key={row.id} data-estimate-item-id={row.id} data-quick-add-area={row.area} className={`rounded-lg border border-coffee/10 bg-white p-4 ${isItemEnabled(row) ? "" : "item-paused"}`}>
                  <ItemEnabledToggle enabled={isItemEnabled(row)} onChange={(enabled) => updateProtection(row.id, { enabled })} onDelete={() => { setProtectionRows(rows => removeProtectionRow(rows, row.id)); setShowResult(false); }} />
                  <div className="entry-fields grid gap-3 md:grid-cols-[130px_1fr_100px_100px_140px_auto] md:items-end">
                    <AreaSelect value={row.area} selectedAreas={selectedAreas} allAreas={allAreas} includeWhole allowCustom onChange={(area) => updateProtection(row.id, { area })} />
                    <Field label="項目文字">
                      <input className={fullTextInputClass} value={row.customText} onChange={(e) => updateProtection(row.id, { customText: e.target.value })} />
                    </Field>
                    <div className="billing-fields">
                    <Field label="數量">
                      <input className={numberInputClass} type="number" min="0" value={row.qty} onChange={(e) => updateProtection(row.id, { qty: editableNumber(e.target.value) })} />
                    </Field>
                    <UnitSelect className="rounded-lg border border-coffee/20 px-3 py-2" value={row.unit} onChange={(unit) => updateProtection(row.id, { unit })} />
                    <Field label="實際單價">
                      <MarkedUnitPriceInput className={numberInputClass} value={row.actualUnitPrice} originalValue={row.baseActualUnitPrice ?? row.actualUnitPrice} override={row.quotedUnitPrice} onOverride={quotedUnitPrice => updateProtection(row.id, {quotedUnitPrice})} onChange={value => updateProtection(row.id, { actualUnitPrice: value })} />
                    </Field>
                    </div>
                  </div>
                  <TradeItemFooter row={row} onNote={note => updateProtection(row.id, {note})} />
                </div>
              ))}
              {!protectionTotals.length && <div className="rounded-lg border border-dashed border-coffee/20 bg-white p-4 text-sm text-stone-600">尚未新增保護區域。</div>}
            </div>
          </Card>

          <Card title="清運廢棄物工程" defaultOpen={false} markupPercent={tradeMarkup.cleanup ?? ""} onMarkupChange={value => setTradeMarkupValue("cleanup", value)} originalSubtotal={rawTradeSubtotal(cleanupBaseTotals)} markedSubtotal={cleanupTotal} onInquiry={format => exportInquiry(format, "清運廢棄物工程", cleanupTotals)}>
            <div className="grid gap-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <h3 className="text-lg font-black text-coffee">清運單項（直接計價）</h3>
                <button className="rounded-lg border border-coffee/20 bg-wood/25 px-4 py-2 text-sm font-black text-coffee" type="button" onClick={() => addCleanupItem()}>新增清運單項（直接計價）</button>
              </div>
              {cleanupTotals.map((row) => (
                  <div key={row.id} data-estimate-item-id={row.id} data-quick-add-area={row.area} className={`rounded-lg border border-coffee/10 bg-white p-4 ${isItemEnabled(row) ? "" : "item-paused"}`}>
                  <ItemEnabledToggle enabled={isItemEnabled(row)} onChange={(enabled) => updateCleanup(row.id, { enabled })} onDelete={() => { setCleanupRows(rows => rows.filter(item => item.id !== row.id)); setShowResult(false); }} />
                  <div className="entry-fields grid gap-3 md:grid-cols-[130px_1fr_100px_100px_140px_auto] md:items-end">
                    <AreaSelect value={row.area} selectedAreas={selectedAreas} allAreas={allAreas} includeWhole allowCustom onChange={(area) => updateCleanup(row.id, { area })} />
                    <Field label="項目文字">
                      <input className={fullTextInputClass} value={row.customText} placeholder="例如：工程廢棄物1車＋搬運費" onChange={(e) => updateCleanup(row.id, { customText: e.target.value })} />
                    </Field>
                    <div className="billing-fields">
                    <Field label="數量">
                      <input className={numberInputClass} type="number" min="0" value={row.qty} onChange={(e) => updateCleanup(row.id, { qty: editableNumber(e.target.value) })} />
                    </Field>
                    <UnitSelect className="rounded-lg border border-coffee/20 px-3 py-2" value={row.unit} onChange={(unit) => updateCleanup(row.id, { unit })} />
                    <Field label="實際單價">
                      <MarkedUnitPriceInput className={numberInputClass} value={row.actualUnitPrice} originalValue={row.baseActualUnitPrice ?? row.actualUnitPrice} override={row.quotedUnitPrice} onOverride={quotedUnitPrice => updateCleanup(row.id, {quotedUnitPrice})} onChange={value => updateCleanup(row.id, { actualUnitPrice: value })} />
                    </Field>
                    </div>
                </div>
                  <TradeItemFooter row={row} onNote={note => updateCleanup(row.id, {note})} />
                </div>
              ))}
              {!cleanupTotals.length && <div className="rounded-lg border border-dashed border-coffee/20 bg-white p-4 text-sm text-stone-600">尚未新增清運項目。</div>}
            </div>
          </Card>

          <Card title="水電工程估價" defaultOpen={false} markupPercent={tradeMarkup.plumbing ?? ""} onMarkupChange={value => setTradeMarkupValue("plumbing", value)} originalSubtotal={rawTradeSubtotal(plumbingExtraBaseTotals)} markedSubtotal={plumbingExtraTotal} onInquiry={format => exportInquiry(format, "水電工程", plumbingExtraTotals)}>
            <div className="grid gap-4">
              <div className="grid gap-3">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <h3 className="text-lg font-black text-coffee">水電加價項目</h3>
                  <div className="flex flex-wrap gap-2">
                    <button className="rounded-lg border border-coffee/20 bg-wood/25 px-4 py-2 text-sm font-black text-coffee" type="button" onClick={() => addPlumbingExtra()}>新增水電加價</button>
                    <button className="rounded-lg border border-coffee/20 bg-white px-4 py-2 text-sm font-black text-coffee" type="button" onClick={() => addDirectPlumbingItem()}>新增單項（直接計價）</button>
                  </div>
                </div>

                {plumbingExtraTotals.map((row) => (
                <div key={row.id} data-estimate-item-id={row.id} data-quick-add-area={row.area} className={`rounded-lg border border-coffee/10 bg-white p-4 ${isItemEnabled(row) ? "" : "item-paused"}`}>
                    <ItemEnabledToggle enabled={isItemEnabled(row)} onChange={(enabled) => updatePlumbingExtra(row.id, { enabled })} onDelete={() => { setPlumbingExtras(rows => rows.filter(item => item.id !== row.id)); setShowResult(false); }} />
                    <div className={`entry-fields grid gap-3 md:items-end ${row.pricingMode === "direct" ? "md:grid-cols-[130px_1fr_90px_90px_120px_auto]" : "md:grid-cols-[130px_1fr_1fr_90px_90px_120px_auto]"}`}>
                      <AreaSelect value={row.area} selectedAreas={selectedAreas} allAreas={allAreas} allowCustom onChange={(area) => updatePlumbingExtra(row.id, { area })} />
                      {row.pricingMode !== "direct" && (
                        <Field label="水電項目">
                          <select className="rounded-lg border border-coffee/20 px-3 py-2" value={row.itemId} onChange={(e) => updatePlumbingItem(row.id, e.target.value)}>
                            {pricing.plumbingExtraItems.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                          </select>
                        </Field>
                      )}
                      <Field label="項目文字">
                        <input className={fullTextInputClass} value={row.customText} onChange={(e) => updatePlumbingExtra(row.id, { customText: e.target.value })} />
                      </Field>
                      <Field label="數量">
                        <input className={numberInputClass} type="number" min="0" value={row.qty} onChange={(e) => updatePlumbingExtra(row.id, { qty: editableNumber(e.target.value) })} />
                      </Field>
                      <UnitSelect value={row.unit} onChange={(unit) => updatePlumbingExtra(row.id, { unit })} />
                      <Field label="實際單價">
                        <MarkedUnitPriceInput className={numberInputClass} value={row.actualUnitPrice} originalValue={row.baseActualUnitPrice ?? row.actualUnitPrice} override={row.quotedUnitPrice} onOverride={quotedUnitPrice => updatePlumbingExtra(row.id, {quotedUnitPrice})} onChange={value => updatePlumbingExtra(row.id, { actualUnitPrice: value })} />
                      </Field>
                    </div>
                    <TradeItemFooter row={row} onNote={note => updatePlumbingExtra(row.id, {note})}>
                      {row.pricingMode !== "direct" && <ItemReference text={referenceText(row.item)} />}
                    </TradeItemFooter>
                  </div>
                ))}
              </div>
            </div>
          </Card>

          <Card title="油漆工程估價" defaultOpen={false} markupPercent={tradeMarkup.painting ?? ""} onMarkupChange={value => setTradeMarkupValue("painting", value)} originalSubtotal={rawTradeSubtotal(paintingExtraBaseTotals)} markedSubtotal={paintingExtraTotal} onInquiry={format => exportInquiry(format, "油漆工程", paintingExtraTotals)}>
            <div className="grid gap-4">
              <div className="grid gap-3">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <h3 className="text-lg font-black text-coffee">油漆項目</h3>
                  <div className="flex flex-wrap gap-2">
                    <button className="rounded-lg border border-coffee/20 bg-wood/25 px-4 py-2 text-sm font-black text-coffee" type="button" onClick={() => addPaintingExtra()}>新增油漆項目</button>
                    <button className="rounded-lg border border-coffee/20 bg-white px-4 py-2 text-sm font-black text-coffee" type="button" onClick={() => addDirectPaintingItem()}>新增單項（直接計價）</button>
                  </div>
                </div>

                {paintingExtraTotals.map((row) => (
                  <div key={row.id} data-estimate-item-id={row.id} data-quick-add-area={row.area} className={`rounded-lg border border-coffee/10 bg-white p-4 ${isItemEnabled(row) ? "" : "item-paused"}`}>
                    <ItemEnabledToggle enabled={isItemEnabled(row)} onChange={(enabled) => updatePaintingExtra(row.id, { enabled })} onDelete={() => { setPaintingExtras(rows => rows.filter(item => item.id !== row.id)); setShowResult(false); }} />
                    {row.sourceWoodId && <label className="quantity-follow"><input type="checkbox" checked={row.followWoodQuantity === true} disabled={!woodRows.some(item => item.id === row.sourceWoodId)} onChange={event => updatePaintingExtra(row.id, {followWoodQuantity:event.target.checked})} />數量與單位跟隨木作{!woodRows.some(item => item.id === row.sourceWoodId) && "（來源已刪除，保留最後數量）"}</label>}
                    <div className={`entry-fields painting-fields ${row.pricingMode === "direct" ? "painting-direct" : "painting-catalog"}`}>
                      <div className="painting-area">
                        <AreaSelect value={row.area} selectedAreas={selectedAreas} allAreas={allAreas} allowCustom onChange={(area) => updatePaintingExtra(row.id, { area })} />
                        <select aria-label="施工區域快選" className="area-quick-select" value="" onChange={event => { if (event.target.value) updatePaintingExtra(row.id, {area:event.target.value}); }}>
                          <option value="">快選</option>
                          {[...new Set(["全室", ...selectedAreas])].map(area => <option key={area} value={area}>{area}</option>)}
                        </select>
                      </div>
                      {row.pricingMode !== "direct" && (
                        <Field label="油漆項目">
                          <select className="rounded-lg border border-coffee/20 px-3 py-2" value={row.itemId} onChange={(e) => updatePaintingItem(row.id, e.target.value)}>
                            {pricing.paintingExtraItems.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
                        </Field>
                      )}
                      <Field label="項目文字">
                        <input className={fullTextInputClass} value={row.customText} onChange={(e) => updatePaintingExtra(row.id, { customText: e.target.value })} />
                      </Field>
                      <Field label="數量">
                        <input className={numberInputClass} type="number" min="0" disabled={row.followWoodQuantity === true && woodRows.some(item => item.id === row.sourceWoodId)} value={row.qty} onChange={(e) => updatePaintingExtra(row.id, { qty: editableNumber(e.target.value) })} />
                      </Field>
                      <UnitSelect value={row.unit} onChange={(unit) => updatePaintingExtra(row.id, { unit, followWoodQuantity:false })} />
                      <Field label={["cm", "feet"].includes(row.lengthMode) ? "實際單價（元／台尺）" : "實際單價"}>
                        <div className="grid gap-1">
                          <MarkedUnitPriceInput className={numberInputClass} value={row.actualUnitPrice} originalValue={row.baseActualUnitPrice ?? row.actualUnitPrice} override={row.quotedUnitPrice} onOverride={quotedUnitPrice => updatePaintingExtra(row.id, {quotedUnitPrice})} onChange={value => updatePaintingExtra(row.id, { actualUnitPrice: value })} />
                        </div>
                      </Field>
                    </div>
                    <TradeItemFooter row={row} onNote={note => updatePaintingExtra(row.id, {note})}>
                      {row.pricingMode !== "direct" && <ItemReference text={referenceText(row.item)} />}
                    </TradeItemFooter>
                  </div>
                ))}
              </div>
            </div>
          </Card>

          <Card title="空調工程估價" defaultOpen={false} markupPercent={tradeMarkup.air ?? ""} onMarkupChange={value => setTradeMarkupValue("air", value)} originalSubtotal={rawTradeSubtotal(airConditioningBaseTotals)} markedSubtotal={airConditioningTotal} onInquiry={format => exportInquiry(format, "空調工程", airConditioningTotals)}>
            <div className="grid gap-4">
              <div className="rounded-lg border border-coffee/20 bg-white px-3 py-3 text-sm text-stone-700">新增項目並填入實際單價後，自動列入估價。</div>

              <div className="rounded-lg bg-white p-4 text-sm leading-7 text-stone-700">
                <div>空調工程小計：<b>NT$ {moneyRange(airConditioningTotal)}</b></div>
              </div>

              <div className="grid gap-3">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <h3 className="text-lg font-black text-coffee">空調項目</h3>
                  <div className="flex flex-wrap gap-2">
                    <button className="rounded-lg border border-coffee/20 bg-wood/25 px-4 py-2 text-sm font-black text-coffee" type="button" onClick={() => addAirConditioning()}>新增空調項目</button>
                    <button className="rounded-lg border border-coffee/20 bg-white px-4 py-2 text-sm font-black text-coffee" type="button" onClick={() => addDirectAirConditioningItem()}>新增單項（直接計價）</button>
                  </div>
                </div>

                {airConditioningTotals.map((row) => (
                  <div key={row.id} data-estimate-item-id={row.id} data-quick-add-area={row.area} className={`rounded-lg border border-coffee/10 bg-white p-4 ${isItemEnabled(row) ? "" : "item-paused"}`}>
                    <ItemEnabledToggle enabled={isItemEnabled(row)} onChange={(enabled) => updateAirConditioning(row.id, { enabled })} onDelete={() => { setAirConditioningRows(rows => rows.filter(item => item.id !== row.id)); setShowResult(false); }} />
                    <div className={`entry-fields grid gap-3 md:items-end ${row.pricingMode === "direct" ? "md:grid-cols-[130px_1fr_90px_90px_120px_auto]" : "md:grid-cols-[130px_1fr_1fr_90px_90px_120px_auto]"}`}>
                      <AreaSelect value={row.area} selectedAreas={selectedAreas} allAreas={allAreas} allowCustom onChange={(area) => updateAirConditioning(row.id, { area })} />
                      {row.pricingMode !== "direct" && (
                        <Field label="空調項目">
                          <select className="rounded-lg border border-coffee/20 px-3 py-2" value={row.itemId} onChange={(e) => updateAirConditioningItem(row.id, e.target.value)}>
                            {pricing.airConditioningItems.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                          </select>
                        </Field>
                      )}
                      <Field label="項目文字">
                        <input className={fullTextInputClass} value={row.customText} onChange={(e) => updateAirConditioning(row.id, { customText: e.target.value })} />
                      </Field>
                      <Field label="數量">
                        <input className={numberInputClass} type="number" min="0" value={row.qty} onChange={(e) => updateAirConditioning(row.id, { qty: editableNumber(e.target.value) })} />
                      </Field>
                      <UnitSelect value={row.unit} onChange={(unit) => updateAirConditioning(row.id, { unit })} />
                      <Field label="實際單價">
                        <MarkedUnitPriceInput className={numberInputClass} value={row.actualUnitPrice} originalValue={row.baseActualUnitPrice ?? row.actualUnitPrice} override={row.quotedUnitPrice} onOverride={quotedUnitPrice => updateAirConditioning(row.id, {quotedUnitPrice})} onChange={value => updateAirConditioning(row.id, { actualUnitPrice: value })} />
                      </Field>
                    </div>
                    <TradeItemFooter row={row} onNote={note => updateAirConditioning(row.id, {note})}>
                      {row.pricingMode !== "direct" && <ItemReference text={referenceText(row.item)} />}
                    </TradeItemFooter>
                  </div>
                ))}
              </div>
            </div>
          </Card>
          <Card title="自訂工程">
            <button className="custom-add" type="button" onClick={() => { const tradeId = crypto.randomUUID(); const rowId = crypto.randomUUID(); setCustomTrades((trades) => [...trades, {id: tradeId, name: "", rows: [{id: rowId, enabled: true, name: "", area: "全室", qty: 1, unit: "式", price: "", note: ""}]}]); focusNewItem(rowId); setShowResult(false); }}>＋ 新增工種</button>
            {!customTrades.length && <p className="custom-empty">尚無自訂工程</p>}
            {customTotals.map((trade) => <section className="custom-trade" key={trade.id}>
              <TradeSpacePicker tradeKey={`custom-${trade.id}`} />
              <div className="no-print mb-4 flex flex-wrap items-end justify-between gap-3 rounded-md border border-coffee/15 bg-white px-4 py-3">
                <strong className="text-sm">本工種加價</strong>
                <label className="flex items-center gap-2 text-sm font-bold">加價比例
                  <input className="w-24 rounded border border-stone-400 bg-white px-3 py-2" aria-label={`${trade.name || "自訂工程"}加價比例`} type="number" min="0" step="0.1" value={tradeMarkup[`custom-${trade.id}`] ?? ""} onChange={event => setTradeMarkupValue(`custom-${trade.id}`, event.target.value)} />%
                </label>
                <div className="text-sm">原小計 <b>NT$ {moneyRange(trade.baseSubtotal)}</b><span className="px-3">→</span>加價後 <b className="text-base">NT$ {moneyRange(trade.subtotal)}</b></div>
              </div>
              <VendorQuoteControl tradeKey={`custom-${trade.id}`} />
              <div className="custom-heading">
                <Field label="工種名稱"><input className={fullTextInputClass} placeholder="例如：玻璃工程" value={trade.name} onChange={(e) => updateCustomTrade(trade.id, {name: e.target.value})} /></Field>
                <strong>小計 NT$ {moneyRange(trade.subtotal)}</strong>
                <div className="custom-heading-actions"><InquiryButtons onInquiry={format => exportInquiry(format, trade.name.trim() || "自訂工程", trade.rows, row => row.name)} /></div>
                <button type="button" title="刪除工種" aria-label="刪除工種" onClick={() => { if (window.confirm("確定刪除此工種及全部項目？")) { setCustomTrades((trades) => trades.filter((item) => item.id !== trade.id)); setShowResult(false); } }}>×</button>
              </div>
              <div className="grid gap-3">{trade.rows.map(row => {
                const patchRow = patch => updateCustomRows(trade.id, rows => rows.map(item => item.id === row.id ? {...item, ...patch} : item));
                const subtotal = enabledSubtotal(row, actualPricedPair(row.qty, row.price), pair());
                return <div key={row.id} data-estimate-item-id={row.id} data-quick-add-area={row.area} className={`rounded-lg border border-coffee/10 bg-white p-4 ${isItemEnabled(row) ? "" : "item-paused"}`}>
                  <ItemEnabledToggle enabled={isItemEnabled(row)} onChange={enabled => patchRow({enabled})} onDelete={() => { if (window.confirm("確定刪除此項目？")) updateCustomRows(trade.id, rows => rows.filter(item => item.id !== row.id)); }} />
                  <div className="entry-fields">
                    <AreaSelect value={row.area} selectedAreas={selectedAreas} allAreas={allAreas} includeWhole allowCustom onChange={area => patchRow({area})} />
                    <Field label="項目文字"><input className={fullTextInputClass} value={row.name} onChange={e => patchRow({name:e.target.value})} /></Field>
                    <div className="billing-fields">
                      <Field label="數量"><input className={numberInputClass} type="number" min="0" step="any" value={row.qty} onChange={e => patchRow({qty:editableNumber(e.target.value)})} /></Field>
                      <UnitSelect value={row.unit} onChange={unit => patchRow({unit})} />
                      <Field label="實際單價"><MarkedUnitPriceInput className={numberInputClass} value={row.price} originalValue={row.basePrice ?? row.price} override={row.quotedUnitPrice} onOverride={quotedUnitPrice => patchRow({quotedUnitPrice})} onChange={price => patchRow({price: price === "" ? "" : Math.max(0, Number(price))})} /></Field>
                    </div>
                  </div>
                  <TradeItemFooter row={{...row, subtotal}} onNote={note => patchRow({note})} />
                </div>;
              })}</div>
              <button className="custom-add" type="button" onClick={() => { const id = crypto.randomUUID(); updateCustomRows(trade.id, rows => [...rows, {id, enabled: true, name: '', area: '全室', qty: 1, unit: '式', price: '', note: ''}]); focusNewItem(id); }}>＋ 新增單項（直接計價）</button>
            </section>)}
          </Card>
          <Card title="付款方式">
            <div className="grid gap-4">
              {paymentStages.map((stage, index) => <div key={stage.id} className="grid gap-2" style={{gridTemplateColumns: "minmax(0, 1fr) 90px 40px", alignItems: "end"}}>
                <Field label={`付款階段 ${index + 1}`}><input className={fullTextInputClass} value={stage.name} placeholder="例如：木工進場" onChange={(event) => updatePaymentStage(stage.id, {name: event.target.value})} /></Field>
                <Field label="比例 %"><input className={fullTextInputClass} type="number" min="0" max="100" step="0.1" value={stage.percent} onChange={(event) => updatePaymentStage(stage.id, {percent: event.target.value === "" ? "" : Math.min(100, Math.max(0, Number(event.target.value)))})} /></Field>
                <button type="button" title="刪除付款階段" aria-label="刪除付款階段" className="custom-add" onClick={() => setPaymentStages((stages) => stages.filter((item) => item.id !== stage.id))}>×</button>
              </div>)}
              <button type="button" className="custom-add" onClick={() => setPaymentStages((stages) => [...stages, {id: crypto.randomUUID(), name: "", percent: ""}])}>＋ 新增付款階段</button>
              <Field label="預計完工日"><input type="date" className={fullTextInputClass} value={completionDate} onChange={(e) => setCompletionDate(e.target.value)} /></Field>
              <p role="status">付款比例合計：{Math.round(paymentTotal * 100) / 100}%{paymentLines.length > 0 && Math.abs(paymentTotal - 100) > 0.001 ? "（尚未合計 100%）" : ""}</p>
            </div>
          </Card>
          <Card title="估價除錯">
            <div className="no-print estimate-audit">
              <button type="button" className="custom-add" onClick={() => { setAuditRun(true); setAuditKept(new Set()); }}>執行除錯檢查</button>
              {auditRun && <>
                <p role="status">待確認 {auditIssues.filter(issue => !auditKept.has(auditKey(issue))).length} 項
                  {auditKept.size > 0 && <button type="button" onClick={() => setAuditKept(new Set())}>顯示已保留項目</button>}
                </p>
                {!auditIssues.length && <p>檢查完成，未發現異常。</p>}
                {auditIssues.filter(issue => !auditKept.has(auditKey(issue))).map(issue => <div className="audit-issue" key={auditKey(issue)}>
                  <strong>{auditLabels[issue.kind]}</strong>
                  {issue.kind === "similar" && <p>品名相同，但工種、空間、單位、數量或單價不同，請人工確認。</p>}
                  {issue.kind === "number" && <p>{issue.trade}｜{issue.area}</p>}
                  {issue.rows.map(row => <div className="audit-row" key={row.tradeKey + ":" + row.id}>
                    <span>{row.trade}｜{row.area}｜{row.name || "未填品名"}｜{row.qty || "未填"} {row.unit}｜NT$ {row.price === "" || row.price == null ? "未填" : money(Number(row.price))}</span>
                    <button type="button" onClick={() => goToAuditRow(row)}>前往修改</button>
                    <button type="button" onClick={() => disableAuditRow(row)}>停用此項</button>
                  </div>)}
                  <button type="button" onClick={() => setAuditKept(previous => new Set([...previous, auditKey(issue)]))}>保留</button>
                </div>)}
              </>}
            </div>
          </Card>
        </section>

        <aside className="2xl:sticky 2xl:top-4">
          <div className="print-card rounded-lg border border-coffee/15 bg-creamSoft p-4 shadow-lg shadow-coffee/10">
            <p className="text-xs font-black uppercase tracking-normal text-cocoa">Live Estimate</p>
            <p className="mt-2 break-words text-2xl font-black text-coffee">{projectName.trim() || "尚未填寫案名"}</p>
            <h2 className="mt-1 text-2xl font-normal text-coffee">{finalTotalLabel}</h2>
            <div className="mt-4 rounded-lg bg-wood/20 p-4">
              <PriceRange range={finalTotal} large />
            </div>
            <div className="mt-4 grid gap-3 rounded-lg bg-white p-3 text-sm text-stone-700">
              <label className="flex items-center gap-2 font-bold text-coffee">
                <input type="checkbox" checked={invoiceNeeded} onChange={(e) => { setInvoiceNeeded(e.target.checked); setShowResult(false); }} />
                加計 5% 發票
              </label>
              <label className="comparison-safe-toggle">
                <input type="checkbox" checked={comparisonSafeMode} onChange={(e) => { setComparisonSafeMode(e.target.checked); setShowResult(false); }} />
                <span>
                  <b>防比價模式</b>
                  <small>對外明細統一顯示為 1 式，單價改列該項總價</small>
                </span>
              </label>
              <Field label="監管費 %（以稅前工程總額計算）">
                <input className={numberInputClass} type="number" min="0" value={managementPercent} placeholder="選填" onChange={(e) => { setManagementPercent(e.target.value); setShowResult(false); }} />
              </Field>
              <section className="internal-profit no-print" aria-label="內部利潤試算">
                <div className="profit-line"><span>{internalProfit.rows.some(row => row.hasVendorQuote) ? "各工種利潤合計" : "各工種加價合計"}</span><b>NT$ {money(internalProfit.tradeProfit)}</b></div>
                <div className="profit-line"><span>監管費</span><b>NT$ {money(internalProfit.management)}</b></div>
                <div className="profit-total"><span>我的預估利潤</span><strong>NT$ {money(internalProfit.total)}</strong></div>
                <details>
                  <summary>各工種加價明細</summary>
                  {internalProfit.rows.length ? <div className="profit-breakdown">
                    {internalProfit.rows.map(row => <div key={row.key}>
                      <b>{row.name}</b>{row.hasVendorQuote ? <>
                        <span>對客金額 NT$ {money(row.sale)} − 廠商報價 NT$ {money(row.vendorQuote)}</span>
                        <strong>校正後利潤 NT$ {money(row.profit)}</strong>
                      </> : <><span>成本 NT$ {money(row.cost)} × {row.percent}%</span>
                        <strong>加價 NT$ {money(row.markup)}</strong></>}
                    </div>)}
                  </div> : <p>尚無計價項目</p>}
                </details>
              </section>
            </div>
            <div className="mt-4 grid gap-2 text-sm text-stone-700">
              {hasAmount(demolitionTotal) && <SummaryLine label="拆除工程" range={demolitionTotal} />}
              {hasAmount(cleaningTotal) && <SummaryLine label="清潔工程" range={cleaningTotal} />}
              {hasAmount(protectionTotal) && <SummaryLine label="保護工程" range={protectionTotal} />}
              {hasAmount(woodTotal) && <SummaryLine label="木作工程" range={woodTotal} />}
              {hasAmount(cabinetTotal) && <SummaryLine label="櫃體工程" range={cabinetTotal} />}
              {hasAmount(plumbingTotal) && <SummaryLine label="水電工程" range={plumbingTotal} />}
              {hasAmount(paintingTotal) && <SummaryLine label="油漆工程" range={paintingTotal} />}
              {hasAmount(flooringTotal) && <SummaryLine label="地板工程" range={flooringTotal} />}
              {hasAmount(masonryTotal) && <SummaryLine label="土水工程" range={masonryTotal} />}
              {hasAmount(cleanupTotal) && <SummaryLine label="清運廢棄物" range={cleanupTotal} />}
              {hasAmount(airConditioningTotal) && <SummaryLine label="空調工程" range={airConditioningTotal} />}
              {customTotals.filter((trade) => hasAmount(trade.subtotal)).map((trade) => <SummaryLine key={trade.id} label={trade.name || "自訂工程"} range={trade.subtotal} />)}
              <SummaryLine label="稅前工程總額" range={grandTotal} />
              {managementRate > 0 && <SummaryLine label="監管費" range={managementTotal} />}
              {invoiceNeeded && <SummaryLine label="發票稅金" range={invoiceTotal} />}
            </div>
            <button className="no-print mt-5 w-full rounded-lg bg-coffee px-4 py-4 text-base font-black text-white shadow-lg shadow-coffee/20" type="button" onClick={() => { setShowResult(true); setTimeout(() => document.getElementById("quote-result")?.scrollIntoView({behavior: "smooth", block: "start"}), 0); }}>
              查看報價明細
            </button>
          </div>
        </aside>
      </div>

      {showResult && (
        <section id="quote-result" className="print-card mt-5 rounded-lg border border-coffee/15 bg-creamSoft p-4 shadow-lg shadow-coffee/10 md:p-5">
          <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_auto] xl:items-start">
            <div>
              <p className="text-xs font-black uppercase tracking-normal text-cocoa">Estimate Result</p>
              <h2 className="mt-1 break-words text-3xl font-black text-coffee">{summaryTitle}</h2>
              <p className="mt-2 text-stone-600">以下摘要可列印或複製，方便傳給客戶或貼到 LINE。</p>
            </div>
            <div className="no-print grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:justify-end">
              <button className="rounded-md border border-coffee/20 bg-white px-3 py-2.5 text-sm font-bold text-coffee" type="button" onClick={copySummary}>{copied ? "已複製" : "複製文字"}</button>
              <button className="rounded-md border border-coffee/20 bg-white px-3 py-2.5 text-sm font-bold text-coffee" type="button" onClick={downloadOds}>下載 ODS</button>
              <button className="rounded-md border border-coffee/20 bg-white px-3 py-2.5 text-sm font-bold text-coffee" type="button" onClick={downloadExcel}>下載 Excel</button>
              <button className="rounded-md border border-coffee/20 bg-white px-3 py-2.5 text-sm font-bold text-coffee disabled:cursor-wait disabled:opacity-60" type="button" disabled={pdfDownloading} onClick={downloadPdf}>{pdfDownloading ? "產生 PDF…" : "下載 PDF"}</button>
              <button className="rounded-md bg-coffee px-3 py-2.5 text-sm font-bold text-white" type="button" onClick={() => window.print()}>列印摘要</button>
            </div>
          </div>
          <textarea className="no-print mt-4 min-h-56 w-full rounded-lg border border-coffee/15 bg-white p-4 text-sm leading-7 text-stone-800 shadow-inner shadow-coffee/5" readOnly value={summaryText} />
          <pre className="hidden print:block whitespace-pre-wrap break-words text-sm" style={{fontFamily: "inherit"}}>{summaryText}</pre>

          <div className="estimate-detail mt-5 overflow-hidden rounded-lg border border-neutral-300">
            <div className="border-b border-neutral-300 bg-neutral-200 px-4 py-3">
              <h3 className="text-lg font-black text-neutral-900">各工種估價明細</h3>
              <p className="mt-1 text-sm text-stone-600">{comparisonSafeMode ? "防比價模式已啟用：所有項目統一以 1 式及該項總價列示。" : "依目前填寫內容產生，備註會顯示於各項目右側。"}</p>
            </div>
            <table className="estimate-detail-desktop hidden md:table print:table w-full table-fixed border-collapse text-sm">
              <colgroup>
                {estimateDetailColumnWidths.map((width, index) => <col key={`${width}-${index}`} style={{ width }} />)}
              </colgroup>
              <thead className="bg-neutral-700 text-left text-white">
                <tr>
                  <th className="px-3 py-2.5">項目</th>
                  <th className="px-3 py-2.5 text-right">數量</th>
                  <th className="px-3 py-2.5">單位</th>
                  <th className="px-3 py-2.5 text-right">單價</th>
                  <th className="px-3 py-2.5 text-right">單項總價</th>
                  <th className="px-3 py-2.5">備註</th>
                </tr>
              </thead>
              <tbody>
                {estimateTradeGroups.map((tradeGroup) => (
                  <React.Fragment key={tradeGroup.key}>
                    <tr className="bg-neutral-300">
                      <td className="px-3 py-2 font-bold text-neutral-900" colSpan="6">{tradeGroup.trade}</td>
                    </tr>
                    {tradeGroup.areas.flatMap((areaGroup, areaIndex) =>
                      areaGroup.rows.map((row, index) => (
                        <tr key={`${areaIndex}-${index}`}>
                          <td className="break-words px-3 py-2.5 text-neutral-800">{formatNumberedEstimateItem(areaGroup, row)}</td>
                          <td className="px-3 py-2.5 text-right text-stone-700">{row.qty}</td>
                          <td className="px-3 py-2.5 text-stone-700">{row.unit}</td>
                          <td className="px-3 py-2.5 text-right text-stone-700">{row.unitPrice}</td>
                          <td className="px-3 py-2.5 text-right font-bold text-stone-800">NT$ {moneyRange(row.subtotal)}</td>
                          <td className="whitespace-normal break-words px-3 py-2.5 text-stone-700">{cleanNote(row.note)}</td>
                        </tr>
                      ))
                    )}
                    <tr className="bg-neutral-200">
                      <td className="px-3 py-3 text-right font-black text-neutral-900" colSpan="4">{tradeGroup.trade} 小計</td>
                      <td className="px-3 py-3 text-right font-black text-neutral-900">NT$ {moneyRange(tradeGroup.subtotal)}</td>
                      <td className="px-3 py-3"></td>
                    </tr>
                  </React.Fragment>
                ))}
              </tbody>
              <tfoot className="bg-neutral-700 text-white">
                <tr>
                  <td className="px-3 py-3 font-bold" colSpan="4">稅前工程總額</td>
                  <td className="px-3 py-3 text-right font-bold">NT$ {moneyRange(grandTotal)}</td>
                  <td className="px-3 py-3"></td>
                </tr>
                {managementRate > 0 && (
                  <tr>
                    <td className="px-3 py-3 font-bold" colSpan="4">監管費（{managementPercent}%）</td>
                    <td className="px-3 py-3 text-right font-bold">NT$ {moneyRange(managementTotal)}</td>
                    <td className="px-3 py-3"></td>
                  </tr>
                )}
                {invoiceNeeded && (
                  <tr>
                    <td className="px-3 py-3 font-bold" colSpan="4">發票稅金（5%）</td>
                    <td className="px-3 py-3 text-right font-bold">NT$ {moneyRange(invoiceTotal)}</td>
                    <td className="px-3 py-3"></td>
                  </tr>
                )}
                <tr className="bg-neutral-900">
                  <td className="px-3 py-4 text-base font-black" colSpan="4">{finalTotalLabel}</td>
                  <td className="px-3 py-4 text-right text-base font-black">NT$ {moneyRange(finalTotal)}</td>
                  <td className="px-3 py-4"></td>
                </tr>
              </tfoot>
            </table>
            <div className="estimate-detail-mobile md:hidden print:hidden">
              {estimateTradeGroups.map((tradeGroup) => (
                <section key={`mobile-${tradeGroup.key}`} className="border-b-2 border-neutral-300 last:border-b-0">
                  <h4 className="bg-neutral-300 px-4 py-3 font-bold text-neutral-900">{tradeGroup.trade}</h4>
                  {tradeGroup.areas.flatMap((areaGroup, areaIndex) =>
                    areaGroup.rows.map((row, index) => (
                      <article key={`${areaIndex}-${index}`} className="border-b border-neutral-300 px-4 py-3 last:border-b-0">
                        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                          <div>
                            <div className="text-xs font-bold text-stone-500">項目</div>
                            <div className="mt-1 break-words font-bold text-neutral-800">{formatNumberedEstimateItem(areaGroup, row)}</div>
                          </div>
                          <div className="text-right">
                            <div className="text-xs font-bold text-stone-500">單項總價</div>
                            <div className="mt-1 whitespace-nowrap font-black text-neutral-900">NT$ {moneyRange(row.subtotal)}</div>
                          </div>
                        </div>
                        <div className="mt-3 grid grid-cols-3 gap-3 border-t border-neutral-300 pt-3 text-sm">
                          <div><span className="font-bold text-stone-500">數量：</span><span className="text-stone-800">{row.qty}</span></div>
                          <div><span className="font-bold text-stone-500">單位：</span><span className="text-stone-800">{row.unit}</span></div>
                          <div><span className="font-bold text-stone-500">單價：</span><span className="text-stone-800">{row.unitPrice}</span></div>
                        </div>
                        {cleanNote(row.note) && (
                          <div className="mt-3 break-words border-t border-neutral-300 pt-3 text-sm leading-6 text-stone-700">
                            <span className="font-bold text-stone-500">備註：</span>{cleanNote(row.note)}
                          </div>
                        )}
                      </article>
                    ))
                  )}
                  <div className="flex items-center justify-between gap-3 bg-neutral-200 px-4 py-3 font-bold text-neutral-900">
                    <span>{tradeGroup.trade} 小計</span>
                    <span>NT$ {moneyRange(tradeGroup.subtotal)}</span>
                  </div>
                </section>
              ))}
              <div className="bg-neutral-700 px-4 py-3 text-white">
                <div className="flex items-center justify-between gap-3 py-1.5 font-bold">
                  <span>稅前工程總額</span><span>NT$ {moneyRange(grandTotal)}</span>
                </div>
                {managementRate > 0 && (
                  <div className="flex items-center justify-between gap-3 py-1.5 font-bold">
                    <span>{managementLabel}</span><span>NT$ {moneyRange(managementTotal)}</span>
                  </div>
                )}
                {invoiceNeeded && (
                  <div className="flex items-center justify-between gap-3 py-1.5 font-bold">
                    <span>發票稅金（5%）</span><span>NT$ {moneyRange(invoiceTotal)}</span>
                  </div>
                )}
                <div className="mt-2 flex items-center justify-between gap-3 border-t border-white/25 pt-3 text-base font-black">
                  <span>{finalTotalLabel}</span><span>NT$ {moneyRange(finalTotal)}</span>
                </div>
              </div>
            </div>
            <div className="no-print flex justify-end border-t border-neutral-300 bg-neutral-100 px-4 py-3">
              <button className="rounded-lg bg-neutral-700 px-4 py-3 font-bold text-white" type="button" onClick={copyDetail}>
                {copied ? "已複製" : "複製明細內容"}
              </button>
            </div>
          </div>
        </section>
      )}

      <footer className="mt-6 rounded-lg border border-coffee/15 bg-creamSoft/85 p-5 text-sm leading-7 text-stone-600">
        <b className="text-coffee">免責說明：</b>
        此為線上初估金額，實際報價仍需依現場丈量、材質選擇、施工條件與圖面內容為準。
      </footer>
      {quickAddTrades.some(([title]) => title === activeSection) && <div className="no-print fixed inset-x-0 bottom-0 z-50 px-3 pb-[calc(env(safe-area-inset-bottom,0px)+12px)]">
        <div className="mx-auto flex w-full max-w-[520px] items-end gap-2 rounded-lg border border-coffee/20 bg-white/95 p-2 shadow-xl shadow-coffee/20 backdrop-blur">
          <label className="min-w-0 flex-1 text-xs font-bold text-coffee">施工區域
            <select aria-label="新增項目的施工區域" className="mt-1 block w-full rounded-md border border-coffee/20 bg-cream px-3 py-2 text-sm" value={quickAddArea === "全室" || selectedAreas.includes(quickAddArea) ? quickAddArea : selectedAreas[0] || "全室"} onChange={(event) => setQuickAddArea(event.target.value)}>
              <option value="全室">全室</option>
              {selectedAreas.filter((area) => area !== "全室").map((area) => <option key={area} value={area}>{area}</option>)}
            </select>
          </label>
          <button type="button" onClick={addQuickTradeItem} className="flex h-10 shrink-0 items-center gap-2 rounded-md bg-coffee px-4 text-sm font-black text-white shadow-sm hover:bg-cocoa focus:outline-none focus:ring-2 focus:ring-wood">
            <span aria-hidden="true" className="text-lg leading-none">＋</span>新增項目
          </button>
        </div>
      </div>}
    </main>
    </WorkspaceContext.Provider>
    </VendorQuoteContext.Provider>
    </TradeSpaceContext.Provider>
  );
}

function SummaryLine({ label, range }) {
  if (!Number(range?.low || 0) && !Number(range?.high || 0)) return null;
  return (
    <div className="flex items-center justify-between gap-3 border-b border-coffee/10 py-2">
      <span>{label}</span>
      <span className="font-bold text-coffee">NT$ {moneyRange(range)}</span>
    </div>
  );
}

ReactDOM.createRoot(document.querySelector("#root")).render(<App />);

