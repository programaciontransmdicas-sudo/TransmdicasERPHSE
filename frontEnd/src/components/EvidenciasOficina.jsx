import React, { useEffect, useState } from 'react';
import { BASE_API_URL } from '../services/api';

const urlBase = `${BASE_API_URL}/api/programas-mantenimiento/oficina`;
const headers = () => ({ Authorization: `Bearer ${localStorage.getItem('nexus_token')}` });
async function respuestaJson(respuesta) {
  const json=await respuesta.json();
  if(!respuesta.ok) throw new Error(json.error||'No se pudo completar la operación');
  return json;
}
function Foto({ ordenId, evidencia }) {
  const [src,setSrc]=useState('');
  useEffect(()=>{let activo=true, recurso; (async()=>{
    try {const r=await fetch(`${urlBase}/ordenes/${ordenId}/evidencias/${evidencia.id}/imagen`,{headers:headers()});if(!r.ok) throw new Error();const blob=await r.blob();if(activo){recurso=URL.createObjectURL(blob);setSrc(recurso);}}
    catch {if(activo) setSrc('error');}
  })();return()=>{activo=false;if(recurso) URL.revokeObjectURL(recurso);};},[ordenId,evidencia.id]);
  return <div className="oficina-evidencia">{src&&src!=='error'?<img src={src} alt="Evidencia de mantenimiento"/>:<span>{src==='error'?'No se pudo cargar':'Cargando fotografía…'}</span>}</div>;
}
export function EvidenciasOficina({ ordenId, editable }) {
  const [lista,setLista]=useState([]), [archivo,setArchivo]=useState(null), [clave,setClave]=useState('');
  const [error,setError]=useState(''), [cargando,setCargando]=useState(false);
  const cargar=async()=>{const r=await respuestaJson(await fetch(`${urlBase}/ordenes/${ordenId}/evidencias`,{headers:headers()}));setLista(r.evidencias);};
  useEffect(()=>{setLista([]);setArchivo(null);setClave('');setError('');cargar().catch(e=>setError(e.message));},[ordenId]);
  const elegir=e=>{const foto=e.target.files?.[0]||null;setArchivo(foto);setClave(foto?crypto.randomUUID():'');setError('');};
  const subir=async()=>{if(!archivo||!clave) return;setError('');setCargando(true);try{
    const datos=new FormData();datos.append('foto',archivo);
    await respuestaJson(await fetch(`${urlBase}/ordenes/${ordenId}/evidencias`,{method:'POST',headers:{...headers(),'Idempotency-Key':clave},body:datos}));
    setArchivo(null);setClave('');await cargar();
  }catch(e){setError(e.message||'No se pudo subir la fotografía');}finally{setCargando(false);}};
  const retirar=async(id)=>{setError('');setCargando(true);try{
    const r=await fetch(`${urlBase}/ordenes/${ordenId}/evidencias/${id}`,{method:'DELETE',headers:headers()});
    if(!r.ok) await respuestaJson(r);
    await cargar();
  }catch(e){setError(e.message||'No se pudo retirar la fotografía');}finally{setCargando(false);}};
  return <section className="oficina-fotos"><h4>Fotografías del mantenimiento</h4><p>JPEG, PNG o WebP, hasta 10 MB por fotografía.</p>
    {error&&<div className="ti-badbox" role="alert">{error}</div>}
    <div className="oficina-galeria">{lista.map(e=><div key={e.id}><Foto ordenId={ordenId} evidencia={e}/>{editable&&<button className="ti-btn small" disabled={cargando} onClick={()=>retirar(e.id)}>Retirar</button>}</div>)}</div>
    {editable&&<div className="oficina-carga"><input type="file" accept="image/jpeg,image/png,image/webp" onChange={elegir}/><button className="ti-btn" disabled={!archivo||cargando} onClick={subir}>{cargando?'Subiendo…':'Adjuntar fotografía'}</button></div>}
  </section>;
}
