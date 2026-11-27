import { BASE_API_URL, fetchWithAuth } from './api';
export async function opcionesListas(area) {
  const r=await fetchWithAuth(`${BASE_API_URL}/api/opciones-listas/${area}`);
  const datos=await r.json().catch(()=>({}));
  if(!r.ok||!Array.isArray(datos.opciones))throw new Error(datos.error||'No se pudieron cargar las listas.');
  return datos.opciones;
}
