import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('the terminal and host archive keep their field rules inside module IDs even at narrow container sizes',()=>{
  const sheet=readFileSync(new URL('../src/ember/ui/radio.css',import.meta.url),'utf8').replace(/\/\*[\s\S]*?\*\//g,'');
  const selectors=sheet.split(/[{}]/).filter(rule=>rule.trim() && !rule.includes(';'))
    .map(rule=>rule.trim()).filter(rule=>!/^@|^\d+%$/.test(rule));
  assert.ok(selectors.some(rule=>rule.includes('.dispatch-strip')));
  for(const group of selectors) {
    for(const selector of group.replace(/\((?:[^()]|\([^()]*\))*\)/g,'').split(/,\s*/)) {
      assert.match(selector,/^#(?:hud|top-bar|deployment-panel|mcp-|session-|archive-|start-screen)/,group);
    }
  }
  assert.doesNotMatch(sheet,/!important|#[a-f\d]{3,8}\b|(?:rgb|hsl)a?\(|backdrop-filter/i);
});
