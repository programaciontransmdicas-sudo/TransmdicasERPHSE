import { QRCodeSVG } from 'qrcode.react';

export function CodigoQRUnidad({ placa }) {
  const destino = new URL('/', window.location.origin);
  destino.searchParams.set('placa', placa);

  return (
    <QRCodeSVG
      value={destino.toString()}
      size={96}
      marginSize={4}
      bgColor="#ffffff"
      fgColor="#0f172a"
      role="img"
      aria-label={`QR para consultar la unidad ${placa}`}
      title={`Abrir ficha de ${placa}`}
      style={{ borderRadius: '0.5rem', border: '2px solid #e2e8f0', background: '#fff', flexShrink: 0 }}
    />
  );
}
