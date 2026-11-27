import React, { useEffect, useState } from 'react';
import { BASE_API_URL, fetchWithAuth } from '../services/api';
import { UiIcon } from './UiIcon';
import './configuracionListas.css';

async function consultar(ruta, opciones) {
  const respuesta = await fetchWithAuth(`${BASE_API_URL}/api/configuracion-listas${ruta}`, opciones);
  const datos = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok) throw new Error(datos.error || 'No se pudo actualizar la configuración.');
  return datos;
}

export function ConfigTiposEntregas({ usuario }) {
  const rol = String(usuario?.rol || '').trim().toLowerCase();
  const areas = rol === 'seguridad' ? ['seguridad'] : rol === 'ti' ? ['ti'] : ['seguridad', 'ti'];
  const [area, setArea] = useState(areas[0]);
  const [listas, setListas] = useState([]);
  const [lista, setLista] = useState('');
  const [valor, setValor] = useState('');
  const [edicion, setEdicion] = useState(null);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [cargando, setCargando] = useState(true);
  const lectura = rol === 'gerencia';
  const seleccion = listas.find(item => item.id === lista);
  const opciones = seleccion?.opciones || [];
  const activas = opciones.filter(item => item.activo).length;

  async function cargar(a = area) {
    const respuesta = await consultar(`/${a}`);
    setListas(respuesta.catalogos);
    setLista(prev => respuesta.catalogos.some(item => item.id === prev) ? prev : respuesta.catalogos[0]?.id || '');
  }
  useEffect(() => {
    let vigente = true;
    setCargando(true); setListas([]); setError(''); setMensaje(''); setEdicion(null);
    consultar(`/${area}`).then(respuesta => {
      if (vigente) { setListas(respuesta.catalogos); setLista(respuesta.catalogos[0]?.id || ''); }
    }).catch(err => { if (vigente) setError(err.message); })
      .finally(() => { if (vigente) setCargando(false); });
    return () => { vigente = false; };
  }, [area]);

  async function agregar(e) {
    e.preventDefault();
    if (ocupado || !valor.trim()) return;
    setOcupado(true); setError(''); setMensaje('');
    try {
      await consultar(`/${area}/${lista}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ valor }) });
      setValor(''); await cargar(); setMensaje('Opción agregada correctamente.');
    } catch (err) { setError(err.message); } finally { setOcupado(false); }
  }
  async function guardarEdicion(e) {
    e.preventDefault();
    if (!edicion || ocupado || !edicion.valor.trim()) return;
    if (edicion.valor.trim() === edicion.anterior) { setEdicion(null); return; }
    setOcupado(true); setError(''); setMensaje('');
    try {
      await consultar(`/${area}/${lista}/${edicion.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ valor: edicion.valor, anterior: edicion.anterior }) });
      setEdicion(null); await cargar(); setMensaje('Opción actualizada correctamente.');
    } catch (err) { setError(err.message); } finally { setOcupado(false); }
  }
  async function alternar(item) {
    if (ocupado) return;
    setOcupado(true); setError(''); setMensaje('');
    try {
      await consultar(`/${area}/${lista}/${item.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ activo: !item.activo }) });
      await cargar(); setMensaje(item.activo ? 'Opción desactivada.' : 'Opción activada.');
    } catch (err) { setError(err.message); } finally { setOcupado(false); }
  }

  return <div className="erp-module-page cfg-page">
    <header className="cfg-heading">
      <div className="cfg-heading-icon"><UiIcon name="clipboard" size={22}/></div>
      <div><span className="cfg-eyebrow">ADMINISTRACIÓN</span><h2>Configuraciones</h2><p>Organiza las opciones disponibles en los formularios de cada área.</p></div>
    </header>

    {areas.length > 1 && <nav className="cfg-areas" aria-label="Área de configuración">
      {areas.map(a => <button type="button" className={`cfg-area ${area === a ? 'is-active' : ''}`} aria-pressed={area === a} disabled={ocupado} key={a} onClick={() => setArea(a)}>
        <span className="cfg-area-icon"><UiIcon name={a === 'ti' ? 'laptop' : 'users'} size={18}/></span>
        <span><strong>{a === 'ti' ? 'TI' : 'Seguridad Patrimonial'}</strong><small>{a === 'ti' ? 'Dispositivos y soporte' : 'Activos y terceros'}</small></span>
      </button>)}
    </nav>}

    <section className="cfg-panel" aria-labelledby="cfg-titulo">
      <div className="cfg-panel-header"><div><span className="cfg-eyebrow">{area === 'ti' ? 'TECNOLOGÍA' : 'SEGURIDAD PATRIMONIAL'}</span><h3 id="cfg-titulo">Listas de {area === 'ti' ? 'TI' : 'Seguridad Patrimonial'}</h3><p>Agrega o actualiza opciones sin modificar los registros anteriores.</p></div><span className="cfg-count">{listas.length} {listas.length === 1 ? 'lista' : 'listas'}</span></div>
      <div className="cfg-content">
        <div className="cfg-control"><label htmlFor="cfg-lista">Lista a configurar</label><div className="cfg-select-wrap"><select id="cfg-lista" value={lista} disabled={cargando || ocupado || !listas.length} onChange={e => { setLista(e.target.value); setEdicion(null); setError(''); setMensaje(''); }}>
          {listas.map(item => <option key={item.id} value={item.id}>{item.titulo}</option>)}
        </select><span className="cfg-chevron" aria-hidden="true"/></div><small>Selecciona la lista que deseas revisar.</small></div>
        {!lectura && <form onSubmit={agregar} className="cfg-add"><label htmlFor="cfg-nueva">Nueva opción</label><div className="cfg-add-row"><input id="cfg-nueva" value={valor} onChange={e => setValor(e.target.value)} maxLength={100} required placeholder="Escribe el nombre de la opción"/><button className="cfg-button cfg-button-primary" disabled={ocupado || cargando || !lista}><UiIcon name="plus" size={17}/>Agregar opción</button></div></form>}
        {lectura && <p className="cfg-readonly"><UiIcon name="eye" size={17}/>Tienes acceso de consulta a estas listas.</p>}
        {error && <p className="cfg-alert cfg-error" role="alert">{error}</p>}
        {mensaje && <p className="cfg-alert cfg-success" role="status">{mensaje}</p>}
        <div className="cfg-list-head"><div><h4>Opciones de la lista</h4><p>{seleccion?.titulo || 'Selecciona una lista'}</p></div>{!cargando && <span className="cfg-total">{activas} {activas === 1 ? 'activa' : 'activas'}</span>}</div>
        {cargando ? <p className="cfg-empty" role="status">Cargando opciones…</p> : opciones.length === 0 ? <p className="cfg-empty">Esta lista aún no tiene opciones.</p> : <div className="cfg-list">
          {opciones.map(item => <article className="cfg-item" key={item.id}>
            <span className={`cfg-item-icon ${item.activo ? '' : 'is-inactive'}`}><UiIcon name="clipboard" size={17}/></span>
            {edicion?.id === item.id ? <form className="cfg-edit" onSubmit={guardarEdicion}><label htmlFor={`cfg-editar-${item.id}`}>Editar opción</label><input id={`cfg-editar-${item.id}`} autoFocus value={edicion.valor} maxLength={100} required disabled={ocupado} onChange={e => setEdicion({ ...edicion, valor: e.target.value })}/><div className="cfg-actions"><button className="cfg-button cfg-button-primary" disabled={ocupado}>Guardar</button><button type="button" className="cfg-button cfg-button-secondary" disabled={ocupado} onClick={() => { setEdicion(null); setError(''); }}>Cancelar</button></div></form> : <><div className="cfg-item-info"><strong>{item.valor}</strong><span className={`cfg-badge ${item.activo ? 'is-active' : 'is-inactive'}`}><i aria-hidden="true"/>{item.activo ? 'Activa' : 'Inactiva'}</span></div>{!lectura && <div className="cfg-actions"><button type="button" className="cfg-button cfg-button-secondary" disabled={ocupado} onClick={() => { setEdicion({ id: item.id, valor: item.valor, anterior: item.valor }); setError(''); setMensaje(''); }}><UiIcon name="edit" size={15}/>Editar</button><button type="button" className="cfg-button cfg-button-secondary" disabled={ocupado} onClick={() => alternar(item)}>{item.activo ? 'Desactivar' : 'Activar'}</button></div>}</>}
          </article>)}
        </div>}
      </div>
    </section>
  </div>;
}
