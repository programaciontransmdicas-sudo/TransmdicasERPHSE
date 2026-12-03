import { useState } from 'react';

const TAMANO_PAGINA = 8;

export function usePaginacionSoporte(registros, clave = '') {
  const [seleccion, setSeleccion] = useState({ clave, pagina: 1 });
  const totalPaginas = Math.max(1, Math.ceil(registros.length / TAMANO_PAGINA));
  const pagina = Math.min(seleccion.clave === clave ? seleccion.pagina : 1, totalPaginas);
  const inicio = (pagina - 1) * TAMANO_PAGINA;
  return {
    registros: registros.slice(inicio, inicio + TAMANO_PAGINA),
    total: registros.length,
    inicio: registros.length ? inicio + 1 : 0,
    fin: Math.min(inicio + TAMANO_PAGINA, registros.length),
    pagina, totalPaginas,
    irA: nueva => setSeleccion({ clave, pagina: Math.max(1, Math.min(nueva, totalPaginas)) })
  };
}

export function PaginacionSoporte({ control, nombre = 'registros' }) {
  if (!control.total) return null;
  return <nav className="soporte-paginacion" aria-label={`Páginas de ${nombre}`}>
    <span>Mostrando {control.inicio}–{control.fin} de {control.total}</span>
    <div className="soporte-paginacion-controles">
      <button type="button" className="ui-button ui-button-secondary" disabled={control.pagina === 1} onClick={() => control.irA(control.pagina - 1)}>Anterior</button>
      <span aria-live="polite">Página {control.pagina} de {control.totalPaginas}</span>
      <button type="button" className="ui-button ui-button-secondary" disabled={control.pagina === control.totalPaginas} onClick={() => control.irA(control.pagina + 1)}>Siguiente</button>
    </div>
  </nav>;
}
