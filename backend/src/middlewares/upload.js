import multer from 'multer';
import { fileTypeFromBuffer } from 'file-type';

const storage = multer.memoryStorage();
const MB = 1024 * 1024;

const TIPOS_IMAGEN = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
  'image/heic',
  'image/heif'
]);

const CAMPOS_IMAGEN = new Set([
  'fotografias',
  'img_tablet',
  'img_radio',
  'img_camaras',
  'evidencia',
  'evidencias'
]);

const TIPOS_EXCEL = new Set([
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
  'application/octet-stream'
]);

const filtrarArchivo = (_req, file, callback) => {
  let permitido = false;

  if (CAMPOS_IMAGEN.has(file.fieldname)) {
    permitido = TIPOS_IMAGEN.has(file.mimetype);
  } else if (file.fieldname === 'acta') {
    permitido =
      TIPOS_IMAGEN.has(file.mimetype) ||
      file.mimetype === 'application/pdf';
  } else if (file.fieldname === 'file') {
    permitido =
      /\.(xlsx|xls)$/i.test(file.originalname) &&
      TIPOS_EXCEL.has(file.mimetype);
  }

  if (!permitido) {
    const error = new Error('Tipo de archivo no permitido para este campo');
    error.code = 'INVALID_FILE_TYPE';
    return callback(error);
  }

  return callback(null, true);
};

const verificarContenido = recibir => (req, res, next) => {
  recibir(req, res, error => {
    if (error) return next(error);

    const porCampo = Array.isArray(req.files)
      ? req.files
      : Object.values(req.files || {}).flat();
    const archivos = req.file ? [...porCampo, req.file] : porCampo;

    const verificar = async () => {
      for (const archivo of archivos) {
        // El importador valida el contenido del Excel.
        if (archivo.fieldname === 'file') continue;

        const tipo = await fileTypeFromBuffer(archivo.buffer).catch(() => null);
        const aceptado =
          TIPOS_IMAGEN.has(tipo?.mime) ||
          (archivo.fieldname === 'acta' && tipo?.mime === 'application/pdf');

        if (!aceptado) {
          throw Object.assign(
            new Error('El contenido del archivo no está permitido.'),
            { code: 'INVALID_FILE_TYPE' }
          );
        }

        archivo.mimetype = tipo.mime;
      }
    };

    verificar().then(() => next(), next);
  });
};

const uploadBase = multer({
  storage,
  fileFilter: filtrarArchivo,
  limits: {
    fileSize: 10 * MB,
    files: 3,
    fields: 40,
    fieldSize: 64 * 1024
  }
});

export const upload = {
  single: campo => verificarContenido(uploadBase.single(campo)),
  fields: campos => verificarContenido(uploadBase.fields(campos))
};

const ticketEvidenceUpload = multer({
  storage,
  fileFilter: filtrarArchivo,
  limits: {
    fileSize: 5 * MB,
    files: 20,
    fields: 40,
    fieldSize: 64 * 1024
  }
});

export const receiveTicketEvidence =
  verificarContenido(ticketEvidenceUpload.array('evidencias', 20));

// El cierre admite varias fotos y conserva el campo singular de clientes anteriores.
const ticketClosureEvidenceUpload = multer({
  storage,
  fileFilter: filtrarArchivo,
  limits: {
    fileSize: 10 * MB,
    files: 20,
    fields: 40,
    fieldSize: 64 * 1024
  }
});

export const receiveTicketClosureEvidence = verificarContenido(
  ticketClosureEvidenceUpload.fields([
    { name: 'evidencias', maxCount: 20 },
    { name: 'evidencia', maxCount: 1 }
  ])
);

// Las órdenes de trabajo admiten un archivo por petición.
// El servicio de órdenes valida el contenido real de la fotografía.
const TIPOS_EVIDENCIA_TI = new Set([
  'image/jpeg',
  'image/png',
  'image/webp'
]);

export const LIMITE_EVIDENCIA_TI_BYTES = 10 * MB;

const evidenciaOrdenUpload = multer({
  storage,
  fileFilter: (_req, file, callback) => {
    if (!TIPOS_EVIDENCIA_TI.has(file.mimetype)) {
      const error = new Error('Solo se admiten fotografías JPEG, PNG o WEBP');
      error.code = 'INVALID_FILE_TYPE';
      return callback(error);
    }

    return callback(null, true);
  },
  limits: {
    fileSize: LIMITE_EVIDENCIA_TI_BYTES,
    files: 1,
    fields: 10,
    fieldSize: 64 * 1024
  }
});

export const receiveEvidenciaOrden =
  evidenciaOrdenUpload.single('imagen');