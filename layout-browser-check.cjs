const {createServer} = require('node:http');
const {spawn} = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const root = __dirname;
const mime = {'.html':'text/html', '.js':'text/javascript', '.jsx':'text/javascript', '.css':'text/css', '.svg':'image/svg+xml', '.json':'application/json'};

async function main() {
  const server = createServer((req, res) => {
    const file = path.resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
    const target = file === root ? path.join(root, 'index.html') : file;
    if (!target.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
    fs.readFile(target, (error, data) => {
      if (error) { res.writeHead(404).end(); return; }
      res.writeHead(200, {'Content-Type': mime[path.extname(target)] || 'application/octet-stream'}).end(data);
    });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'kaiwo-layout-'));
  const edge = spawn(process.env.EDGE_PATH || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    ['--headless', '--disable-gpu', '--no-first-run', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'],
    {windowsHide:true, stdio:'ignore'});
  let ws;
  try {
    const portFile = path.join(profile, 'DevToolsActivePort');
    for (let i=0; i<150 && !fs.existsSync(portFile); i++) await delay(200);
    const port = fs.readFileSync(portFile, 'utf8').split('\n')[0];
    const pages = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    ws = new WebSocket(pages.find(page => page.type === 'page').webSocketDebuggerUrl);
    await new Promise((resolve,reject) => { ws.onopen=resolve; ws.onerror=reject; });
    let id=0; const pending = new Map();
    ws.onmessage = event => { const msg=JSON.parse(event.data); if (pending.has(msg.id)) { const [resolve,reject]=pending.get(msg.id); pending.delete(msg.id); msg.error ? reject(Error(msg.error.message)) : resolve(msg.result); } };
    const send = (method, params={}) => new Promise((resolve,reject) => { const key=++id; pending.set(key,[resolve,reject]); ws.send(JSON.stringify({id:key,method,params})); });
    const evaluate = async expression => (await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true})).result.value;
    await send('Page.enable');
    const draft = {selectedAreas:['客廳','主臥室'], customTrades:[{id:'trade',name:'拆除壁面工程',rows:[{id:'row',name:'輕隔間拆除清運工程',area:'客廳',qty:1,unit:'式',price:45000}]}]};
    await send('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.setItem('kaiwo-estimate-trial-v1',${JSON.stringify(JSON.stringify(draft))})`});
    await send('Page.navigate',{url:`http://127.0.0.1:${server.address().port}/`});
    for (let i=0; i<200 && !await evaluate(`!!document.querySelector('.trade-nav button')`); i++) await delay(200);
    assert.ok(await evaluate(`!!document.querySelector('.trade-nav button')`),'app did not load');
    await evaluate(`Array.from(document.querySelectorAll('.trade-nav button')).find(b=>b.textContent.includes('木作工程')).click()`);
    await delay(150);
    assert.ok(await evaluate(`!!document.querySelector('.hide-area')`), 'empty wood area has no hide control');
    await evaluate(`document.querySelector('.hide-area').click()`);
    await delay(150);
    assert.ok(await evaluate(`!!document.querySelector('.restore-areas') && JSON.parse(localStorage.getItem('kaiwo-estimate-trial-v1')).selectedAreas.length === 2`), 'hiding changed selected areas or restore is missing');
    await evaluate(`document.querySelector('.restore-areas').click()`);
    await delay(150);
    assert.ok(await evaluate(`!document.querySelector('.restore-areas') && !!document.querySelector('.hide-area')`), 'restore did not show empty areas');
    for (const width of [390, 1024, 1440, 1920]) {
      await send('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});
      for (const title of ['櫃體工程','木作工程','地板工程','土水工程','保護工程','清運廢棄物工程','水電工程','油漆工程','空調工程','自訂工程']) {
        await evaluate(`Array.from(document.querySelectorAll('.trade-nav button')).find(b=>b.textContent.replace(/^\\d+/, '').trim()===${JSON.stringify(title)}).click()`);
        await delay(80);
        if (width === 1440 && title !== '自訂工程' && title !== '木作工程' && title !== '櫃體工程') {
          await evaluate(`Array.from(document.querySelector('.work-panel:not([hidden])').querySelectorAll('button')).find(b=>b.textContent.trim().startsWith('新增'))?.click()`);
          await delay(100);
          assert.ok(await evaluate(`(() => { const draft=JSON.parse(localStorage.getItem('kaiwo-estimate-trial-v1')); return Object.values(draft).filter(Array.isArray).flat().every(row=>!row || !Object.hasOwn(row,'area') || typeof row.area==='string'); })()`), `${title} saved an invalid area`);
        }
        if (title !== '自訂工程') { await evaluate(`document.querySelector('[aria-label="新增項目的施工區域"]')?.closest('div')?.querySelector('button')?.click()`); await delay(80); }
        assert.ok(await evaluate(`Array.from(document.querySelectorAll('.entry-fields,.custom-entry-row')).some(e=>e.getClientRects().length)`),`${width}px ${title} has no visible fields`);
        if (title !== '木作工程') {
          assert.ok(await evaluate(`Array.from(document.querySelectorAll('.trade-item-tools')).some(e=>e.getClientRects().length && e.querySelector('textarea') && e.querySelector('.inline-subtotal'))`),`${width}px ${title} missing compact notes or subtotal`);
        }
        const issues = await evaluate(`Array.from(document.querySelectorAll('.entry-fields,.custom-entry-row,.custom-heading-actions')).filter(e=>e.getClientRects().length).flatMap(e=>{const p=e.getBoundingClientRect();return Array.from(e.querySelectorAll('input,select,button')).filter(x=>{const r=x.getBoundingClientRect();return r.width && (r.left<p.left-2 || r.right>p.right+2)}).map(x=>x.outerHTML.slice(0,100))})`);
        assert.deepEqual(issues,[],`${width}px ${title} overflow`);
        if (process.env.LAYOUT_SCREENSHOT && width === 1440 && title === '自訂工程') {
          await evaluate('window.scrollTo(0,0)'); await delay(200);
          const shot = await send('Page.captureScreenshot',{format:'png'});
          fs.writeFileSync(process.env.LAYOUT_SCREENSHOT,Buffer.from(shot.data,'base64'));
        }
      }
      process.stdout.write(`${width}px OK\n`);
    }
  } finally {
    ws?.close(); edge.kill(); server.close();
  }
}
main().catch(error => { console.error(error); process.exitCode=1; });
