// Test the exact bytes in the APK via an isolated, touch-enabled Chromium context.
// This checks web assets and UI, not Android's native runtime or system file chooser.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
let chromium;
for (const name of ['playwright', path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')]) {
  try { chromium = require(name).chromium; break } catch {}
}
if (!chromium) throw Error('Install Playwright to run the optional APK web-layer smoke test.');
const work = path.resolve(__dirname, '../../../安卓构建');
const apk = path.resolve(process.argv[2] || path.join(work, 'dist', 'SnowShrine-v0.3.0-android.apk'));
const origin = 'https://appassets.androidplatform.net';
const files = JSON.parse(execFileSync(process.env.PYTHON || 'python', ['-c',
  'import base64,json,sys,zipfile; z=zipfile.ZipFile(sys.argv[1]);print(json.dumps({"/"+p[7:]:base64.b64encode(z.read(p)).decode("ascii") for p in z.namelist() if p.startswith("assets/")}))',
  apk], {maxBuffer: 64*1024*1024, encoding:'utf8'}));
const policy = fs.readFileSync(path.join(__dirname, 'src/SnowActivity.java'), 'utf8')
  .match(/"Content-Security-Policy",([\s\S]*?)\), data\)/)[1]
  .match(/"[^"]+"/g).map(q => JSON.parse(q)).join('');
const mimes = {'.html':'text/html', '.css':'text/css', '.js':'text/javascript', '.png':'image/png', '.ico':'image/x-icon'};
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || (process.platform==='win32' ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' : undefined),
    headless:true, args:['--enable-webgl','--use-angle=default']
  });
  try {
    const page = await browser.newPage({isMobile:true, hasTouch:true,
      viewport:{width:840,height:390}, deviceScaleFactor:1.5});
    const errors = [];
    page.setDefaultTimeout(20000);
    page.on('pageerror', err => errors.push(err.message));
    page.on('console', msg => { if (msg.type()==='error') errors.push(msg.text()); });
    await page.route('**/*', async route => {
      const url = new URL(route.request().url()), rel = decodeURIComponent(url.pathname);
      if (url.origin !== origin || !Object.hasOwn(files,rel)) {
        errors.push('Unavailable offline resource: '+url.href);
        return route.abort();
      }
      await route.fulfill({status:200,contentType:mimes[path.extname(rel)],
        headers:{'Content-Security-Policy':policy}, body:Buffer.from(files[rel],'base64')});
    });
    await page.addInitScript(() => {
      window.SnowAndroid = {exportSave(text){window.exported = JSON.parse(text)}};
      localStorage.setItem('snow-1-lessons','1');
    });
    await page.goto(origin + '/index.html');
    const button = text => page.getByRole('button',{name:text,exact:true});
    await page.locator('#options').tap();
    await button('存档管理').tap();
    await button('导出存档').tap();
    assert.equal(await page.evaluate(() => window.exported?.format), 'snow-chapter-1');
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), button('导入存档').tap()]);
    await chooser.setFiles({name:'save.json', mimeType:'application/json',
      buffer:Buffer.from(await page.evaluate(() => JSON.stringify({...window.exported, lessons:2})))});
    await button('确认导入').tap();
    assert.equal(await page.evaluate(() => localStorage.getItem('snow-1-lessons')), '3');
    await page.locator('#practice').tap();
    await page.locator('[data-lesson="3"]').tap();
    await page.waitForSelector('#touch:not([hidden])');
    assert.equal(await page.locator('#touch button:visible').count(), 10);
    const obscured = await page.locator('#touch button').evaluateAll(controls => controls.filter(el => {
      const r=el.getBoundingClientRect();
      return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)!==el;
    }).map(el=>el.dataset.code));
    assert.deepEqual(obscured, []);
    await page.locator('#touch [data-code="KeyP"]').tap();
    await page.waitForSelector('#sheet[data-list="pause"]:not([hidden])');
    await page.evaluate(() => {
      for (const type of ['keydown','keyup']) window.dispatchEvent(
        new KeyboardEvent(type,{key:'Escape',code:'Escape',bubbles:true,cancelable:true}));
    });
    await page.waitForSelector('#touch:not([hidden])');
    await page.locator('#touch [data-code="Space"]').tap();
    await page.waitForTimeout(400);
    assert.equal(await page.locator('#error').isVisible(),false);
    assert.deepEqual(errors, []);
    console.log('APK assets, local-only policy, touch UI, save export/import, WebGL practice, pause & resume OK');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});

