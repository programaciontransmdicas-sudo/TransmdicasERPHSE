import { useEffect, useRef, useState } from 'react';
import { toast } from 'react-hot-toast';
import { apiMaestroPulseras } from '../services/api';
import './maestroPulseras.css';

const estados = ['Vigente', 'Por renovar', 'Renovación vencida', 'Vigente (sin fecha)', 'Sin registro', 'Devuelta'];
const clasesEstado = {
  Vigente: 'vigente',
  'Por renovar': 'proxima',
  'Renovación vencida': 'vencida',
  'Vigente (sin fecha)': 'sin-fecha',
  'Sin registro': 'sin-registro',
  Devuelta: 'devuelta'
};
const fecha = valor => valor ? valor.split('-').reverse().join('/') : '—';
const porPagina = 20;

function Historial({ persona, onClose }) {
  const dialogo = useRef(null);
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    dialogo.current.showModal();
    const controller = new AbortController();
    apiMaestroPulseras.historial(persona.dni, controller.signal)
      .then(setDatos)
      .catch(err => { if (err.name !== 'AbortError') setError(err.message); });
    return () => controller.abort();
  }, [persona.dni]);
  return (
    <dialog ref={dialogo} className="pulseras-dialog ui-modal-card" aria-labelledby="historial-pulseras-title"
      onCancel={event => { event.preventDefault(); onClose(); }}>
      <div className="ui-modal-heading">
        <div>
          <h3 id="historial-pulseras-title">Historial de pulseras</h3>
          <p>{persona.nombre} · {persona.dni}</p>
        </div>
        <button type="button" className="ui-button ui-button-secondary" onClick={onClose}>Cerrar</button>
      </div>
      {error && <p role="alert">{error}</p>}
      {!datos && !error && <p role="status">Cargando historial…</p>}
      {datos && <div className="pulseras-tabla-scroll">
        <table className="pulseras-tabla">
          <thead><tr><th>Fecha</th><th>Movimiento</th><th>Modelo</th><th>Fuente</th></tr></thead>
          <tbody>
            {datos.map(fila => (
              <tr key={fila.clave}>
                <td>{fecha(fila.fecha)}</td><td>{fila.movimiento}</td>
                <td>{[fila.marca, fila.modelo].filter(Boolean).join(' · ') || '—'}
                  {fila.serie && <small>Serie {fila.serie}</small>}
                </td>
                <td>{fila.fuente}{fila.entrega_id && <small>Registro #{fila.entrega_id}</small>}
                  {fila.revision && <small>{fila.revision}</small>}
                </td>
              </tr>
            ))}
            {!datos.length && <tr><td colSpan="4">Sin movimientos registrados.</td></tr>}
          </tbody>
        </table>
      </div>}
    </dialog>
  );
}

export function MaestroPulserasDashboard() {
  const [filas, setFilas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [buscar, setBuscar] = useState('');
  const [operacion, setOperacion] = useState('');
  const [estado, setEstado] = useState('');
  const [pagina, setPagina] = useState(1);
  const [historial, setHistorial] = useState(null);
  const [exportando, setExportando] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    apiMaestroPulseras.listar(controller.signal)
      .then(datos => { setFilas(datos); setCargando(false); })
      .catch(err => {
        if (err.name !== 'AbortError') { setError(err.message); setCargando(false); }
      });
    return () => controller.abort();
  }, [revision]);

  const actualizar = () => {
    setCargando(true);
    setError('');
    setRevision(n => n + 1);
  };

  const filtrar = setter => event => {
    setter(event.target.value);
    setPagina(1);
  };

  const operaciones = [...new Set(filas.map(fila => fila.operacion).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
  const termino = buscar.trim().toLowerCase();
  const filtradas = filas.filter(fila =>
    (!operacion || fila.operacion === operacion) &&
    (!estado || fila.estado === estado) &&
    (!termino || [fila.dni, fila.nombre, fila.operacion, fila.modelo, fila.cargo]
      .some(valor => String(valor || '').toLowerCase().includes(termino)))
  );
  const totales = Object.fromEntries(estados.map(estado => [estado, filas.filter(fila => fila.estado === estado).length]));
  const paginas = Math.max(1, Math.ceil(filtradas.length / porPagina));
  const paginaActual = Math.min(pagina, paginas);
  const inicio = (paginaActual - 1) * porPagina;

  const descargar = async () => {
    setExportando(true);
    try {
      const blob = await apiMaestroPulseras.excel({ buscar, operacion, estado });
      const url = URL.createObjectURL(blob);
      const enlace = document.createElement('a');
      enlace.href = url;
      enlace.download = 'maestro_pulseras.xlsx';
      document.body.appendChild(enlace);
      enlace.click();
      enlace.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setExportando(false);
    }
  };

  return (
    <div className="erp-module-page pulseras-maestro">
      <header className="module-page-header">
        <div>
          <h1>Maestro de pulseras de sueño</h1>
          <p>Asignaciones, renovaciones y movimientos de los conductores.</p>
        </div>
        <div className="pulseras-acciones">
          <button type="button" className="ui-button ui-button-secondary" disabled={cargando} onClick={actualizar}>Actualizar</button>
          <button type="button" className="ui-button ui-button-primary" disabled={cargando || !!error || exportando} onClick={descargar}>
            {exportando ? 'Descargando…' : 'Descargar Excel'}
          </button>
        </div>
      </header>
      {error ? <div className="pulseras-panel" role="alert">{error} <button className="ui-button ui-button-secondary" onClick={actualizar}>Reintentar</button></div> :
        cargando ? <p role="status">Cargando maestro de pulseras…</p> : <>
          <div className="pulseras-resumen" aria-label="Estados de las pulseras">
            {estados.map(nombre => <button type="button" key={nombre}
              className={`pulseras-kpi ${estado === nombre ? 'seleccionado' : ''}`}
              aria-pressed={estado === nombre} onClick={() => { setEstado(estado === nombre ? '' : nombre); setPagina(1); }}>
              <span>{nombre}</span>
              <strong className={clasesEstado[nombre]}>{totales[nombre]}</strong>
            </button>)}
          </div>
          <div className="pulseras-panel pulseras-filtros">
            <label className="ui-field">Buscar
              <input value={buscar} onChange={filtrar(setBuscar)} placeholder="Nombre, DNI, cargo o modelo" />
            </label>
            <label className="ui-field">Operación
              <select value={operacion} onChange={filtrar(setOperacion)}>
                <option value="">Todas</option>
                {operaciones.map(nombre => <option key={nombre}>{nombre}</option>)}
              </select>
            </label>
            <label className="ui-field">Estado
              <select value={estado} onChange={filtrar(setEstado)}>
                <option value="">Todos</option>
                {estados.map(nombre => <option key={nombre}>{nombre}</option>)}
              </select>
            </label>
            <button type="button" className="ui-button ui-button-secondary"
              onClick={() => { setBuscar(''); setOperacion(''); setEstado(''); setPagina(1); }}>Limpiar filtros</button>
          </div>
          <div className="pulseras-panel pulseras-relacion">
            <div className="pulseras-tabla-scroll">
              <table className="pulseras-tabla">
                <thead><tr><th>Conductor / DNI</th><th>Operación</th><th>Modelo de pulsera</th>
                  <th>Entrega</th><th>Renovación</th><th>Estado</th><th>Historial</th></tr></thead>
                <tbody>
                  {filtradas.slice(inicio, inicio + porPagina).map(fila => (
                    <tr key={fila.dni}>
                      <td><strong>{fila.nombre}</strong><small>{fila.dni}</small>
                        {fila.estado_personal !== 'Activo' && String(fila.estado_personal).toLowerCase() !== 'activo' &&
                          <small>{fila.estado_personal}</small>}
                      </td>
                      <td>{fila.operacion || '—'}</td>
                      <td>{fila.modelo || '—'}<small>{fila.fuente}</small></td>
                      <td className="pulseras-fecha">{fecha(fila.fecha_entrega)}</td>
                      <td className="pulseras-fecha">{fecha(fila.fecha_renovacion)}</td>
                      <td><span className={`pulseras-estado ${clasesEstado[fila.estado] || ''}`}>{fila.estado}</span></td>
                      <td><button type="button" className="ui-button ui-button-secondary ui-button-compact"
                        onClick={() => setHistorial(fila)}>Ver</button></td>
                    </tr>
                  ))}
                  {!filtradas.length && <tr><td colSpan="7">No se encontraron conductores con estos filtros.</td></tr>}
                </tbody>
              </table>
            </div>
            <div className="personal-pagination">
              <span>{filtradas.length ? inicio + 1 : 0}–{Math.min(inicio + porPagina, filtradas.length)} de {filtradas.length} conductores</span>
              <div className="pulseras-acciones">
                <button type="button" className="ui-button ui-button-secondary ui-button-compact" disabled={paginaActual === 1}
                  onClick={() => setPagina(paginaActual - 1)}>Anterior</button>
                <button type="button" className="ui-button ui-button-secondary ui-button-compact" disabled={paginaActual >= paginas}
                  onClick={() => setPagina(paginaActual + 1)}>Siguiente</button>
              </div>
            </div>
          </div>
        </>}
      {historial && <Historial persona={historial} onClose={() => setHistorial(null)} />}
    </div>
  );
}
