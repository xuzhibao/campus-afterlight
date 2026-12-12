// Real west desk, clean profiles. A locator.click can auto-scroll a clipped
// control into view, so measure and hit-test its centre before any input.
import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const url = new URL(process.argv[2]);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) && url.pathname === '/' && !url.search);
const dir = resolve(process.argv[3]);
await mkdir(dir, {recursive:true});
const lib = await import(process.env.PLAYWRIGHT_MODULE ? pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE)).href : 'playwright');
const browser = await (lib.chromium ?? lib.default.chromium).launch({
  executablePath:process.env.CHROMIUM_PATH, headless:true,
  args:process.env.EMBER_SWIFTSHADER ? ['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] : []
});

const report = [];
async function measure(page, label) {
  const sample = await page.evaluate(() => {
    const rect = el => {
      const {left,top,right,bottom} = el.getBoundingClientRect();
      return {left,top,right,bottom};
    };
    const windows = ['bag','nearby'].map(key => rect(document.querySelector('[data-win=' + key + ']')));
    const button = document.querySelector('[data-container-action=search]');
    const box = rect(button);
    const x = (box.left + box.right) / 2, y = (box.top + box.bottom) / 2;
    return {width:innerWidth, height:innerHeight, windows, box, x, y,
      hit:button.contains(document.elementFromPoint(x,y)) && !button.disabled};
  });
  for (const r of [...sample.windows, sample.box]) {
    assert.ok(r.left >= 0 && r.right <= sample.width && r.top >= 0 && r.bottom <= sample.height, JSON.stringify(sample));
  }
  assert.ok(sample.hit, label);
  assert.ok(sample.windows[0].right <= sample.windows[1].left, label);
  console.log(label, sample.width, sample.height, sample.windows[1], 'search', sample.x, sample.y);
  return {label,...sample};
}

try {
  for (const [width,height] of [[854,480],[1366,768]]) {
    const ctx = await browser.newContext({viewport:{width,height},locale:'zh-CN'});
    const page = await ctx.newPage(), errors = [];
    page.setDefaultTimeout(300000);
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(url.href,{waitUntil:'domcontentloaded'});
    await page.locator('#loading.hidden').waitFor({state:'attached'});
    await page.locator('#btn-newgame').click();
    await page.locator('#grid-task[data-west-phase=slip]').waitFor({state:'visible'});
    await page.locator('#world').focus();
    await page.keyboard.press('i');
    const button = page.locator('[data-container-action=search]');
    await button.waitFor({state:'visible'});
    const entry = await page.locator('script[type=module][src]').first().evaluate(e => new URL(e.src).pathname);
    const samples = [await measure(page, 'open')];
    await page.screenshot({path:resolve(dir, width + '-open.png')});
    if (width === 854) {
      const fold = page.locator('[data-win=nearby] .mini');
      await fold.click();
      const r = await page.locator('[data-win=nearby] header').boundingBox();
      await page.mouse.move(r.x + 25, r.y + 10);
      await page.mouse.down();
      await page.mouse.move(r.x + 25, height - 55);
      await page.mouse.up();
      await fold.click();
      const restored = await measure(page,'unfold');
      samples.push(restored);
      await page.mouse.click(restored.x,restored.y);
    } else {
      assert.equal(samples[0].windows[1].top,260);
      await page.setViewportSize({width:854,height:480});
      await page.waitForFunction(() => document.querySelector('[data-win=nearby]').getBoundingClientRect().bottom <= innerHeight);
      samples.push(await measure(page, 'resize'));
      await button.focus();
      await page.keyboard.press('Enter');
    }
    await page.locator('[data-win=nearby] .itemrow').first().waitFor({state:'visible'});
    const take = page.locator('[data-win=nearby] .takeAll');
    assert.ok(await take.isEnabled());
    assert.ok(await take.evaluate(el => {
      const r = el.getBoundingClientRect();
      return r.bottom <= innerHeight && el.contains(document.elementFromPoint(r.x + r.width/2, r.y + r.height/2));
    }));
    const found = await page.locator('[data-win=nearby] .itemrow').count();
    await page.mouse.move(1,1);
    await page.locator('[data-win=nearby] .itemrow').first().hover();
    const tip = page.locator('#tooltip:not(.hidden)');
    await tip.waitFor({state:'visible'});
    const description = await tip.boundingBox();
    assert.ok(description.x >= 8 && description.y >= 8 && description.y + description.height <= page.viewportSize().height - 8);
    assert.ok(description.x + description.width <= samples.at(-1).windows[1].left - 8);
    await page.screenshot({path:resolve(dir,width + '-found.png')});
    assert.deepEqual(errors,[]);
    report.push({entry,width,height,samples,found,description});
    await writeFile(resolve(dir,'results.json'), JSON.stringify(report,null,2)+'\n');
    await ctx.close();
  }
} finally { await browser.close(); }
