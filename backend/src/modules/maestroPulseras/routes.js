import { Router } from 'express';
import ExcelJS from 'exceljs';
import { requirePermiso } from '../../middlewares/auth.js';
import { listarMaestroPulseras, listarHistorialPulseras } from './repository.js';

const router = Router();
router.use(requirePermiso('personal', 'ver'));

const filtrar = (filas, { buscar = '', operacion = '', estado = '' }) => {
  const termino = String(buscar).trim().toLowerCase();
  return filas.filter(fila =>
    (!estado || fila.estado === estado) &&
    (!operacion || fila.operacion === operacion) &&
    (!termino || [fila.dni, fila.nombre, fila.operacion, fila.modelo, fila.cargo]
      .some(valor => String(valor || '').toLowerCase().includes(termino)))
  );
};

router.get('/', async (_req, res, next) => {
  try {
    res.json(await listarMaestroPulseras());
  } catch (error) {
    next(error);
  }
});

router.get('/excel', async (req, res, next) => {
  try {
    const filas = filtrar(await listarMaestroPulseras(), req.query);
    const libro = new ExcelJS.Workbook();
    const hoja = libro.addWorksheet('Pulseras', { views: [{ state: 'frozen', ySplit: 1 }] });
    hoja.columns = [
      { header: 'DNI', key: 'dni', width: 14 },
      { header: 'Apellidos y nombres', key: 'nombre', width: 40 },
      { header: 'Cargo', key: 'cargo', width: 35 },
      { header: 'Operación', key: 'operacion', width: 30 },
      { header: 'Modelo', key: 'modelo', width: 28 },
      { header: 'Entrega', key: 'fecha_entrega', width: 15 },
      { header: 'Renovación', key: 'fecha_renovacion', width: 15 },
      { header: 'Estado', key: 'estado', width: 24 },
      { header: 'Estado personal', key: 'estado_personal', width: 20 },
      { header: 'Fuente', key: 'fuente', width: 18 }
    ];
    hoja.addRows(filas.map(fila => ({
      ...fila,
      fecha_entrega: fila.fecha_entrega ? new Date(fila.fecha_entrega + 'T00:00:00Z') : null,
      fecha_renovacion: fila.fecha_renovacion ? new Date(fila.fecha_renovacion + 'T00:00:00Z') : null
    })));
    hoja.getColumn('fecha_entrega').numFmt = 'dd/mm/yyyy';
    hoja.getColumn('fecha_renovacion').numFmt = 'dd/mm/yyyy';
    hoja.autoFilter = { from: 'A1', to: 'J1' };
    hoja.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    hoja.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF18314D' } };
    const archivo = await libro.xlsx.writeBuffer();
    res.set('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.attachment('maestro_pulseras.xlsx').send(Buffer.from(archivo));
  } catch (error) {
    next(error);
  }
});

router.get('/:dni/historial', async (req, res, next) => {
  try {
    const filas = await listarMaestroPulseras();
    if (!filas.some(fila => fila.dni === req.params.dni)) {
      return res.status(404).json({ error: 'Conductor no encontrado' });
    }
    res.json(await listarHistorialPulseras(req.params.dni));
  } catch (error) {
    next(error);
  }
});

export default router;
