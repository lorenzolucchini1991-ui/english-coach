// Genera le icone PNG dall'SVG (eseguire una volta: node tests/e2e/render-icons.mjs).
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const svg = readFileSync(new URL('../../icons/icon.svg', import.meta.url), 'utf8');
const b = await chromium.launch();
for (const [name, size] of [['icon-192.png', 192], ['icon-512.png', 512], ['apple-touch-icon.png', 180]]) {
  const p = await b.newPage({ viewport: { width: size, height: size } });
  await p.setContent(`<style>html,body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
  await p.screenshot({ path: new URL(`../../icons/${name}`, import.meta.url).pathname, omitBackground: true });
}
await b.close();
