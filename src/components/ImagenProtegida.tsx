import React, { useEffect, useState } from 'react';
import { Image, ImageStyle, StyleProp } from 'react-native';
import { cargarImagenProtegida } from '../services/imagenProtegidaService';
import { requiereSesion, resolveMediaUrl } from '../utils/mediaUtils';

interface Props {
  uri?: string | null;
  style: StyleProp<ImageStyle>;
  /** Para listas: pide al servidor la versión pequeña en lugar de la foto completa. */
  miniatura?: boolean;
  /** Se muestra mientras descarga, si falla o si no hay imagen. */
  alternativa: React.ReactElement;
  /** "cover" (por defecto) recorta para llenar el espacio; "contain" muestra la foto entera. */
  ajuste?: 'cover' | 'contain';
  /** Avisa el tamaño real de la foto cuando termina de cargar. */
  onTamano?: (ancho: number, alto: number) => void;
}

/**
 * Muestra una foto del backend que exige sesión (diagnósticos y visitas). `<Image>` no
 * siempre envía la cabecera Authorization en Android, así que se descarga con el cliente
 * de la API, que además renueva la sesión si venció. Las fotos locales van directas.
 */
export const ImagenProtegida = ({ uri, style, miniatura, alternativa, ajuste = 'cover', onTamano }: Props) => {
  const resuelta = resolveMediaUrl(uri);
  const protegida = !!resuelta && requiereSesion(resuelta);
  const url = protegida && miniatura ? `${resuelta}?miniatura=true` : resuelta;
  const [descargada, setDescargada] = useState<{ url: string; datos: string } | null>(null);
  const [urlFallida, setUrlFallida] = useState<string | null>(null);

  useEffect(() => {
    if (!url || !protegida) return;
    let activo = true;
    cargarImagenProtegida(url)
      .then((datos) => activo && setDescargada({ url, datos }))
      .catch(() => activo && setUrlFallida(url));
    return () => {
      activo = false;
    };
  }, [url, protegida]);

  const fuente = protegida ? (descargada?.url === url ? descargada.datos : null) : url;
  if (!url || !fuente || urlFallida === url) return alternativa;

  return (
    <Image
      source={{ uri: fuente }}
      style={style}
      resizeMode={ajuste}
      onError={() => setUrlFallida(url)}
      onLoad={(e) => {
        const { width, height } = e.nativeEvent.source ?? {};
        if (onTamano && width && height) onTamano(width, height);
      }}
    />
  );
};
