import { Router } from 'express';
import multer from 'multer';

const router = Router();
export default router;

// El programa nuevo no modifica los movimientos históricos de entregas TI.
const obtenerPool = async () => (await import('../../config/database.js')).pool;
const { abrirOrden, guardarOrden, reprogramarVisita, ErrorOficina } = await import('./ordenes.js');
const responderError = (res, error) => {
  if (error instanceof ErrorOficina) return res.status(error.status).json({ error: error.message });
  console.error('Error en TI-PR-02:', { codigo: error.code });
  return res.status(500).json({ error: 'No se pudo completar la operación' });
};
router.get('/mi-identidad',async(req,res)=>{
  try {const {identidadUsuario}=await import('./identidad.js');const identidad=await identidadUsuario(await obtenerPool(),req.user?.id);res.set('Cache-Control','no-store');return res.json(identidad);}
  catch(error){return responderError(res,error);}
});
router.get('/programa', async (req, res) => {
  try {
    const despues = String(req.query.despues || '0');
    if (!/^(0|[1-9]\d{0,17})$/.test(despues)) return res.status(400).json({error:'Cursor de programa inválido.'});
    const pool=await obtenerPool();
    const resultado=await pool.query(`SELECT v.id AS visita_id,v.ciclo,v.origen_visita_id,v.fecha_original,v.fecha_programada,v.estado AS estado_visita,v.motivo_reprogramacion,v.revision AS revision_visita,e.id AS equipo_id,e.codigo,e.nombre_usuario,e.area,e.ubicacion,e.marca,e.modelo,e.condicion,CASE WHEN v.ciclo>1 THEN 'ATENDIDO' ELSE e.criticidad END AS criticidad,e.criticidad AS criticidad_original,e.serie,e.observacion,e.requiere_revision,o.id AS orden_id,o.estado AS estado_orden,o.tecnico,o.tecnico_dni,o.tecnico_persona_id,o.fecha_ejecucion,o.duracion_minutos,o.diagnostico,o.observaciones,o.checklist,o.revision FROM ti_oficina_visita v JOIN ti_oficina_equipo e ON e.id=v.equipo_id LEFT JOIN ti_oficina_orden o ON o.visita_id=v.id AND o.estado <> 'ANULADA' WHERE v.id > $1::bigint ORDER BY v.id LIMIT 501`, [despues]);
    const visitas = resultado.rows.slice(0, 500);
    const siguiente = resultado.rows.length > 500 ? String(visitas.at(-1).visita_id) : null;
    res.set('Cache-Control','no-store');return res.json({ visitas, siguiente });
  } catch(error){return responderError(res,error);}
});
router.patch('/visitas/:id/reprogramar',async(req,res)=>{
  try {return res.json({visita:await reprogramarVisita(await obtenerPool(),req.params.id,req.user?.id,req.body)});}
  catch(error){return responderError(res,error);}
});
router.post('/visitas/:id/orden',async(req,res)=>{
  try { const orden=await abrirOrden(await obtenerPool(),req.params.id,req.user?.id);return res.json({orden}); }
  catch(error){return responderError(res,error);}
});
router.put('/ordenes/:id',async(req,res)=>{
  try {const orden=await guardarOrden(await obtenerPool(),req.params.id,req.user?.id,req.body,false);return res.json({orden});}
  catch(error){return responderError(res,error);}
});
router.post('/ordenes/:id/cerrar',async(req,res)=>{
  try {const orden=await guardarOrden(await obtenerPool(),req.params.id,req.user?.id,req.body,true);return res.json({orden});}
  catch(error){return responderError(res,error);}
});


// Las imágenes no exponen sus identificadores ni direcciones de almacenamiento.
const recibirFoto=multer({storage:multer.memoryStorage(),limits:{fileSize:10*1024*1024,files:1,fields:0}}).single('foto');
router.post('/ordenes/:id/evidencias',(req,res,next)=>recibirFoto(req,res,error=>error?res.status(400).json({error:'Fotografía inválida o mayor de 10 MB'}):next()),async(req,res)=>{
  try {
    const {guardarEvidencia}=await import('./evidencias.js');
    const {subirEvidenciaAutenticada,destruirEvidenciaAutenticada}=await import('../../services/cloudinaryService.js');
    const evidencia=await guardarEvidencia(await obtenerPool(),{subir:buffer=>subirEvidenciaAutenticada(buffer,'ti-pr-02/evidencias'),destruir:destruirEvidenciaAutenticada},{ordenId:req.params.id,usuarioId:req.user?.id,clave:req.get('Idempotency-Key'),archivo:req.file?.buffer});
    res.set('Cache-Control','no-store');return res.status(201).json({evidencia});
  } catch(error){return responderError(res,error);}
});
router.get('/ordenes/:id/evidencias',async(req,res)=>{
  try {const {listarEvidencias}=await import('./evidencias.js');const evidencias=await listarEvidencias(await obtenerPool(),req.params.id);res.set('Cache-Control','no-store');return res.json({evidencias});}
  catch(error){return responderError(res,error);}
});
router.delete('/ordenes/:id/evidencias/:evidenciaId',async(req,res)=>{
  try {const {retirarEvidencia}=await import('./evidencias.js');await retirarEvidencia(await obtenerPool(),req.params.id,req.params.evidenciaId,req.user?.id);return res.status(204).end();}
  catch(error){return responderError(res,error);}
});
router.get('/ordenes/:id/evidencias/:evidenciaId/imagen',async(req,res)=>{
  try {
    const {obtenerEvidencia}=await import('./evidencias.js');const {urlFirmadaEvidencia}=await import('../../services/cloudinaryService.js');
    const e=await obtenerEvidencia(await obtenerPool(),req.params.id,req.params.evidenciaId);
    const imagen=await fetch(urlFirmadaEvidencia(e.public_id,null,e.formato),{signal:AbortSignal.timeout(15000)});
    if(!imagen.ok) throw new Error('No se pudo obtener la evidencia');
    const tipos={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp'};
    res.set({'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Type':tipos[e.formato]});
    return res.send(Buffer.from(await imagen.arrayBuffer()));
  } catch(error){return responderError(res,error);}
});
