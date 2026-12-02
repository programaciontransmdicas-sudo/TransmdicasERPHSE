import React, { useEffect, useMemo, useState } from 'react';
import { BASE_API_URL } from '../services/api';
import './tiPr01/tiPr01.css';
import './mantenimientoOficina.css';
import { EvidenciasOficina } from './EvidenciasOficina';
import { filtrarVisitas } from './filtrosOficina';

const ruta = `${BASE_API_URL}/api/programas-mantenimiento/oficina`;
const dia = valor => valor ? String(valor).slice(0, 10) : '';
const mostrarFecha = valor => dia(valor) ? new Date(`${dia(valor)}T12:00:00Z`).toLocaleDateString('es-PE', { timeZone: 'UTC', day: '2-digit', month: 'short', year: 'numeric' }) : '—';
import secciones from './actividadesOficina.json';
const actividades = new Set(secciones.flatMap(s => s.actividades));
const esMetadato = c => c === '__hallazgos_adicionales' || c === '__hay_hallazgos';
const respuestaHallazgos = orden => orden?.checklist?.__hay_hallazgos || (orden?.checklist?.__hallazgos_adicionales?.trim() ? 'SI' : '');
async function solicitar(path, opciones = {}) {
  const respuesta = await fetch(`${ruta}${path}`, { ...opciones, headers: { Authorization: `Bearer ${localStorage.getItem('nexus_token')}`, ...(opciones.headers || {}) } });
  const cuerpo = await respuesta.json();
  if (!respuesta.ok) throw new Error(cuerpo.error || 'No se pudo completar la operación');
  return cuerpo;
}
export function MantenimientoOficina({ puedeEditar = false }) {
  const [visitas, setVisitas] = useState([]);
  const [error, setError] = useState(''), [mensaje, setMensaje] = useState(''), [cargando, setCargando] = useState(false);
  const [busqueda, setBusqueda] = useState(''), [semana, setSemana] = useState(0), [seleccion, setSeleccion] = useState(null);
  const [vista, setVista] = useState('programa'), [criticidad, setCriticidad] = useState(''), [ubicacion, setUbicacion] = useState(''), [area, setArea] = useState(''), [estado, setEstado] = useState('');
  const [orden, setOrden] = useState(null), [fecha, setFecha] = useState(''), [motivo, setMotivo] = useState('');
  const [identidad, setIdentidad] = useState(null);
  const cargar = async () => { const data = await solicitar('/programa'); setVisitas(data.visitas); return data.visitas; };
  useEffect(() => { cargar().catch(e => setError(e.message)); }, []);
  useEffect(() => { if (puedeEditar) solicitar('/mi-identidad').then(setIdentidad).catch(() => setIdentidad({ disponible: false, mensaje: 'No se pudo obtener la identidad de tu usuario.' })); }, [puedeEditar]);
  const ejecutar = async (fn) => { setError(''); setMensaje(''); setCargando(true); try { await fn(); } catch (e) { setError(e.message); } finally { setCargando(false); } };
  const pendientes = useMemo(() => visitas.filter(v => ['PROGRAMADO', 'REPROGRAMADO'].includes(v.estado_visita)), [visitas]);
  const fechas = useMemo(() => [...new Set(pendientes.map(v => dia(v.fecha_programada)))].sort(), [pendientes]);
  const fechasVisibles = fechas.slice(semana, semana + 8);
  const ubicaciones = [...new Set(visitas.map(v => v.ubicacion).filter(Boolean))].sort();
  const areas = [...new Set(visitas.map(v => v.area).filter(Boolean))].sort();
  const filas = filtrarVisitas(visitas, { busqueda, criticidad, ubicacion, area, estado });
  const seleccionar = v => { setMensaje(''); setError(''); setSeleccion(v); setOrden(v.orden_id ? { id: v.orden_id, estado: v.estado_orden, tecnico: v.tecnico || '', tecnico_dni: v.tecnico_dni || '', fecha_ejecucion: dia(v.fecha_ejecucion), duracion_minutos: v.duracion_minutos || '', diagnostico: v.diagnostico || '', observaciones: v.observaciones || '', checklist: v.checklist || {}, revision: v.revision } : null); setFecha(''); setMotivo(''); };
  const abrir = () => ejecutar(async () => { const { orden: o } = await solicitar(`/visitas/${seleccion.visita_id}/orden`, { method: 'POST' }); setOrden({ ...o, fecha_ejecucion: dia(o.fecha_ejecucion), checklist: o.checklist || {} }); setMensaje('Orden abierta. Completa los datos del mantenimiento.'); await cargar(); });
  const guardar = cerrar => ejecutar(async () => { 
    const { orden: o } = await solicitar(`/ordenes/${orden.id}${cerrar ? '/cerrar' : ''}`, { method: cerrar ? 'POST' : 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(orden) }); setOrden({ ...o, fecha_ejecucion: dia(o.fecha_ejecucion) }); setMensaje(cerrar ? `Orden cerrada. Próximo mantenimiento: ${mostrarFecha(o.siguiente_visita?.fecha_programada)}.` : 'Orden guardada.'); await cargar(); });
  const reprogramar = () => ejecutar(async () => { await solicitar(`/visitas/${seleccion.visita_id}/reprogramar`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fecha, motivo, revision: seleccion.revision_visita }) }); const lista = await cargar(); seleccionar(lista.find(v => v.visita_id === seleccion.visita_id)); setMensaje('Fecha reprogramada.'); });
  return <div className="ti">
    <h2>TI-PR-02 · Mantenimiento de laptops</h2>
    <p>Programa, órdenes de trabajo y seguimiento de los equipos de oficina.</p>
    {error && <div className="ti-badbox" role="alert">{error}
    </div>
    }
    {mensaje && <div className="ti-infobox" role="status">
      {mensaje}
    </div>}
    {!visitas.length && !error &&
      <div className="ti-card">
        <h3>Programación no disponible</h3>
        <div className="ti-pad">Todavía no se encuentra la programación en la base de datos.
        </div>
      </div>}
    {!!visitas.length && <>
      <nav className="oficina-tabs" aria-label="Secciones de mantenimiento">
        {[['programa', 'Programa'], ['ordenes', 'Órdenes de trabajo'], ['historial', 'Historial']].map(([id, nombre]) =>
          <button key={id} className={`ti-btn ${vista === id ? 'primary' : ''}`} aria-pressed={vista === id} onClick={() => { setVista(id); setEstado(''); }}>{nombre}
          </button>)}
      </nav>
      <div className="oficina-resumen">
        <div>
          <span>Equipos en el programa</span>
          <strong>{new Set(visitas.map(v => v.equipo_id)).size}</strong>
        </div>
        <div><span>Alta o grave pendientes</span>
          <strong>
            {new Set(pendientes.filter(v => ['ALTA', 'ALTO', 'GRAVE'].includes(v.criticidad)).map(v => v.equipo_id)).size}
          </strong>
        </div>
        <div>
          <span>Ejecutados</span>
          <strong>{visitas.filter(v => v.estado_visita === 'EJECUTADO').length}</strong>
        </div>
        <div>
          <span>Última fecha proyectada</span>
          <strong>{mostrarFecha(fechas.at(-1))}</strong>
        </div>
      </div>
      <div className="ti-bar oficina-filtros">
        <input placeholder="Buscar código, usuario o área" value={busqueda} onChange={e => setBusqueda(e.target.value)} />
        <select aria-label="Filtrar criticidad" value={criticidad} onChange={e => setCriticidad(e.target.value)}>
          <option value="">Todas las criticidades</option>
          {[...new Set(visitas.map(v => v.criticidad))].sort().map(x => <option key={x}>{x}</option>)}
        </select>
        <select aria-label="Filtrar ubicación" value={ubicacion} onChange={e => setUbicacion(e.target.value)}>
          <option value="">Todas las ubicaciones</option>
          {ubicaciones.map(x => <option key={x}>{x}</option>)}
        </select>
        <select aria-label="Filtrar área" value={area} onChange={e => setArea(e.target.value)}>
          <option value="">Todas las áreas</option>
          {areas.map(x => <option key={x}>{x}</option>)}
        </select>
        <select aria-label="Filtrar estado" value={estado} onChange={e => setEstado(e.target.value)}>
          <option value="">Todos los estados</option>
          {(vista === 'programa' ? ['PROGRAMADO', 'REPROGRAMADO'] : ['PROGRAMADO', 'REPROGRAMADO', 'EJECUTADO']).map(x =>
            <option key={x}>{x}</option>)}
        </select>
      </div>
    </>}
    {!!visitas.length && vista === 'programa' &&
      <div className="ti-card">
        <h3>Programación por semana</h3>
        <div className="ti-pad">
          <div className="ti-bar">
            <button className="ti-btn" onClick={() => setSemana(Math.max(0, semana - 8))} disabled={!semana}>Semanas anteriores</button>
            <button className="ti-btn" onClick={() => setSemana(semana + 8)} disabled={semana + 8 >= fechas.length}>Semanas siguientes</button>
          </div>
          <div className="ti-matrix">
            <table>
              <thead>
                <tr>
                  <th className="ti-plate">Equipo / usuario</th>
                  {fechasVisibles.map(f =>
                    <th key={f}>{mostrarFecha(f)}
                    </th>)}
                  <th>Prioridad</th>
                </tr>
              </thead>
              <tbody>{filas.filter(v => ['PROGRAMADO', 'REPROGRAMADO'].includes(v.estado_visita)).map(v =>
                <tr key={v.visita_id}>
                  <td className="ti-plate">
                    <strong>{v.codigo}</strong>
                    <br />{v.nombre_usuario}</td>
                  {fechasVisibles.map(f =>
                    <td key={f}>{dia(v.fecha_programada) === f ?
                      <button className="ti-btn small" onClick={() => seleccionar(v)}>{v.estado_visita === 'EJECUTADO' ? 'Ejecutado' : 'Preventivo'}</button>
                      : '·'}</td>)}
                  <td>{v.ciclo > 1 ? 'Mantenimiento realizado' : v.criticidad}
                  </td>
                </tr>)}
              </tbody>
            </table>
          </div>
        </div>
      </div>}
    {!!visitas.length && vista !== 'programa' &&
      <div className="ti-card">
        <h3>{vista === 'ordenes' ? 'Órdenes de trabajo' : 'Historial de mantenimientos'}
        </h3>
        <div className="ti-pad">
          <div className="ti-matrix">
            <table>
              <thead>
                <tr>{['Orden', 'Equipo', 'Fecha programada', 'Técnico', 'Estado', ''].map((t, i) =>
                  <th key={i}>{t}</th>)}
                </tr>
              </thead>
              <tbody>{filas.filter(v => (vista === 'ordenes' && v.orden_id) || (vista === 'historial' && v.estado_orden === 'CERRADA')).map(v =>
                <tr key={v.visita_id}><td>OT-{v.orden_id}
                </td>
                  <td>{v.codigo} · {v.nombre_usuario}
                  </td>
                  <td>{mostrarFecha(v.fecha_programada)}
                  </td>
                  <td>{v.tecnico || '—'}
                  </td>
                  <td>{v.estado_orden}
                  </td>
                  <td>
                    <button className="ti-btn small" onClick={() => seleccionar(v)}>Ver detalle</button>
                  </td>
                </tr>)}
              </tbody>
            </table>
          </div>
        </div>
      </div>}
    {seleccion && <div className="ti-drawer-overlay" onClick={() => { setSeleccion(null); setOrden(null); }}><div className="ti-drawer on" role="dialog" aria-modal="true" aria-label="Detalle del equipo" onClick={e => e.stopPropagation()}><div className="ti-pad"><button className="ti-btn" onClick={() => { setSeleccion(null); setOrden(null); }}>Cerrar</button><h2>{seleccion.codigo} · {seleccion.marca}</h2><p>{seleccion.nombre_usuario} · {seleccion.area}</p><p>Programado: <strong>{mostrarFecha(seleccion.fecha_programada)}</strong> · {seleccion.ciclo > 1 ? 'Mantenimiento anterior realizado' : `Prioridad: ${seleccion.criticidad}`}</p><p>{seleccion.ciclo > 1 ? 'Fecha del siguiente mantenimiento' : 'Fecha del programa original'}: {mostrarFecha(seleccion.fecha_original)} · Estado: {seleccion.estado_visita}</p><p>{seleccion.observacion}</p>{error && <div className="ti-badbox" role="alert">{error}</div>}{mensaje && <div className="ti-infobox" role="status">{mensaje}</div>}
      {!orden && puedeEditar && <button className="ti-btn primary" disabled={cargando} onClick={abrir}>Crear y abrir OT</button>}
      {orden && <section><h3>Orden de trabajo #{orden.id} · {orden.estado}</h3><fieldset disabled={!puedeEditar || orden.estado !== 'ABIERTA' || cargando}><label>Técnico responsable <input readOnly value={orden.estado === 'CERRADA' ? (orden.tecnico || 'No registrado') : (identidad?.nombre || (puedeEditar ? 'No disponible' : 'Se registrará al cerrar'))} /></label><label>DNI del técnico <input readOnly value={orden.estado === 'CERRADA' ? (orden.tecnico_dni || 'No registrado') : (identidad?.dni || (puedeEditar ? 'No disponible' : 'Se registrará al cerrar'))} /></label>{orden.estado === 'ABIERTA' && <p>Se registrará automáticamente la identidad del usuario que cierre la OT.</p>}{orden.estado === 'ABIERTA' && identidad && !identidad.disponible && <div className="ti-badbox">{identidad.mensaje}</div>}<label>Fecha de ejecución <input type="date" value={orden.fecha_ejecucion || ''} onChange={e => setOrden({ ...orden, fecha_ejecucion: e.target.value })} /></label><label>Duración (minutos) <input type="number" min="1" max="1440" value={orden.duracion_minutos || ''} onChange={e => setOrden({ ...orden, duracion_minutos: e.target.value })} /></label><label>Diagnóstico <textarea value={orden.diagnostico || ''} onChange={e => setOrden({ ...orden, diagnostico: e.target.value })} /></label><h4>Procedimiento de mantenimiento</h4><p>Registra el resultado de cada actividad. Describe las observaciones y explica si alguna no aplica.</p>{!(orden.estado === 'CERRADA' && Object.keys(orden.checklist || {}).some(c => !actividades.has(c) && !esMetadato(c)) && !Object.keys(orden.checklist || {}).some(c => actividades.has(c))) && secciones.map(seccion => <details className="oficina-check-grupo" key={seccion.titulo}><summary>{seccion.titulo} <span>{seccion.actividades.filter(c => orden.checklist?.[c]?.estado).length} / {seccion.actividades.length} revisadas</span></summary>{seccion.actividades.map(c => {
        const valor = orden.checklist?.[c]; const dato = valor && typeof valor === 'object' ? valor : { estado: typeof valor === 'string' ? valor : '', nota: '' }; return <div className="oficina-check" key={c}><div className="oficina-actividad">
          <span className="oficina-actividad-texto">
            {c}
          </span>

          <div
            className="oficina-opciones"
            role="group"
            aria-label={`Resultado de ${c}`}
          >
            {['Realizado', 'Con observación', 'No aplica'].map(opcion => (
              <button
                key={opcion}
                type="button"
                className={`oficina-opcion ${dato.estado === opcion ? 'seleccionada' : ''
                  }`}
                aria-pressed={dato.estado === opcion}
                onClick={() =>
                  setOrden({
                    ...orden,
                    checklist: {
                      ...orden.checklist,
                      [c]: {
                        ...dato,
                        estado: opcion
                      }
                    }
                  })
                }
              >
                {opcion}
              </button>
            ))}
          </div>
        </div>{['Con observación', 'No aplica'].includes(dato.estado) &&
          <label>{dato.estado === 'No aplica' ? 'Motivo por el que no aplica' : 'Detalle de la observación'}
            <textarea maxLength={1500} value={dato.nota}
              onChange={e => setOrden({ ...orden, checklist: { ...orden.checklist, [c]: { ...dato, nota: e.target.value } } })} />
          </label>}
        </div>
      })}</details>
      )}{Object.keys(orden.checklist || {}).some(c => !actividades.has(c) && !esMetadato(c)) &&
        <details>
          <summary>Actividades registradas anteriormente</summary>
          {Object.entries(orden.checklist).filter(([c]) => !actividades.has(c) && !esMetadato(c)).map(([c, v]) =>
            <p key={c}>{c}: {typeof v === 'string' ? v : v?.estado}</p>)}
        </details>}
        <div className="oficina-hallazgos">
          <h4>¿Se encontró algo adicional?</h4>
          <div className="oficina-respuestas">{[['SI', 'Sí'], ['NO', 'No']].map(([valor, etiqueta]) =>
            <label key={valor}>
              <input type="radio" name="hayHallazgos" value={valor}
                checked={respuestaHallazgos(orden) === valor}
                onChange={() => setOrden({ ...orden, checklist: { ...orden.checklist, __hay_hallazgos: valor } })} />{etiqueta}
            </label>)}
          </div>{respuestaHallazgos(orden) === 'SI' && <>
            <label>Descripción del hallazgo o trabajo adicional
              <textarea maxLength={5000} value={orden.checklist?.__hallazgos_adicionales || ''}
                onChange={e => setOrden({
                  ...orden, checklist:
                  { ...orden.checklist, __hallazgos_adicionales: e.target.value }
                })}
                placeholder="Describe lo que se encontró o el trabajo adicional" />
            </label>
            <EvidenciasOficina key={orden.id} ordenId={orden.id}
              editable={puedeEditar && orden.estado === 'ABIERTA'} /></>}
        </div>
        <label>Trabajo realizado y observaciones
          <textarea value={orden.observaciones || ''}
            onChange={e => setOrden({ ...orden, observaciones: e.target.value })} />
        </label>
        <button className="ti-btn" onClick={() => guardar(false)}>Guardar OT</button>
        <button className="ti-btn primary" disabled={!identidad?.disponible} onClick={() => guardar(true)}>Cerrar OT</button>
      </fieldset>{orden.estado === 'CERRADA' && respuestaHallazgos(orden) !== 'SI' && <details>
        <summary>Fotografías registradas anteriormente</summary>
        <EvidenciasOficina key={orden.id} ordenId={orden.id} editable={false} />
      </details>}
      </section>}
      {puedeEditar && !orden && (
        <details className="oficina-reprogramacion">
          <summary>Reprogramar</summary>

          <div className="oficina-reprogramacion-contenido">
            <p>
              Selecciona el nuevo jueves e indica el motivo del cambio.
            </p>

            <label>
              Nuevo jueves
              <input
                type="date"
                value={fecha}
                onChange={e => setFecha(e.target.value)}
              />
            </label>

            <label>
              Motivo
              <textarea
                value={motivo}
                onChange={e => setMotivo(e.target.value)}
                placeholder="Indica por qué se reprograma"
                maxLength={1000}
              />
            </label>

            <button
              type="button"
              className="ti-btn primary"
              disabled={cargando}
              onClick={reprogramar}
            >
              Guardar nueva fecha
            </button>
          </div>
        </details>
      )}
    </div>
    </div>
    </div>
    }
  </div>;
}
