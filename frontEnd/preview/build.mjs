import { build } from 'vite';
import react from '@vitejs/plugin-react';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
await build({
  root: raiz,
  configFile: false,
  plugins: [react()],
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: {
    outDir: 'dist-preview',
    emptyOutDir: true,
    cssCodeSplit: false,
    lib: { entry: path.join(raiz, 'preview/main.jsx'), name: 'SeguridadVistaPrevia', formats: ['iife'], fileName: () => 'preview.js', cssFileName: 'preview' },
  },
});
const javascript = await readFile(path.join(raiz, 'dist-preview/preview.js'), 'utf8');
let css = await readFile(path.join(raiz, 'dist-preview/preview.css'), 'utf8');
css = css.replace(/@import\s*url\([^)]*fonts\.googleapis[^)]*\);?/g, '');
const html = `<!doctype html><html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Seguridad Patrimonial · Vista previa ERPHSE</title><style>${css}</style></head><body><div id="root"></div><script>${javascript.replace(/<\/script/gi, '<\\/script')}</script></body></html>`;
const entrega = path.resolve(raiz, '../../entrega-seguridad');
const vista = path.resolve(raiz, '../../erp-seguridad-preview');
await mkdir(entrega, { recursive: true });
await mkdir(path.join(vista, 'dist'), { recursive: true });
await mkdir(path.join(vista, '.openai'), { recursive: true });
await writeFile(path.join(entrega, 'SeguridadPatrimonial_VistaPrevia.html'), html);
await writeFile(path.join(vista, 'dist/index.html'), html);
await writeFile(path.join(vista, '.openai/hosting.json'), JSON.stringify({ static: { directory: 'dist' } }));
console.log('Vista previa autónoma generada.');
