BEGIN;
INSERT INTO public.erp_catalogo_opciones(catalogo,valor)
SELECT catalogo,valor FROM (VALUES
('seguridad_activos_area','Mantenimiento'),('seguridad_activos_area','HSE'),('seguridad_activos_area','Administración'),('seguridad_activos_area','Logística'),('seguridad_activos_area','Operaciones'),
('seguridad_terceros_area','Operaciones'),('seguridad_terceros_area','HSE'),('seguridad_terceros_area','GTH'),('seguridad_terceros_area','Contabilidad'),('seguridad_terceros_area','SIG'),('seguridad_terceros_area','Administración'),('seguridad_terceros_area','Mantenimiento'),('seguridad_terceros_area','Log'),
('seguridad_activos_documento','Vale de Salida de Almacén'),('seguridad_activos_documento','Documento de Salida'),('seguridad_activos_documento','Vale de Salida de Implementación'),('seguridad_activos_documento','Vale de Salida de EPP'),('seguridad_activos_documento','HSE-F-167 Registro de Equipos de Seguridad o Emergencia'),('seguridad_activos_documento','Guía de Remisión Remitente'),('seguridad_activos_documento','Boleta de Salida de Unidades'),('seguridad_activos_documento','Factura'),('seguridad_activos_documento','Correo de autorización'),
('entregas_condicion','NUEVO'),('entregas_condicion','USADO'),('entregas_condicion','PARA REPARAR'),
('soporte_tipo_solicitud','Soporte Técnico'),('soporte_tipo_solicitud','GPS No Reporta'),('soporte_tipo_solicitud','Cámaras Desconectadas'),('soporte_tipo_solicitud','Mantenimiento de Equipo'),('soporte_tipo_solicitud','Instalación de Software'),('soporte_tipo_solicitud','Otro'),
('soporte_implemento','Tablet'),('soporte_implemento','Radio Base'),('soporte_implemento','Copiloto'),('soporte_implemento','Handy'),('soporte_implemento','Otros'),
('mantenimiento_motivo_reprogramacion','No se realizó la inspección de la unidad.'),('mantenimiento_motivo_reprogramacion','La unidad no llegó a base.'),('mantenimiento_motivo_reprogramacion','No hubo disponibilidad para atender la unidad.'),('mantenimiento_motivo_reprogramacion','El tiempo disponible fue insuficiente para realizar la inspección.')
) AS opciones(catalogo,valor)
ON CONFLICT DO NOTHING;
COMMIT;
