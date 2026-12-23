const contractBeforePayment = [
  [2, "工程範圍及材料", "乙方依甲方確認的圖說、規格、估價單及施工範圍施作；未列項目不含在本報價內。拆除後發現的漏水、壁癌、管線老化等隱蔽問題，修繕費另議。"]
];
const contractAfterPayment = [
  [6, "施工告知", "依法應申請室內裝修審查或許可者，應先辦理；材料及施工須符合法規，不得破壞防火避難設施、消防設備、防火區劃或主要構造。"],
  [7, "代辦及其他費用", "估價未列的社區管理費、裝修保證金、消防查驗、許可、規費及專業簽證費由甲方負擔；代墊費用憑單據核實結算。"],
  [8, "工程追加及變更", "原項目增減依估價單單價計算；新增項目及替代材料的價差另議。變更內容、價款及付款方式由雙方書面確認後施作。"],
  [9, "供料及他包配合", "甲方或其指定第三方供料或施工延誤，或因變更、供貨異常、社區限制影響進度時，乙方應通知甲方，工期按實際受影響日數順延。甲方自購品的品質及產品保固由供應商負責。"],
  [10, "不可抗力", "因天災等不可抗力影響施工，工期按實際受影響日數順延。"],
  [11, "工程驗收", "乙方完工後書面通知甲方，甲方應於送達翌日起 10 日內會同驗收；無正當理由且經兩次書面催告仍未會驗者，推定完成驗收。乙方應限期修繕承攬範圍的瑕疵並複驗；經催告仍未修繕者，甲方得依法另請他人修繕並請求必要費用。上述約定不影響依法得主張的瑕疵擔保權利。"],
  [12, "二次進場與費用", "若因業主或設計師自備五金、材料延誤，或其他廠商未按期配合而須二次進場，施工方應書面通知。二次進場不計入原施工進度，另排工期；費用另行報價，經雙方確認後收取。已到期工程款（含尾款）仍按原約定支付。"],
  [13, "違約處理", "可歸責於乙方的完工延誤，或甲方經書面催告後仍逾期付款，各按日以工程總價千分之一計算違約金，上限各為工程總價 10%。乙方逾期違約金得自工程款扣除；甲方逾期未付到期進度款時，乙方得暫停後續施工，工期按實際影響順延。"],
  [14, "保固", "自驗收完成日起保固一年，乙方負責修復保固範圍內的瑕疵。自然耗損、消耗品、不可抗力、使用或保管不當及第三方施工或自行修改所致的損害不在此限；不影響法定權利。"],
  [15, "通知送達", "以雙方書面約定的地址為準；變更須書面通知。因拒收或無法送達退回兩次者，以最後退件日推定已通知，並宜以約定的簡訊或電子郵件補充通知。"]
];
const defaultContractStages = ["簽訂合約", "工程進度", "工程進度", "工程進度", "驗收完成"].map((name, i) => ({id: "default-"+i, name, percent: ""}));
const contractPriceClause = "本估價自報價日起 30 日內有效；逾期遇價格變動得另行報價。各項單價以未稅列示，是否加計 5% 依估價設定。";
const contractPaymentHeaders = ["期別", "付款條件", "金額占比", "金額（NT$）"];
const contractPaymentInstruction = "甲方按表列條件及雙方確認的期限，以現金或匯款支付。";
const contractMoney = amount => amount.toLocaleString("zh-TW");
const previewNumber = (value) => value === "" || value == null ? null : Number(value);
function calculatePreviewPayments(total, stages, overrides) {
  const earlier = stages.slice(0, -1).map(stage => {
    const percent = previewNumber(stage.percent);
    return previewNumber(overrides[stage.id]) ?? (percent === null ? null : Math.round(total * percent / 100));
  });
  const earlierSum = earlier.reduce((sum, amount) => sum + (amount ?? 0), 0);
  const valid = Number.isSafeInteger(total) && total >= 0 &&
    earlier.every(amount => amount === null || (Number.isSafeInteger(amount) && amount >= 0));
  const excess = valid ? Math.max(0, earlierSum - total) : 0;
  const balance = valid && excess === 0 ? total - earlierSum : null;
  return { earlier, earlierSum, balance, valid, excess, incomplete: earlier.includes(null) };
}
const paymentStageName = (stage, last) => last && !stage.name.includes("尾款") ? `${stage.name.trim()}（尾款）` : stage.name.trim();
function contractPreviewDate(now = new Date()) {
  return new Intl.DateTimeFormat("zh-TW", {
    calendar: "gregory", timeZone: "Asia/Taipei", year: "numeric", month: "2-digit", day: "2-digit"
  }).format(now);
}

function wholePaymentShare(amount, total, last) {
  const percent = amount * 100 / total;
  return Number.isInteger(percent) ? `${percent}%` : last ? "依餘額" : "依金額";
}

function buildContractDocument({total, totalLabel = "工程總價", stages = [], overrides = {}, includeSigning = false,
  includeRepresentative = false, customerName = "", customerPhone = "", contractorPhone = "", now = new Date()}) {
  const named = stages.filter(stage => stage.name.trim());
  const active = named.length ? named : defaultContractStages;
  const {earlier, balance, valid} = calculatePreviewPayments(total, active, overrides);
  const sectionText = ([number, title, text]) => `${number}．${title}：${text}`;
  const totalText = Number.isSafeInteger(total) && total >= 0 ? `NT$ ${contractMoney(total)}` : "—";
  return {
    clauses: [...contractBeforePayment.map(sectionText), `4．工程總價與付款辦法：${contractPriceClause} ${totalLabel}：${totalText}。`,
      ...contractAfterPayment.map(sectionText)],
    payments: (named.length ? active : []).map((stage,i) => {
      const last = i === active.length - 1;
      const amount = last ? balance : earlier[i];
      return [`第 ${i+1} 期`, paymentStageName(stage, last), valid && amount !== null && total > 0
        ? wholePaymentShare(amount, total, last) : "—",
        Number.isSafeInteger(amount) && amount >= 0 ? contractMoney(amount) : "—"];
    }),
    signing: includeSigning ? {
      owner: [["姓名",customerName],["身分證字號",""],["聯絡電話",customerPhone]],
      contractor: [["公司名稱","楷沃室內裝修有限公司"], ...(includeRepresentative ? [["負責人姓名","蕭丞鍇"]] : []),
        ["統一編號","61982731"],["地址","新北市永和區永和路二段 206 號"],["聯絡電話",contractorPhone]]
    } : null,
    date: contractPreviewDate(now)
  };
}

function SigningPreview({customerName, customerPhone, contractorPhone, internal, includeRepresentative, onRepresentativeChange}) {
  const line = "block w-full min-w-0 rounded-none border-0 border-b border-stone-500 bg-transparent px-1 py-2";
  return <div>
    <h3 id="signing-preview-heading" tabIndex={-1} className="text-lg font-bold">立約雙方簽署</h3>
    <p className="mt-1 text-sm text-stone-600">簽署欄位可試填，但不儲存、不送出，也不會完成線上簽約。</p>
    <div className="mt-5 grid gap-6 sm:grid-cols-2">
      <div className="grid content-start gap-4">
        <h4 className="border-b border-stone-500 pb-2 font-bold">甲方｜屋主</h4>
        <label className="block">姓名
          <input className={line} type="text" maxLength={60} autoComplete="off" defaultValue={customerName} />
        </label>
        <label className="block">身分證字號
          <input className={line} type="text" maxLength={10} autoComplete="off" autoCapitalize="characters" spellCheck={false} />
        </label>
        <label className="block">聯絡電話
          <input className={line} type="tel" maxLength={40} autoComplete="off" defaultValue={customerPhone} />
        </label>
      </div>
      <div>
        <h4 className="border-b border-stone-500 pb-2 font-bold">乙方｜承攬人</h4>
        {internal && <label className="mt-4 inline-flex items-center gap-2 text-sm">
          <input type="checkbox" checked={includeRepresentative} onChange={e => onRepresentativeChange(e.target.checked)} />
          帶入負責人姓名
        </label>}
        <dl className="mt-4 grid gap-3">
          <div><dt className="text-sm">公司名稱</dt><dd className={line}>楷沃室內裝修有限公司</dd></div>
          {includeRepresentative && <div>
            <dt className="text-sm">負責人姓名</dt>
            <dd className={line}>蕭丞鍇</dd>
          </div>}
          <div><dt className="text-sm">統一編號</dt><dd className={line}>61982731</dd></div>
          <div><dt className="text-sm">地址</dt><dd className={line}>新北市永和區永和路二段 206 號</dd></div>
          <div><dt className="text-sm">聯絡電話</dt><dd className={line}>{contractorPhone}</dd></div>
        </dl>
      </div>
    </div>
  </div>;
}

function ContractPreview({mode, onClose, basicInfo, customerName, customerPhone, contractorPhone, finalTotal, totalLabel, stages,
  totalOverride, setTotalOverride, overrides, setOverrides, includeRepresentative, setIncludeRepresentative, includeSigning, setIncludeSigning}) {
  const open = mode !== null;
  const internal = mode === "internal";
  const dialog = React.useRef(null);
  const signing = React.useRef(null);
  React.useEffect(() => {
    if (open && !dialog.current.open) dialog.current.showModal();
    if (!open && dialog.current.open) dialog.current.close();
  }, [open]);
  const rows = stages.filter(stage => stage.name.trim());
  const activeRows = rows.length ? rows : defaultContractStages;
  const total = previewNumber(totalOverride) ?? Math.round(finalTotal);
  const {earlier, earlierSum, balance, valid, excess, incomplete} = calculatePreviewPayments(total, activeRows, overrides);
  const displayedRows = internal ? activeRows : rows.length ? activeRows : [];
  const money = amount => amount.toLocaleString("zh-TW");
  const input = "w-full min-w-0 rounded border border-stone-400 bg-white px-2 py-2";
  const clauses = (items) => items.map(([n, name, sentence]) => <section key={n}>
    <h3 className="font-bold">{n}．{name}</h3><p>{sentence}</p>
  </section>);
  return <dialog ref={dialog} onClose={onClose} className="m-auto max-h-[90vh] w-[min(94vw,840px)] rounded-lg border border-stone-500 bg-white p-0 text-stone-900 backdrop:bg-black/60">
    <div className="sticky top-0 flex items-center justify-between gap-3 bg-stone-900 px-5 py-3 text-white">
      <h2 className="text-lg font-bold">估價條款與說明｜{internal ? "內部試算" : "客戶版預覽"}</h2>
      <div className="flex shrink-0 flex-wrap gap-2">
        {includeSigning && <button type="button" className="rounded border px-3 py-1" onClick={() => {
          signing.current?.querySelector("h3")?.focus({preventScroll: true});
          signing.current?.scrollIntoView({block: "end"});
        }}>簽署區</button>}
        <button type="button" className="rounded border px-3 py-1" onClick={onClose}>關閉</button>
      </div>
    </div>
    <div className="grid gap-5 px-5 py-5 leading-relaxed">
      <p className="rounded bg-stone-100 p-3 text-sm">甲方為委託方，乙方為施工方。{internal ? "手動金額只調整條款和付款表，不改動工程明細。" : "此處可核對客戶版內容。"}</p>
      {basicInfo.length > 0 && <section><h3 className="font-bold">1．基本資料</h3>
        {basicInfo.map(([label, value]) => <p key={label}>{label}：{value}</p>)}
      </section>}
      {clauses(contractBeforePayment)}
      <section className="grid gap-3">
        <h3 className="font-bold">4．工程總價與付款辦法</h3>
        <p>{contractPriceClause}</p>
        {internal ? <><label className="grid max-w-xs gap-1">{totalLabel}（NT$）
          <input className={input} type="number" min="0" step="1" value={totalOverride === "" ? Math.round(finalTotal) : totalOverride} onChange={e=>setTotalOverride(e.target.value)} />
        </label>
        <p className="text-sm">估價 App 金額：NT$ {money(Math.round(finalTotal))}。</p></> :
          <p className="font-bold">{totalLabel}：{Number.isSafeInteger(total) && total >= 0 ? `NT$ ${money(total)}` : "—"}</p>}
      </section>
      {clauses(contractAfterPayment)}
      <section className="grid gap-3 border-t border-stone-400 pt-4">
        <h3 className="font-bold">款項期別</h3>
        {internal && <p className="text-sm">前面各期依估價比例帶入，可手動修改；最後一期自動補足工程總價。</p>}
        {internal && !rows.length && <p className="text-sm">尚未設定付款比例，可到「付款方式」設定，或直接填前四期金額。</p>}
        {displayedRows.length > 0 && <div className="overflow-x-auto"><table className="w-full min-w-[440px] border-collapse text-left">
          <thead className="bg-stone-100"><tr>{contractPaymentHeaders.map(header => <th key={header} className="p-2">{header}</th>)}</tr></thead>
          <tbody>{displayedRows.map((stage, i)=>{
            const last = i === activeRows.length - 1;
            const amount = last ? balance : earlier[i];
            return <tr key={stage.id} className={last ? "bg-stone-100 font-bold" : "border-b border-stone-200"}>
            <td className="p-2">第 {i+1} 期</td><td className="p-2">{internal ? stage.name + (last ? "（自動尾款）" : "") : paymentStageName(stage, last)}</td>
            <td className="p-2">{valid && amount !== null && total > 0 ? wholePaymentShare(amount, total, last) : "—"}</td>
            <td className="w-36 p-2">{!internal ? (Number.isSafeInteger(amount) && amount >= 0 ? money(amount) : "—") : last ? <output aria-label="自動尾款">{amount === null ? "—" : money(amount)}</output> : <input aria-label={`第 ${i+1} 期金額`} className={input} type="number" min="0" step="1" value={overrides[stage.id] ?? amount ?? ""} onChange={e=>{
              const value = e.target.value;
              setOverrides(previous => ({...previous, [stage.id]: value || undefined}));
            }}/>}</td>
          </tr>})}</tbody>
        </table></div>}
        {internal && <><p role="status">{!valid ? "請輸入 0 元以上的整數金額。" : excess > 0 ?
          `前面各期合計 NT$ ${money(earlierSum)}，超出工程總價 NT$ ${money(excess)}，請修正後再計算尾款。` :
          `各期合計：NT$ ${money(total)}${incomplete ? "（未填的期款暫以 0 元試算）" : total > 0 ? "（總價的 100%）" : ""}`}</p>
        <div><button type="button" className="rounded border border-stone-500 px-3 py-1" onClick={()=>{setTotalOverride("");setOverrides({});}}>恢復估價帶入</button></div></>}
        {(!internal && !displayedRows.length) ? <p>簽約訂金及各期工程款依雙方約定支付。</p> : <p>{contractPaymentInstruction}</p>}
      </section>
      {internal && <label className="flex items-center gap-2 border-t border-stone-400 pt-4 font-bold">
        <input type="checkbox" checked={includeSigning} onChange={e => setIncludeSigning(e.target.checked)} />
        提供電子版立約雙方簽署
      </label>}
      {includeSigning && <section ref={signing} aria-labelledby="signing-preview-heading" className="scroll-mt-24 border-t-2 border-stone-500 pt-5">
        {open && <SigningPreview customerName={customerName} customerPhone={customerPhone} contractorPhone={contractorPhone} internal={internal}
          includeRepresentative={includeRepresentative} onRepresentativeChange={setIncludeRepresentative} />}
      </section>}
      <footer className="border-t border-stone-300 pt-3 text-right text-sm text-stone-600">
        日期：{contractPreviewDate()}
      </footer>
    </div>
  </dialog>;
}
