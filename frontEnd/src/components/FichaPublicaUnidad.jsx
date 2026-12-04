import { useEffect, useState } from 'react';
import { BASE_API_URL } from '../services/api';
import { formatearPlaca } from '../utils/formatos';
import transmdicasLogo from '../assets/transmdicas-logo.png';
import './fichaPublicaUnidad.css';

const fechaLegible = valor => {
  if (!valor || valor === 'Sin registro') return 'Sin registro';
  const fecha = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(valor));
  return fecha ? `${fecha[3]}/${fecha[2]}/${fecha[1]}` : String(valor);
};

function claseEstado(estado) {
  if (estado === 'AL DÍA' || estado === 'COMPLETADO' || estado === 'EJECUTADO') return 'fpu-estado--bien';
  if (estado === 'VENCIDA' || estado === 'NO EJECUTADO') return 'fpu-estado--alerta';
  if (estado === 'POR VENCER' || estado === 'PARCIAL' || estado === 'EJECUTADO_PARCIAL') return 'fpu-estado--aviso';
  return 'fpu-estado--neutro';
}

export function FichaPublicaUnidad({ placa, onAcceso }) {
  const [recarga, setRecarga] = useState(0);
  const [consulta, setConsulta] = useState({ cargando: true, resultado: null, error: '' });

  useEffect(() => {
    const controller = new AbortController();
    const buscar = async () => {
      setConsulta({ cargando: true, resultado: null, error: '' });
      try {
        const base = import.meta.env.DEV ? '' : BASE_API_URL;
        const response = await fetch(`${base}/api/public/consulta/${encodeURIComponent(placa)}`, { signal: controller.signal, cache: 'no-store' });
        if (!response.ok) throw new Error(response.status === 404 ? 'No encontramos esa unidad.' : 'No se pudo consultar la unidad. Vuelve a intentarlo.');
        const resultado = await response.json();
        if (!controller.signal.aborted) setConsulta({ cargando: false, resultado, error: '' });
      } catch (error) {
        if (!controller.signal.aborted) setConsulta({ cargando: false, resultado: null, error: error.message || 'No se pudo consultar la unidad.' });
      }
    };
    buscar();
    return () => controller.abort();
  }, [placa, recarga]);

  const unidad = consulta.resultado;
  const componentes = unidad ? [['Cámaras', unidad.camaras], ['Radio', unidad.radio], ['Tablet', unidad.tablet]] : [];
  const fotos = (unidad?.fotos || []).filter(foto => foto.url);
  const incidente = unidad?.incidente_pendiente;
  return (
    <div className="fpu-pagina">
      <header className="fpu-cabecera">
        <div className="fpu-marca"><img src={transmdicasLogo} alt="Transmdicas"/><div><strong>ERPHSE</strong><span>Gestión operativa</span></div></div>
        <button className="fpu-btn fpu-btn--secundario" type="button" onClick={onAcceso}>Acceso corporativo</button>
      </header>
      <main className="fpu-contenido">
        <div className="fpu-intro"><span>CONSULTA DE UNIDAD</span><h1>Ficha de mantenimiento</h1><p>Información registrada en el programa de mantenimiento TI.</p></div>
        {consulta.cargando && <section className="fpu-tarjeta fpu-mensaje" role="status">Consultando la unidad…</section>}
        {consulta.error && <section className="fpu-tarjeta fpu-mensaje" role="alert"><h2>No se pudo cargar la ficha</h2><p>{consulta.error}</p><button className="fpu-btn fpu-btn--principal" type="button" onClick={() => setRecarga(n => n + 1)}>Reintentar</button></section>}
        {unidad && <section className="fpu-tarjeta" aria-label="Ficha de mantenimiento de la unidad">
          <div className="fpu-unidad"><div><span className="fpu-etiqueta">PLACA DE LA UNIDAD</span><h2>{formatearPlaca(unidad.placa)}</h2></div><div className="fpu-programa"><span className="fpu-etiqueta">ESTADO DEL PROGRAMA</span><strong className={`fpu-estado ${claseEstado(unidad.estado_general)}`}>{unidad.estado_general || 'SIN INFORMACIÓN'}</strong></div></div>
          <div className="fpu-ultimo"><span>Último mantenimiento registrado</span><strong>{fechaLegible(unidad.fecha)}{unidad.hora ? ` · ${unidad.hora}` : ''}</strong></div>
          <section className="fpu-seccion"><h3>Estado de equipos</h3><p>Resultados del último mantenimiento registrado.</p><div className="fpu-equipos">{componentes.map(([nombre, estado]) => <div key={nombre} className="fpu-equipo"><span>{nombre}</span><strong className={claseEstado(estado)}>{estado || 'Sin registro'}</strong></div>)}</div></section>
          <section className="fpu-seccion"><h3>Historial reciente</h3>{unidad.timeline?.length ? <div className="fpu-historial">{unidad.timeline.map((item, i) => <div key={`${item.fecha}-${i}`}><span>{fechaLegible(item.fecha)}{item.hora ? ` · ${item.hora}` : ''}</span><strong className={claseEstado(item.estado)}>{String(item.estado || 'Sin registro').replaceAll('_', ' ')}</strong></div>)}</div> : <p>No hay mantenimientos registrados para mostrar.</p>}</section>
          {incidente && !['Resuelto', 'Concluido'].includes(incidente.estado) && <section className="fpu-seccion fpu-incidente"><h3>Solicitud de soporte</h3><p>{incidente.tipo_solicitud || 'Solicitud registrada'} · {incidente.estado || 'Sin estado'}</p></section>}
          {fotos.length > 0 && <section className="fpu-seccion"><h3>Fotos históricas de inspección</h3><p>Estas fotografías provienen de inspecciones anteriores.</p><div className="fpu-fotos">{fotos.map((foto, i) => <a href={foto.url} key={`${foto.tipo}-${i}`} target="_blank" rel="noopener noreferrer"><img src={foto.url} alt={foto.tipo || 'Inspección histórica'} loading="lazy"/><span>{foto.tipo}</span></a>)}</div></section>}
          <footer className="fpu-pie"><span>Consulta generada con información del ERP.</span><button className="fpu-btn fpu-btn--secundario" type="button" onClick={() => window.print()}>Imprimir ficha</button></footer>
        </section>}
      </main>
    </div>
  );
}
