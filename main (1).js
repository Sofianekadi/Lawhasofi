const { app, BrowserWindow, Menu, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.quit();
let win;
function create() {
  Menu.setApplicationMenu(null);
  win = new BrowserWindow({
    width: 1400, height: 900, show: false, autoHideMenuBar: true,
    icon: path.join(__dirname, 'icon.ico'),
    webPreferences: { contextIsolation: true, spellcheck: false }
  });
  win.maximize(); win.show();
  win.loadFile(path.join(__dirname, 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) { shell.openExternal(url); return { action: 'deny' }; }
    return { action: 'allow' };
  });
  if (process.env.LAWHA_SMOKE) smoke(process.env.LAWHA_SMOKE);
}
/* وضع الفحص الآلي: يشغّل التطبيق ويلتقط صورة ويكتب النتيجة ثم يغلق */
function smoke(dir) {
  const out = (n, d) => { try { fs.writeFileSync(path.join(dir, n), d); } catch (e) {} };
  win.webContents.on('did-fail-load', (e, code, desc) => { out('result.json', JSON.stringify({ ok: false, loadError: desc })); app.exit(1); });
  win.webContents.on('did-finish-load', async () => {
    const res = { ok: false };
    try {
      await new Promise(r => setTimeout(r, 3500));
      const js = `(async()=>{const o={};const w=ms=>new Promise(r=>setTimeout(r,ms));
        o.modules=!!(window.__v36&&window.__v36fl&&window.__v30);
        try{window.__v30.openTool('og');await w(600);
          o.ogButton=!!document.querySelector('#ogS [data-og=fl]');
          document.querySelector('#ogS [data-og=fl]').click();await w(700);
          o.langList=!!document.querySelector('#flS');
          const b=document.querySelector('#flS [data-fl=open]');if(b){b.click();await w(1200);o.langDoc=!!document.querySelector('.te-fl')}
        }catch(e){o.error=String(e)}
        o.readers=!!(window.__v36&&window.__v36.grid&&window.__v36.ocr);
        return o})()`;
      Object.assign(res, await win.webContents.executeJavaScript(js));
      res.ok = !!(res.modules && res.ogButton && res.langList && res.langDoc && res.readers);
      const img = await win.webContents.capturePage();
      out('screen.png', img.toPNG());
    } catch (e) { res.exception = String(e); }
    out('result.json', JSON.stringify(res, null, 1));
    app.exit(res.ok ? 0 : 1);
  });
}
app.whenReady().then(create);
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit());
