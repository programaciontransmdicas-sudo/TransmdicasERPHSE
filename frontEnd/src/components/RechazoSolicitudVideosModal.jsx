import { useEffect, useRef, useState } from 'react';
import { UiIcon } from './UiIcon';
import { AdjuntosSeleccionados } from './AdjuntosSeleccionados';

export function RechazoSolicitudVideosModal({ solicitud, soloLectura, guardando, onCerrar, onGuardar }) {
  const [motivo, setMotivo] = useState('');
  const [foto, setFoto] = useState(null);
  const [error, setError] = useState('');
  const enviando = useRef(false);
  useEffect(() => {
    const anterior = document.activeElement;
    const cerrarConEscape = event => { if (event.key === 'Escape' && !guardando) onCerrar(); };
    document.addEventListener('keydown', cerrarConEscape);
    return () => { document.removeEventListener('keydown', cerrarConEscape); anterior?.focus?.(); };
  }, [guardando, onCerrar]);
  const guardar = async event => {
    event.preventDefault();
    if (guardando || enviando.current) return;
    if (!motivo.trim()) return setError('Indica el motivo del rechazo.');
    if (!foto) return setError('Adjunta una fotografía como evidencia.');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(foto.type) || foto.size > 5 * 1024 * 1024) {
      return setError('Adjunta una fotografía JPEG, PNG o WebP de máximo 5 MB.');
    }
    setError(''); enviando.current = true;
    try { await onGuardar({ motivo_rechazo: motivo.trim(), evidencia: foto }); }
    finally { enviando.current = false; }
  };
  return <div className="ui-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="rechazo-video-titulo">
    <form className="ui-modal-card" onSubmit={guardar} style={{ width:'min(620px, 94vw)', maxHeight:'90vh', overflowY:'auto' }}>
      <div className="ui-modal-heading"><div><h3 id="rechazo-video-titulo">{soloLectura ? 'Motivo del rechazo' : 'Rechazar solicitud'}</h3><p>DVD-{String(solicitud.id).padStart(4,'0')}</p></div><button type="button" className="ui-icon-button" disabled={guardando} onClick={onCerrar} aria-label="Cerrar"><UiIcon name="close"/></button></div>
      {soloLectura ? <div>
        <h4>Motivo</h4><p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{solicitud.motivo_rechazo || 'No se registró un motivo para esta solicitud anterior.'}</p>
        <h4>Evidencia</h4>{solicitud.evidencia_rechazo_url ? <a href={solicitud.evidencia_rechazo_url} target="_blank" rel="noopener noreferrer"><img src={solicitud.evidencia_rechazo_url} alt="Evidencia del rechazo" style={{display:'block',maxWidth:'100%',maxHeight:320,objectFit:'contain',borderRadius:8}} /></a> : <p>No hay evidencia registrada para esta solicitud anterior.</p>}
        {solicitud.fecha_rechazo && <p>Rechazada el {new Date(solicitud.fecha_rechazo).toLocaleString('es-PE',{timeZone:'America/Lima'})}{solicitud.nombre_rechazador ? ` por ${solicitud.nombre_rechazador}` : ''}.</p>}
      </div> : <>
        <label className="ui-field" htmlFor="motivo-rechazo-video"><span>Motivo del rechazo *</span><textarea id="motivo-rechazo-video" autoFocus required rows={4} maxLength={4000} disabled={guardando} value={motivo} onChange={e => setMotivo(e.target.value)} placeholder="Explica por qué no se puede atender la solicitud." /></label>
        <label className="ui-field" htmlFor="evidencia-rechazo-video"><span>Fotografía de evidencia *</span><input id="evidencia-rechazo-video" type="file" accept="image/jpeg,image/png,image/webp" disabled={guardando} onChange={e => {setFoto(e.target.files?.[0] || null); e.target.value = ''; setError('');}} /></label>
        <p style={{color:'var(--text-secondary)',fontSize:'.85rem'}}>Una fotografía JPEG, PNG o WebP de hasta 5 MB.</p>
        <AdjuntosSeleccionados archivos={foto ? [foto] : []} disabled={guardando} onQuitar={() => setFoto(null)}/>
        {error && <p role="alert" style={{color:'var(--danger, #dc2626)'}}>{error}</p>}
      </>}
      <div className="ui-modal-actions"><button type="button" className="ui-button ui-button-secondary" disabled={guardando} onClick={onCerrar}>{soloLectura ? 'Cerrar' : 'Cancelar'}</button>{!soloLectura && <button type="submit" className="ui-button ui-button-danger" disabled={guardando}>{guardando ? 'Guardando…' : 'Rechazar solicitud'}</button>}</div>
    </form>
  </div>;
}
