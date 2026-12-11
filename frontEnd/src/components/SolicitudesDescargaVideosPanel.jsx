import { RechazoSolicitudVideosModal } from './RechazoSolicitudVideosModal';
import { PaginacionSoporte, usePaginacionSoporte } from './reportesSoporte/PaginacionSoporte';
import { FiltrosSoporte, useFiltrosSoporte } from './reportesSoporte/FiltrosSoporte';
import { formatearPlaca } from '../utils/formatos';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import toast from 'react-hot-toast';

import { api } from '../services/api';
import { UiIcon } from './UiIcon';
import { RespuestaSolicitudVideosModal } from './RespuestaSolicitudVideosModal';

const ESTADOS = [
  'Pendiente',
  'En proceso',
  'Atendida',
  'Rechazada'
];

const COLORES_ESTADO = {
  Pendiente: {
    background: '#fff6e4',
    color: '#b66a00'
  },
  'En proceso': {
    background: '#e8f1ff',
    color: '#2458e8'
  },
  Atendida: {
    background: '#e7f9f1',
    color: '#0e9f6e'
  },
  Rechazada: {
    background: '#fdeae8',
    color: '#dc3b2a'
  }
};

const formatearFecha = valor => {
  if (!valor) return '—';

  const fecha = String(valor).slice(0, 10);
  const [anio, mes, dia] = fecha.split('-');

  return dia && mes && anio
    ? `${dia}/${mes}/${anio}`
    : valor;
};

const formatearFechaHora = valor => {
  if (!valor) return '—';

  return new Date(valor).toLocaleString(
    'es-PE',
    {
      dateStyle: 'short',
      timeStyle: 'short'
    }
  );
};

const formatearHora = valor =>
  valor ? String(valor).slice(0, 5) : '—';

const codigoSolicitud = id => `DVD-${String(id).padStart(4, '0')}`;

const formatearHorario = horario =>
  `${formatearFecha(horario.fecha_descarga)} · ${formatearHora(horario.hora_inicio)} – ${formatearHora(horario.hora_fin)}`;

const formatearLlegada = horario =>
  `Llegada: ${formatearFecha(horario.fecha_llegada_unidad)} ${formatearHora(horario.hora_llegada_unidad)}`;

const horariosPorPlaca = solicitud => {
  const detalles = solicitud.detalles_placas?.length
    ? solicitud.detalles_placas
    : (solicitud.placas || []).map(placa => ({ ...solicitud, placa }));
  const grupos = new Map();
  for (const detalle of detalles) {
    if (!grupos.has(detalle.placa)) grupos.set(detalle.placa, []);
    grupos.get(detalle.placa).push(detalle);
  }
  return grupos;
};

export function SolicitudesDescargaVideosPanel({
  canManage,
  isAdmin = false
}) {
  const [solicitudes, setSolicitudes] = useState([]);
  const [loading, setLoading] = useState(true);
  const filtros = useFiltrosSoporte('videos', solicitudes);
  const filtrados = filtros.filtrar(solicitudes);
  const paginacion = usePaginacionSoporte(filtrados, JSON.stringify(filtros.filtros));

  const [updatingId, setUpdatingId] = useState(null);
  const [respuesta, setRespuesta] = useState(null);
  const [rechazo, setRechazo] = useState(null);
  const [detalleHorarios, setDetalleHorarios] = useState(null);
  const dialogoHorarios = useRef(null);
  const tituloHorarios = useId();

  const cargarSolicitudes = useCallback(async () => {
    try {
      setLoading(true);

      const data =
        await api.getSolicitudesDescargaVideos();

      setSolicitudes(
        Array.isArray(data) ? data : []
      );
    } catch (error) {
      toast.error(
        error.message ||
        'No se pudieron cargar las solicitudes'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let activa = true;
    Promise.resolve().then(() => { if (activa) cargarSolicitudes(); });
    return () => { activa = false; };
  }, [cargarSolicitudes]);

  const cambiarEstado = async (id, estado, entrega = {}) => {
    try {
      setUpdatingId(id);

      const resultado = await api.updateEstadoSolicitudDescargaVideos(
        id,
        estado,
        entrega
      );

      setSolicitudes(actuales =>
        actuales.map(solicitud =>
          solicitud.id === id
            ? { ...solicitud, ...resultado.solicitud, estado }
            : solicitud
        )
      );

      toast.success(estado === 'Atendida' ? 'Videos entregados. La solicitud fue atendida.' : 'Estado actualizado');
      return true;
    } catch (error) {
      toast.error(
        error.message ||
        'No se pudo actualizar el estado'
      );
      return false;
    } finally {
      setUpdatingId(null);
    }
  };
  const eliminarSolicitud = async solicitud => {
    if (!isAdmin || updatingId !== null) return;

    const confirmado = window.confirm(
      `¿Eliminar definitivamente la solicitud DVD-${solicitud.id}?`
    );

    if (!confirmado) return;

    try {
      setUpdatingId(solicitud.id);

      await api.deleteSolicitudDescargaVideos(solicitud.id);

      setSolicitudes(actuales =>
        actuales.filter(item => item.id !== solicitud.id)
      );

      toast.success('Solicitud de videos eliminada');
    } catch (error) {
      toast.error(error.message || 'No se pudo eliminar la solicitud');
    } finally {
      setUpdatingId(null);
    }
  };
  if (loading) {
    return (
      <div style={{
        padding: '3rem',
        textAlign: 'center',
        color: 'var(--text-secondary)'
      }}>
        Cargando solicitudes de descarga...
      </div>
    );
  }

  return (
    <section>
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '1rem',
        marginBottom: '1rem',
        flexWrap: 'wrap'
      }}>
        <div>
          <h3 style={{
            margin: 0,
            color: 'var(--text-primary)'
          }}>
            Solicitudes de descarga de videos
          </h3>
          <p style={{
            margin: '0.3rem 0 0',
            color: 'var(--text-secondary)',
            fontSize: '0.9rem'
          }}>
            {solicitudes.length} solicitud(es) registrada(s)
          </p>
        </div>

        <button
          type="button"
          onClick={cargarSolicitudes}
          className="ui-button ui-button-secondary"
        >
          <UiIcon name="refresh" />
          Actualizar
        </button>
      </div>

      <FiltrosSoporte tipo="videos" control={filtros} registros={filtrados} />
      {filtrados.length === 0 ? (
        <div style={{
          padding: '3rem',
          textAlign: 'center',
          color: 'var(--text-secondary)',
          backgroundColor: 'var(--card-bg)',
          border: '1px solid var(--border-color)',
          borderRadius: '1rem'
        }}>
          No hay solicitudes que coincidan con los filtros.
        </div>
      ) : (
        <div style={{
          overflowX: 'auto',
          border: '1px solid var(--border-color)',
          borderRadius: '1rem',
          backgroundColor: 'var(--card-bg)'
        }}>
          <table className="soporte-tabla-adaptable" style={{
            width: '100%',
            minWidth: '1100px',
            borderCollapse: 'collapse'
          }}>
            <thead>
              <tr style={{
                backgroundColor: 'var(--bg-secondary)',
                color: 'var(--text-secondary)',
                textAlign: 'left'
              }}>
                {[
                  'Solicitud',
                  'Solicitante',
                  'Operación',
                  'Placas',
                  'Descarga solicitada',
                  'Motivo',
                  'Ingreso',
                  'Estado',
                  'Respuesta'
                ].map(titulo => (
                  <th
                    key={titulo}
                    style={{
                      padding: '0.85rem',
                      fontSize: '0.78rem',
                      textTransform: 'uppercase',
                      borderBottom: '1px solid var(--border-color)'
                    }}
                  >
                    {titulo}
                  </th>
                ))}
                {isAdmin && (
                  <th style={{ padding: '0.85rem' }}>
                    Acciones
                  </th>
                )}
              </tr>
            </thead>

            <tbody>
              {paginacion.registros.map(solicitud => {
                const colorEstado =
                  COLORES_ESTADO[solicitud.estado] ||
                  COLORES_ESTADO.Pendiente;

                const grupos = horariosPorPlaca(solicitud);
                const placas = [...grupos.keys()];
                const totalHorarios = [...grupos.values()].reduce((total, horarios) => total + horarios.length, 0);
                const unicoHorario = grupos.get(placas[0])?.[0];

                return (
                  <tr
                    key={solicitud.id}
                    style={{
                      color: 'var(--text-primary)',
                      borderBottom: '1px solid var(--border-color)'
                    }}
                  >
                    <td data-label="Solicitud" style={{ padding: '0.85rem', fontWeight: '700' }}>
                      {codigoSolicitud(solicitud.id)}
                    </td>

                    <td data-label="Solicitante" style={{ padding: '0.85rem' }}>
                      {solicitud.nombre_solicitante || '—'}
                    </td>

                    <td data-label="Operación" style={{ padding: '0.85rem' }}>
                      {solicitud.operacion}
                    </td>

                    <td data-label="Placas" style={{ padding: '0.85rem' }}>
                      <div className="soporte-videos-placas">
                        {placas.slice(0, 2).map(placa => (
                          <span key={placa}>{formatearPlaca(placa)}</span>
                        ))}
                        {placas.length > 2 && <span>+{placas.length - 2}</span>}
                        {placas.length === 0 && '—'}
                      </div>
                    </td>

                    <td data-label="Descarga solicitada" style={{ padding: '0.85rem' }}>
                      {totalHorarios === 0 && '—'}
                      {totalHorarios === 1 && (
                        <div>
                          <div>{formatearHorario(unicoHorario)}</div>
                          <small className="soporte-videos-llegada">{formatearLlegada(unicoHorario)}</small>
                        </div>
                      )}
                      {totalHorarios > 1 && (
                        <div className="soporte-videos-resumen">
                          <span>{totalHorarios} horarios</span>
                          <button
                            type="button"
                            className="ui-button ui-button-secondary"
                            aria-label={`Ver horarios de ${codigoSolicitud(solicitud.id)}`}
                            onClick={() => {
                              setDetalleHorarios({ id: solicitud.id, grupos });
                              dialogoHorarios.current.showModal();
                            }}
                          >
                            Ver horarios
                          </button>
                        </div>
                      )}
                    </td>

                    <td data-label="Motivo" style={{
                      padding: '0.85rem',
                      maxWidth: '240px',
                      whiteSpace: 'normal'
                    }}>
                      {solicitud.motivo}
                    </td>

                    <td data-label="Ingreso" style={{ padding: '0.85rem', whiteSpace: 'nowrap' }}>
                      {formatearFechaHora(solicitud.fecha_ingreso)}
                    </td>

                    <td data-label="Estado" style={{ padding: '0.85rem' }}>
                      {canManage ? (
                        <select
                          value={solicitud.estado}
                          disabled={updatingId === solicitud.id}
                          onChange={event => {
                            const estado = event.target.value;
                            if (estado === 'Atendida') setRespuesta({ solicitud, soloLectura: false });
                            else if (estado === 'Rechazada') setRechazo({ solicitud, soloLectura: false });
                            else cambiarEstado(solicitud.id, estado);
                          }}
                          style={{
                            padding: '0.45rem 0.65rem',
                            borderRadius: '2rem',
                            border: '1px solid var(--border-color)',
                            fontWeight: '700',
                            cursor: 'pointer',
                            ...colorEstado
                          }}
                        >
                          {ESTADOS.map(estado => (
                            <option key={estado} value={estado}>
                              {estado}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span style={{
                          display: 'inline-block',
                          padding: '0.4rem 0.7rem',
                          borderRadius: '2rem',
                          fontSize: '0.8rem',
                          fontWeight: '700',
                          ...colorEstado
                        }}>
                          {solicitud.estado}
                        </span>
                      )}
                    </td>
                    <td data-label="Respuesta" style={{ padding: '0.85rem' }}>
                      {solicitud.estado === 'Rechazada' && <button type="button" className="ui-button ui-button-secondary" onClick={() => setRechazo({ solicitud, soloLectura: true })}>Ver rechazo</button>}
                      {solicitud.estado !== 'Rechazada' && (solicitud.estado === 'Atendida' || solicitud.enlaces_videos?.length > 0) &&
                        <button type="button" className="ui-button ui-button-secondary" onClick={() => setRespuesta({ solicitud, soloLectura: true })}>Ver respuesta</button>}
                      {canManage && solicitud.estado === 'Atendida' &&
                        <button type="button" className="ui-button ui-button-secondary" disabled={updatingId === solicitud.id}
                          style={{ marginTop: '0.4rem' }} onClick={() => setRespuesta({ solicitud, soloLectura: false })}>Editar entrega</button>}
                    </td>
                    {isAdmin && (
                      <td data-label="Acciones" style={{ padding: '0.85rem' }}>
                        <button
                          type="button"
                          className="ui-button ui-button-danger"
                          disabled={updatingId !== null}
                          onClick={() => eliminarSolicitud(solicitud)}
                        >
                          <UiIcon name="trash" />
                          {updatingId === solicitud.id ? 'Procesando…' : 'Eliminar'}
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <PaginacionSoporte control={paginacion} nombre="solicituds" />
      <dialog
        ref={dialogoHorarios}
        aria-labelledby={tituloHorarios}
        className="soporte-videos-horarios-dialogo"
      >
        <header>
          <h4 id={tituloHorarios}>
            Horarios de la solicitud{detalleHorarios && ` ${codigoSolicitud(detalleHorarios.id)}`}
          </h4>
          <form method="dialog">
            <button type="submit" className="ui-button ui-button-secondary">Cerrar</button>
          </form>
        </header>
        <div className="soporte-videos-horarios-lista">
          {detalleHorarios && Array.from(detalleHorarios.grupos, ([placa, horarios]) => (
            <section key={placa}>
              <h5>{formatearPlaca(placa)}</h5>
              <small className="soporte-videos-llegada">{formatearLlegada(horarios[0])}</small>
              <ul>
                {horarios.map(horario => (
                  <li key={JSON.stringify([horario.fecha_descarga, horario.hora_inicio, horario.hora_fin])}>
                    {formatearHorario(horario)}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </dialog>
      {rechazo && <RechazoSolicitudVideosModal key={rechazo.solicitud.id + String(rechazo.soloLectura)}
        solicitud={rechazo.solicitud} soloLectura={rechazo.soloLectura}
        guardando={updatingId === rechazo.solicitud.id}
        onCerrar={() => setRechazo(null)}
        onGuardar={async datos => {
          const ok = await cambiarEstado(rechazo.solicitud.id, 'Rechazada', datos);
          if (ok) setRechazo(null);
        }} />}
      {respuesta && <RespuestaSolicitudVideosModal key={respuesta.solicitud.id + String(respuesta.soloLectura)}
        solicitud={respuesta.solicitud} soloLectura={respuesta.soloLectura}
        guardando={updatingId === respuesta.solicitud.id}
        onCerrar={() => setRespuesta(null)}
        onGuardar={async entrega => {
          const ok = await cambiarEstado(respuesta.solicitud.id, 'Atendida', entrega);
          if (ok) setRespuesta(null);
        }} />}
    </section>
  );
}
