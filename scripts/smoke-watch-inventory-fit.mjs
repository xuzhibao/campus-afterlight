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
// Stacks can merge on pickup; compare inventory by type and actual piece counts.
async function inventory(page) {
  return page.evaluate(() => Object.fromEntries(['bag','nearby'].map(side => {
    const panel = document.querySelector('[data-win=' + side + ']');
    const rows = [...panel.querySelectorAll('.itemrow')];
    const items = {};
    for (const row of rows) {
      const type = row.dataset.type;
      items[type] = (items[type] ?? 0) + Number(row.querySelector('.num').textContent);
    }
    return [side, {rows:rows.length, weight:panel.querySelector('.weight').textContent,
      count:Object.values(items).reduce((sum,n) => sum + n, 0), items}];
  })));
}

async function tabAndActivate(page, button) {
  await page.locator('[data-win=nearby] .sort').focus();
  await page.keyboard.press('Tab');
  // A scrollable inventory with no focusable rows can be a native tab stop.
  // Keep that keyboard scroll target and advance once from the list, if present.
  const viaList = await page.locator('[data-win=nearby] .itemlist:focus').count() === 1;
  if (viaList) await page.keyboard.press('Tab');
  assert.ok(await button.evaluate(el => el === document.activeElement), 'keyboard focus');
  console.log('keyboard', await button.innerText(), viaList ? 'sort → list → button' : 'sort → button');
  await page.keyboard.press('Enter');
}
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
    const action = await button.innerText();
    assert.match(action, /搜刮（8\.5秒）/);
    const entry = await page.locator('script[type=module][src]').first().evaluate(e => new URL(e.src).pathname);
    const samples = [await measure(page, 'open')];
    const gate = await button.elementHandle();
    const panel = page.locator('[data-win=nearby]');
    assert.equal(await panel.locator('.weight').innerText(),'未清点');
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
      await tabAndActivate(page, button);
    }
    await page.locator('#queue:not(.hidden) #qname').filter({hasText:'搜刮'}).waitFor({state:'visible'});
    if (width === 1366) {
      await page.waitForFunction(() => parseFloat(document.querySelector('#qprogress').style.width) > 30);
      assert.ok(await gate.evaluate(el => el.isConnected && el === document.activeElement), 'search lost keyboard focus');
    }
    await page.locator('[data-win=nearby] .itemrow').first().waitFor({state:'visible'});
    const take = page.locator('[data-win=nearby] .takeAll');
    assert.ok(await take.isEnabled());
    assert.ok(await take.evaluate(el => {
      const r = el.getBoundingClientRect();
      return r.bottom <= innerHeight && el.contains(document.elementFromPoint(r.x + r.width/2, r.y + r.height/2));
    }));
    const found = await page.locator('[data-win=nearby] .itemrow').count();
    assert.equal(found,31);
    const before = await inventory(page);
    assert.equal(await panel.locator('.selectedcount').innerText(),'剩余 ' + before.nearby.count + ' 件');
    console.log('found',width,found,before.nearby.count,before.bag.weight,before.nearby.weight);
    await page.mouse.move(1,1);
    await page.locator('[data-win=nearby] .itemrow').first().hover();
    const tip = page.locator('#tooltip:not(.hidden)');
    await tip.waitFor({state:'visible'});
    const description = await tip.boundingBox();
    assert.ok(description.x >= 8 && description.y >= 8 && description.y + description.height <= page.viewportSize().height - 8);
    assert.ok(description.x + description.width <= samples.at(-1).windows[1].left - 8);
    await page.screenshot({path:resolve(dir,width + '-found.png')});
    if (width === 854) {
      const r = await take.boundingBox();
      await page.mouse.click(r.x + r.width/2,r.y + r.height/2);
    } else {
      await tabAndActivate(page, take);
    }
    await page.locator('#queue:not(.hidden) #qname').filter({hasText:'转移'}).waitFor({state:'visible'});
    // All 31 transfers run serially, one simulation job per stack.
    await page.locator('#queue.hidden').waitFor({state:'attached', timeout:600000});
    const after = await inventory(page);
    console.log('picked up',width,after.bag.count-before.bag.count,after.bag.weight,'left',after.nearby.count);
    await page.screenshot({path:resolve(dir,width + '-picked.png')});
    assert.deepEqual(errors,[]);
    report.push({entry,width,height,samples,action,found,description,before,after});
    await writeFile(resolve(dir,'results.json'), JSON.stringify(report,null,2)+'\n');
    const combined = {...before.bag.items};
    for (const [type,n] of Object.entries(before.nearby.items)) combined[type] = (combined[type] ?? 0) + n;
    assert.deepEqual(after.bag.items, combined);
    assert.equal(after.nearby.count,0);
    assert.equal(await panel.locator('.selectedcount').innerText(),'余量 0 件');
    assert.equal(await panel.locator('.empty').innerText(),'这里已无物资');
    assert.ok((await panel.locator('.containerchoice option:checked').innerText()).endsWith('已空'));
    assert.ok(await take.isDisabled());
    await ctx.close();
  }
} finally { await browser.close(); }
