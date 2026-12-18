import { api } from './api';
import { useAuthStore } from '../store/useAuthStore';

const MAX_EN_MEMORIA = 20;
const enMemoria = new Map<string, Promise<string>>();

const aDataUri = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const lector = new FileReader();
    lector.onload = () => resolve(lector.result as string);
    lector.onerror = () => reject(lector.error);
    lector.readAsDataURL(blob);
  });

/**
 * Descarga una foto con la sesión del usuario y la devuelve como data URI. Guarda las
 * últimas en memoria, separadas por usuario, para no repetir descargas al navegar.
 */
export const cargarImagenProtegida = (url: string): Promise<string> => {
  const clave = `${useAuthStore.getState().user?.id ?? ''}|${url}`;
  const previa = enMemoria.get(clave);
  if (previa) return previa;

  const descarga = api.get<Blob>(url, { responseType: 'blob' }).then((res) => aDataUri(res.data));
  enMemoria.set(clave, descarga);
  // Un fallo no se recuerda: el próximo intento vuelve a descargar
  descarga.catch(() => enMemoria.delete(clave));
  if (enMemoria.size > MAX_EN_MEMORIA) {
    enMemoria.delete(enMemoria.keys().next().value!);
  }
  return descarga;
};
