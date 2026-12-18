import React, { useEffect, useState } from 'react';
import { Image, ImageStyle, StyleProp } from 'react-native';
import { cargarImagenProtegida } from '../services/imagenProtegidaService';
import { requiereSesion, resolveMediaUrl } from '../utils/mediaUtils';

interface Props {
  uri?: string | null;
  style: StyleProp<ImageStyle>;
  /** Se muestra mientras descarga, si falla o si no hay imagen. */
  alternativa: React.ReactElement;
}

/**
 * Muestra una foto del backend que exige sesión (diagnósticos y visitas). `<Image>` no
 * siempre envía la cabecera Authorization en Android, así que se descarga con el cliente
 * de la API, que además renueva la sesión si venció. Las fotos locales van directas.
 */
export const ImagenProtegida = ({ uri, style, alternativa }: Props) => {
  const url = resolveMediaUrl(uri);
  const protegida = !!url && requiereSesion(url);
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
    <Image source={{ uri: fuente }} style={style} resizeMode="cover" onError={() => setUrlFallida(url)} />
  );
};
