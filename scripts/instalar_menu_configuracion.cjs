// Agrega la navegación sin reemplazar el App.jsx del proyecto.
const fs = require('node:fs');
const archivo = 'frontEnd/src/App.jsx';
let texto = fs.readFileSync(archivo, 'utf8');
if (texto.includes('tab="configuraciones"')) {
  console.log('El menú Configuraciones ya existe; no se modificó el archivo.');
  process.exit(0);
}
const nl = texto.includes('\r\n') ? '\r\n' : '\n';
function insertarUnaVez(nombre, patron, reemplazo) {
  const encontrados = [...texto.matchAll(new RegExp(patron.source, patron.flags.includes('g') ? patron.flags : patron.flags + 'g'))];
  if (encontrados.length !== 1) throw new Error(`No se encontró una ubicación única para ${nombre}. App.jsx no se modificó.`);
  texto = texto.replace(patron, reemplazo);
}
try {
  insertarUnaVez('importación', /(^[ \t]*import\s*\{\s*ReportesDashboard\s*\}\s*from\s*["'][^"']+["'];?)/m,
    `$1${nl}import { ConfigTiposEntregas } from "./components/ConfigTiposEntregas";`);
  insertarUnaVez('título', /(^[ \t]*reportes\s*:\s*["'][^"']+["']\s*,)/m, `$1${nl}    configuraciones: "Configuraciones",`);
  const permitido = `(isAdmin || String(user?.rol || '').trim().toLowerCase() === 'ti')`;
  insertarUnaVez('menú de reportes', /(\{hasAccess\(["']reportes["']\)\s*&&\s*\(\s*<NavItem\s+tab=["']reportes["'][^>]*\/\s*>\s*\)\})/m,
    `$1${nl}          {${permitido} && <NavItem tab="configuraciones" icon="shield" label="Configuraciones" />}`);
  insertarUnaVez('contenido principal', /(<main\s+className=["']main-content-admin["']\s*>)/m,
    `$1${nl}          {activeTab === "configuraciones" && ${permitido} && <ConfigTiposEntregas />}`);
  fs.writeFileSync(archivo, texto, 'utf8');
  console.log('Configuraciones se agregó debajo de Reportes Gerenciales para Admin y TI.');
} catch (e) { console.error(e.message); process.exitCode = 1; }
