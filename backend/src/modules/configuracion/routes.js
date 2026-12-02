import { Router } from 'express';
import { CATALOGOS, puedeAdministrarCatalogos, opcionProtegida } from './catalogosDefinicion.js';

export function crearRutasConfiguracion(pool) {
  const router = Router();
  const permitir = (req, res, next) => {
    if (!['ti', 'seguridad'].includes(req.params.area)) return res.status(404).json({error:'Área no disponible.'});
    const editar = !['GET', 'HEAD'].includes(req.method);
    if (!puedeAdministrarCatalogos(req.user?.rol, req.params.area, editar)) return res.status(403).json({error:'No tiene permiso para esta configuración.'});
    next();
  };
  router.use('/:area', permitir);
  router.get('/:area', async (req,res,next) => {
    try {
      const ids=Object.keys(CATALOGOS).filter(k=>CATALOGOS[k].area===req.params.area);
      const {rows}=await pool.query('SELECT id,catalogo,valor,activo FROM public.erp_catalogo_opciones WHERE catalogo = ANY($1::text[]) ORDER BY id',[ids]);
      res.set('Cache-Control','private, no-store').json({catalogos:ids.map(id=>({id,titulo:CATALOGOS[id].titulo,opciones:rows.filter(x=>x.catalogo===id)}))});
    } catch(e) { next(e); }
  });
  router.post('/:area/:catalogo', async (req,res,next) => {
    const {area,catalogo}=req.params;
    if (CATALOGOS[catalogo]?.area!==area) return res.status(404).json({error:'Lista no disponible.'});
    const valor=typeof req.body?.valor==='string'?req.body.valor.trim().replace(/\s+/g,' '):'';
    if(!valor||valor.length>100||/[\x00-\x1f\x7f]/.test(valor)) return res.status(400).json({error:'Ingrese una opción válida de hasta 100 caracteres.'});
    try { const {rows}=await pool.query('INSERT INTO public.erp_catalogo_opciones(catalogo,valor) VALUES($1,$2) RETURNING id,catalogo,valor,activo',[catalogo,valor]); res.status(201).json(rows[0]); }
    catch(e){if(e.code==='23505')return res.status(409).json({error:'La opción ya existe.'});next(e);}
  });
  router.put('/:area/:catalogo/:id', async(req,res,next)=>{
    const {area,catalogo,id}=req.params;
    const valor=typeof req.body?.valor==='string'?req.body.valor.trim().replace(/\s+/g,' '):'';
    const anterior=typeof req.body?.anterior==='string'?req.body.anterior:'';
    if(CATALOGOS[catalogo]?.area!==area||!/^\d+$/.test(id)||!valor||valor.length>100||/[\x00-\x1f\x7f]/.test(valor))return res.status(400).json({error:'Datos inválidos.'});
    if(opcionProtegida(catalogo,anterior))return res.status(409).json({error:'Esta opción es necesaria para el funcionamiento del sistema.'});
    try {const {rows}=await pool.query('UPDATE public.erp_catalogo_opciones SET valor=$1,actualizado_en=now() WHERE id=$2 AND catalogo=$3 AND valor=$4 RETURNING id,catalogo,valor,activo',[valor,id,catalogo,anterior]);if(!rows.length)return res.status(409).json({error:'La opción cambió. Actualice la lista.'});res.json(rows[0]);}
    catch(e){if(e.code==='23505')return res.status(409).json({error:'La opción ya existe.'});next(e);}
  });
  router.patch('/:area/:catalogo/:id', async(req,res,next)=>{
    const {area,catalogo,id}=req.params;
    if(CATALOGOS[catalogo]?.area!==area||!/^\d+$/.test(id)||typeof req.body?.activo!=='boolean')return res.status(400).json({error:'Datos inválidos.'});
    let c;
    try {
      c=await pool.connect(); await c.query('BEGIN');
      await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',[`catalogo:${catalogo}`]);
      const actual=(await c.query('SELECT valor,activo FROM public.erp_catalogo_opciones WHERE id=$1 AND catalogo=$2 FOR UPDATE',[id,catalogo])).rows[0];
      if(!actual) { await c.query('ROLLBACK'); return res.status(404).json({error:'Opción no encontrada.'}); }
      if(!req.body.activo && opcionProtegida(catalogo,actual.valor)) {await c.query('ROLLBACK');return res.status(409).json({error:'Esta opción es necesaria para el funcionamiento del sistema.'});}
      if(!req.body.activo && actual.activo) {
        const conteo=(await c.query('SELECT count(*)::int AS n FROM public.erp_catalogo_opciones WHERE catalogo=$1 AND activo AND id<>$2',[catalogo,id])).rows[0].n;
        if(!conteo){await c.query('ROLLBACK');return res.status(409).json({error:'Debe quedar al menos una opción activa.'});}
      }
      const {rows}=await c.query('UPDATE public.erp_catalogo_opciones SET activo=$1,actualizado_en=now() WHERE id=$2 AND catalogo=$3 RETURNING id,catalogo,valor,activo',[req.body.activo,id,catalogo]);
      await c.query('COMMIT');res.json(rows[0]);
    } catch(e){if(c)await c.query('ROLLBACK').catch(()=>{});next(e);} finally{c?.release();}
  });
  return router;
}
export function crearRutasOpciones(pool) {
  const r=Router();
  r.get('/:area',async(req,res,next)=>{
    const {area}=req.params, rol=String(req.user?.rol||'').trim().toLowerCase();
    const permitido=area==='seguridad'?['admin','administrador','seguridad','gerencia'].includes(rol):area==='ti' && ['admin','administrador','ti','supervisor','gerencia'].includes(rol);
    if(!permitido)return res.status(403).json({error:'No autorizado.'});
    try {const ids=Object.keys(CATALOGOS).filter(k=>CATALOGOS[k].area===area);const {rows}=await pool.query('SELECT catalogo,valor FROM public.erp_catalogo_opciones WHERE catalogo=ANY($1::text[]) AND activo ORDER BY id',[ids]);res.set('Cache-Control','private, no-store').json({opciones:rows});}catch(e){next(e);}
  });
  return r;
}
