import { PaginacionSoporte, usePaginacionSoporte } from './reportesSoporte/PaginacionSoporte';
import { FiltrosSoporte, useFiltrosSoporte } from './reportesSoporte/FiltrosSoporte';
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState
} from 'react';

import toast from 'react-hot-toast';

import { api } from '../services/api';
import { UiIcon } from './UiIcon';
import { CerrarReportePulseraModal } from './CerrarReportePulseraModal';

const ESTADOS = [
  'Pendiente',
  'En Proceso',
  'Resuelto'
];

const COLORES_ESTADO = {
  Pendiente: {
    background: '#fff6e4',
    color: '#b66a00'
  },
  'En Proceso': {
    background: '#e8f1ff',
    color: '#2458e8'
  },
  Resuelto: {
    background: '#e7f9f1',
    color: '#0e9f6e'
  }
};
const codigoReporte = id => `PUL-${String(id).padStart(4, '0')}`;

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

const formatearFecha = valor => {
  if (!valor) return '—';

  const [anio, mes, dia] =
    String(valor)
      .slice(0, 10)
      .split('-');

  return dia && mes && anio
    ? `${dia}/${mes}/${anio}`
    : valor;
};

const formatearHora = valor =>
  valor
    ? String(valor).slice(0, 5)
    : '—';

export function ReportesPulserasPanel({
  canManage,
  onCrearEntrega,
  onVerEntrega,
  isAdmin = false

}) {
  const [reportePorCerrar, setReportePorCerrar] = useState(null);
  const [reporteConMotivo, setReporteConMotivo] = useState(null);
  const dialogoMotivo = useRef(null);
  const tituloMotivo = useId();
  const [reportes, setReportes] =
    useState([]);

  const [loading, setLoading] =
    useState(true);

  const filtros = useFiltrosSoporte('pulseras', reportes);
  const filtrados = filtros.filtrar(reportes);
  const paginacion = usePaginacionSoporte(filtrados, JSON.stringify(filtros.filtros));

  const [updatingId, setUpdatingId] =
    useState(null);

  const cargarReportes =
    useCallback(async () => {
      try {
        setLoading(true);

        const data =
          await api.getReportesPulseras();

        setReportes(
          Array.isArray(data)
            ? data
            : []
        );
      } catch (error) {
        toast.error(
          error.message ||
          'No se pudieron cargar los reportes'
        );
      } finally {
        setLoading(false);
      }
    }, []);

  useEffect(() => {
    cargarReportes();
  }, [cargarReportes]);

  const cambiarEstado =
    async (id, estado) => {
      if (estado === 'Resuelto') {
        setReportePorCerrar(reportes.find(reporte => reporte.id === id));
        return;
      }
      try {
        setUpdatingId(id);

        await api.updateEstadoReportePulsera(
          id,
          estado
        );

        setReportes(actuales =>
          actuales.map(reporte =>
            reporte.id === id
              ? {
                ...reporte,
                estado
              }
              : reporte
          )
        );

        toast.success('Estado actualizado');
      } catch (error) {
        toast.error(
          error.message ||
          'No se pudo actualizar el estado'
        );
      } finally {
        setUpdatingId(null);
      }
    };
  const eliminarReporte = async reporte => {
    if (!isAdmin || updatingId !== null) return;

    const confirmado = window.confirm(
      `¿Eliminar definitivamente el reporte PUL-${reporte.id}?`
    );

    if (!confirmado) return;

    try {
      setUpdatingId(reporte.id);

      await api.deleteReportePulsera(reporte.id);

      setReportes(actuales =>
        actuales.filter(item => item.id !== reporte.id)
      );

      toast.success('Reporte de pulsera eliminado');
    } catch (error) {
      toast.error(error.message || 'No se pudo eliminar el reporte');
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
        Cargando reportes de pulseras...
      </div>
    );
  }

  return (
    <section>
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: '1rem',
        flexWrap: 'wrap',
        marginBottom: '1rem'
      }}>
        <div>
          <h3 style={{
            margin: 0,
            color: 'var(--text-primary)'
          }}>
            Reportes de pulseras
          </h3>

          <p style={{
            margin: '0.3rem 0 0',
            color: 'var(--text-secondary)',
            fontSize: '0.9rem'
          }}>
            {reportes.length} reporte(s) registrado(s)
          </p>
        </div>

        <button
          type="button"
          onClick={cargarReportes}
          className="ui-button ui-button-secondary"
        >
          <UiIcon name="refresh" />
          Actualizar
        </button>
      </div>

      <FiltrosSoporte tipo="pulseras" control={filtros} registros={filtrados} />
      {filtrados.length === 0 ? (
        <div style={{
          padding: '3rem',
          textAlign: 'center',
          color: 'var(--text-secondary)',
          backgroundColor: 'var(--card-bg)',
          border: '1px solid var(--border-color)',
          borderRadius: '1rem'
        }}>
          No hay reportes de pulseras que coincidan con los filtros.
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
                  'Reporte',
                  'Solicitante',
                  'Receptor',
                  'Operación',
                  'Llegada de personal',
                  'Motivo',
                  'Evidencia',
                  'Ingreso',
                  'Estado',
                  'Cierre'
                ].map(titulo => (
                  <th
                    key={titulo}
                    style={{
                      padding: '0.85rem',
                      fontSize: '0.78rem',
                      textTransform: 'uppercase',
                      borderBottom:
                        '1px solid var(--border-color)'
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
              {paginacion.registros.map(reporte => {
                const colorEstado =
                  COLORES_ESTADO[
                  reporte.estado
                  ] ||
                  COLORES_ESTADO.Pendiente;

                return (
                  <tr
                    key={reporte.id}
                    style={{
                      color: 'var(--text-primary)',
                      borderBottom:
                        '1px solid var(--border-color)'
                    }}
                  >
                    <td data-label="Reporte" style={{
                      padding: '0.85rem',
                      fontWeight: '700'
                    }}>
                      {codigoReporte(reporte.id)}
                    </td>

                    <td data-label="Solicitante" style={{ padding: '0.85rem' }}>
                      {reporte.nombre_solicitante || '—'}
                    </td>

                    <td data-label="Receptor" style={{ padding: '0.85rem' }}>
                      {reporte.nombre_receptor || '—'}
                    </td>

                    <td data-label="Operación" style={{ padding: '0.85rem' }}>
                      {reporte.operacion || '—'}
                    </td>

                    <td data-label="Llegada de personal" style={{
                      padding: '0.85rem',
                      whiteSpace: 'nowrap'
                    }}>
                      <strong>
                        {formatearFecha(
                          reporte.fecha_llegada_personal
                        )}
                      </strong>

                      <div style={{
                        marginTop: '0.25rem',
                        color: 'var(--text-secondary)',
                        fontSize: '0.82rem'
                      }}>
                        {formatearHora(
                          reporte.hora_llegada_personal
                        )}
                      </div>
                    </td>

                    <td data-label="Motivo" className="soporte-pulseras-motivo">
                      {reporte.motivo_renovacion?.trim() ? (
                        <div>
                          <div className="soporte-pulseras-motivo-vista">
                            {reporte.motivo_renovacion}
                          </div>
                          <button
                            type="button"
                            className="ui-button ui-button-secondary"
                            aria-label={`Ver motivo de ${codigoReporte(reporte.id)}`}
                            onClick={() => {
                              setReporteConMotivo(reporte);
                              dialogoMotivo.current.showModal();
                            }}
                          >
                            Ver motivo
                          </button>
                        </div>
                      ) : '—'}
                    </td>

                    <td data-label="Evidencia" style={{ padding: '0.85rem' }}>
                      {reporte.evidencia_url ? (
                        <button
                          type="button"
                          className="ui-button ui-button-secondary"
                          onClick={() =>
                            window.open(
                              reporte.evidencia_url,
                              '_blank',
                              'noopener,noreferrer'
                            )
                          }
                        >
                          Ver
                        </button>
                      ) : (
                        '—'
                      )}
                    </td>

                    <td data-label="Ingreso" style={{
                      padding: '0.85rem',
                      whiteSpace: 'nowrap'
                    }}>
                      {formatearFechaHora(
                        reporte.fecha_creacion
                      )}
                    </td>

                    <td data-label="Estado" style={{ padding: '0.85rem' }}>
                      {canManage ? (
                        <select
                          value={
                            reporte.estado ||
                            'Pendiente'
                          }
                          disabled={
                            updatingId === reporte.id || reporte.estado === 'Resuelto'
                          }
                          onChange={event =>
                            cambiarEstado(
                              reporte.id,
                              event.target.value
                            )
                          }
                          style={{
                            padding: '0.45rem 0.65rem',
                            borderRadius: '2rem',
                            border:
                              '1px solid var(--border-color)',
                            fontWeight: '700',
                            cursor: 'pointer',
                            ...colorEstado
                          }}
                        >
                          {ESTADOS.map(estado => (
                            <option
                              key={estado}
                              value={estado}
                            >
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
                          {reporte.estado || 'Pendiente'}
                        </span>
                      )}
                    </td>
                    <td data-label="Cierre" style={{ padding: '0.85rem', minWidth: '180px', maxWidth: '300px', overflowWrap: 'anywhere' }}>
                      {reporte.aplica_cambio === true ? (
                        <div>
                          <span>
                            Cambio de pulsera · Entrega #{reporte.entrega_ti_id}
                          </span>

                          {reporte.entrega_ti_id && onVerEntrega && (
                            <button
                              type="button"
                              className="ui-button ui-button-secondary"
                              style={{ display: 'flex', marginTop: '0.5rem' }}
                              onClick={() => onVerEntrega(reporte.entrega_ti_id)}
                            >
                              <UiIcon name="eye" />
                              Ver entrega TI
                            </button>
                          )}
                        </div>
                      ) : reporte.aplica_cambio === false ? (
                        <>
                          <div style={{ whiteSpace: 'pre-wrap' }}>{reporte.motivo_sin_cambio}</div>
                          {reporte.evidencia_cierre_url && <a href={reporte.evidencia_cierre_url} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-block', marginTop: '0.5rem', color: 'var(--primary-color, #2458e8)' }}>Ver evidencia del cierre</a>}
                        </>
                      ) : reporte.estado === 'Resuelto' ? 'Cierre anterior' : '—'}
                    </td>
                    {isAdmin && (
                      <td data-label="Acciones" style={{ padding: '0.85rem' }}>
                        <button
                          type="button"
                          className="ui-button ui-button-danger"
                          disabled={updatingId !== null}
                          onClick={() => eliminarReporte(reporte)}
                        >
                          <UiIcon name="trash" />
                          {updatingId === reporte.id ? 'Procesando…' : 'Eliminar'}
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
      <PaginacionSoporte control={paginacion} nombre="reportes" />
      <dialog
        ref={dialogoMotivo}
        aria-labelledby={tituloMotivo}
        className="soporte-pulseras-motivo-dialogo"
      >
        <header>
          <h4 id={tituloMotivo}>
            Motivo del reporte{reporteConMotivo && ` ${codigoReporte(reporteConMotivo.id)}`}
          </h4>
          <form method="dialog">
            <button type="submit" className="ui-button ui-button-secondary">Cerrar</button>
          </form>
        </header>
        <p>{reporteConMotivo?.motivo_renovacion}</p>
      </dialog>
      {reportePorCerrar && <CerrarReportePulseraModal
        key={reportePorCerrar.id}
        reporte={reportePorCerrar}
        onClose={() => setReportePorCerrar(null)}
        onCrearEntrega={onCrearEntrega}
        onCerrado={cerrado => {
          setReportes(actuales => actuales.map(reporte => reporte.id === cerrado.id ? { ...reporte, ...cerrado } : reporte));
          setReportePorCerrar(null);
        }}
      />}
    </section>
  );
}
