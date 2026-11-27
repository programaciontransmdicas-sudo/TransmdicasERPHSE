import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { SeguridadPatrimonial } from '../src/components/SeguridadPatrimonial';
import { Icono } from '../src/components/seguridad/Icono';
import { apiEjemplo } from './datos';
import '../src/index.css';
import './preview.css';

function VistaPrevia() {
  const [oscuro, setOscuro] = useState(false);
  const [ti, setTi] = useState(false);
  const [seguridad, setSeguridad] = useState(true);
  const [menu, setMenu] = useState(false);
  function tema() { document.documentElement.classList.toggle('dark', !oscuro); setOscuro(!oscuro); }
  return <div className="erp-app-shell sp-preview-shell">
    <button className="hamburger-btn" onClick={() => setMenu(!menu)}><span className="erp-mobile-brand"><span className="erp-brand-mark">HSE</span>ERPHSE</span><span>☰</span></button>
    {menu && <button className="sp-preview-overlay" onClick={() => setMenu(false)} aria-label="Cerrar menú"/>}
    <aside className={`sidebar-container ${menu ? 'sp-preview-menu-open' : ''}`}>
      <div className="erp-sidebar-header"><span className="erp-brand-mark">HSE</span><div className="erp-brand-copy"><strong>ERPHSE</strong><span>Transmdicas</span></div></div>
      <nav className="erp-sidebar-nav"><p className="erp-nav-section">ÁREAS DE TRABAJO</p>
        <div className="erp-nav-group erp-area-group"><button className="erp-nav-item erp-nav-toggle" onClick={() => setTi(!ti)}><Icono nombre="grid" size={19}/><span>Tecnología de información</span><span>{ti ? '⌃' : '⌄'}</span></button>{ti && <div className="sp-preview-ti-note">Los módulos TI se conservan en tu ERP. Esta vista previa muestra Seguridad Patrimonial.</div>}</div>
        <div className="erp-nav-group erp-area-group"><button className="erp-nav-item erp-nav-toggle group-active" onClick={() => setSeguridad(!seguridad)}><Icono nombre="shield" size={19}/><span>Seguridad</span><span>{seguridad ? '⌃' : '⌄'}</span></button>{seguridad && <div className="erp-nav-submenu erp-area-submenu"><button className="erp-nav-item erp-nav-subitem active" onClick={() => setMenu(false)}><Icono nombre="grid" size={17}/>Seguridad Patrimonial</button></div>}</div>
      </nav><div className="erp-sidebar-footer"><span className="erp-online-dot"/>Vista previa del módulo</div>
    </aside>
    <div className="main-area-wrapper"><header className="erp-topbar"><div className="erp-breadcrumb"><span>Seguridad</span><span>›</span><strong>Seguridad Patrimonial</strong></div><div className="erp-topbar-actions"><button className="sp-preview-theme" onClick={tema} aria-label={oscuro ? 'Activar tema claro' : 'Activar tema oscuro'}>{oscuro ? '☀' : '☾'}</button><div className="erp-user-info"><div><strong>Administrador</strong><span>VISTA PREVIA</span></div><div className="erp-user-avatar">AD</div></div></div></header>
      <div className="sp-preview-banner"><strong>Vista previa interactiva</strong><span>Datos de ejemplo · No está conectada a tu base de datos.</span></div>
      <main className="main-content-admin"><SeguridadPatrimonial api={apiEjemplo} puedeEditar/></main>
    </div>
  </div>;
}
createRoot(document.getElementById('root')).render(<StrictMode><VistaPrevia/></StrictMode>);
