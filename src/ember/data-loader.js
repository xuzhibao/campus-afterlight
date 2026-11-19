// 最小数据管线加载器：统一从 src/data/survival-data.json 加载物品、配方与战利品表（兼容 Node ESM 与 Vite 浏览器环境）

let rawData;
if (typeof process !== 'undefined' && process.versions?.node) {
  const fs = await import('node:fs');
  rawData = JSON.parse(
    fs.readFileSync(new URL('../data/survival-data.json', import.meta.url), 'utf8')
  );
} else {
  const mod = await import('../data/survival-data.json');
  rawData = mod.default || mod;
}

export const SURVIVAL_DATA = rawData;

export function loadSurvivalData() {
  return rawData;
}

export function getItemDefs() {
  return rawData.items;
}

export function getCraftRecipes() {
  return rawData.recipes;
}

export function getLootTables() {
  return rawData.lootTables;
}
