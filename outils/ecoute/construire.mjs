// Assemble ecoute.html, la page où l’on écoute chaque son. Même méthode que build.mjs : npm run ecoute
import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ici = dirname(fileURLToPath(import.meta.url)), racine = resolve(ici, '../..').replaceAll('\\', '/');
const r = await build({ stdin: { contents: (await readFile(`${ici}/page.js`, 'utf8')).replaceAll('RACINE', racine), resolveDir: racine, loader: 'js' }, bundle: true, minify: true, format: 'esm', write: false, target: 'es2022', legalComments: 'none' });
const police = (await readFile(`${racine}/node_modules/@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2`)).toString('base64');
const css = `@font-face{font-family:"Bricolage Grotesque Variable";font-weight:200 800;font-display:swap;src:url(data:font/woff2;base64,${police}) format("woff2")}\n${await readFile(`${ici}/page.css`, 'utf8')}`;
const html = (await readFile(`${ici}/page.html`, 'utf8')).replace('/*STYLE*/', () => css).replace('/*SCRIPT*/', () => r.outputFiles[0].text.replaceAll('</script', '<\\/script'));
await writeFile(`${racine}/ecoute.html`, html); console.log(`ecoute.html : ${(html.length / 1024).toFixed(0)} Ko`);
