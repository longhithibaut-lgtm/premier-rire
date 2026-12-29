// Assemble tout dans un seul fichier HTML, jouable hors ligne d’un double-clic.
import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';
const r = await build({ entryPoints: ['src/jeu.js'], bundle: true, minify: true, format: 'esm', write: false, target: 'es2022', legalComments: 'none' });
const police = (await readFile('node_modules/@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2')).toString('base64');
const css = `@font-face{font-family:"Bricolage Grotesque Variable";font-weight:200 800;font-display:swap;src:url(data:font/woff2;base64,${police}) format("woff2")}\n${await readFile('src/style.css', 'utf8')}`;
const html = (await readFile('index.html', 'utf8')).replace('/*STYLE*/', () => css).replace('/*SCRIPT*/', () => r.outputFiles[0].text.replaceAll('</script', '<\\/script'));
const sortie = process.argv[2] ?? 'Premier Rire.html'; // un autre nom permet d’essayer sans toucher à la version jouable
await writeFile(sortie, html); console.log(`${sortie} : ${(html.length / 1024).toFixed(0)} Ko`);
