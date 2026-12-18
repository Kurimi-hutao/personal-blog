// Import only the static production build. Run from the blog root.
import { copyFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';

if (!process.argv[2]) throw new Error('Pass the path to the QuantumLab dist directory');
const source = resolve(process.argv[2]);
const target = fileURLToPath(new URL('../quantumlab/', import.meta.url));
const html = await readFile(join(source, 'index.html'), 'utf8');
if (!html.includes('QuantumLab') || !html.includes('src="./assets/') || !html.includes('<html lang="zh-CN">')) {
  throw new Error('Expected a QuantumLab build with relative asset URLs');
}
const files = ['mark.svg', 'LICENSE.txt', 'THIRD_PARTY_NOTICES.txt'];
const assets = await readdir(join(source, 'assets'), { withFileTypes: true });
if (!assets.some(entry => entry.name.startsWith('worker-'))) throw new Error('Missing sandbox worker');
for (const item of assets) {
  if (!item.isFile() || !/^[\w.-]+\.(?:js|css|woff2?|ttf)$/.test(item.name)) throw new Error(item.name);
  files.push('assets/' + item.name);
}
await mkdir(join(target, 'assets'), { recursive: true });
for (const file of files) await copyFile(join(source, file), join(target, file));
await writeFile(join(target, 'index.html'), html
  .replace('<html lang="zh-CN">', '<html lang="zh-CN" data-portfolio>')
  .replace('</title>', `</title>
    <link rel="canonical" href="https://joestarzhang.cn/quantumlab/" />
    <meta name="description" content="在 QuantumLab 里观察双缝干涉、旋转氢原子轨道、搭建量子线路。21 个交互实验配有中英文推导和可复算数据。" />`));
console.log('QuantumLab imported', files.length + 1, 'files');
