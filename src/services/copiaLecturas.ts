import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuthStore } from '../store/useAuthStore';

/**
 * Copia en el teléfono de lo último que respondió el servidor, para poder consultarlo sin
 * señal. Una copia por cuenta: en un teléfono compartido nadie ve los datos de otra persona.
 */

// Android limita AsyncStorage a 6 MB en total: pocas copias y ninguna enorme
const MAX_COPIAS = 60;
const MAX_CARACTERES = 300_000;

const prefijo = (usuarioId: string) => `@cultivia_copia_${usuarioId}_`;
const claveIndice = (usuarioId: string) => `@cultivia_copias_${usuarioId}`;
const usuarioActual = () => useAuthStore.getState().user?.id;

export interface Peticion {
  method?: string;
  url?: string;
  params?: Record<string, unknown>;
  responseType?: string;
}

const nombre = ({ url, params }: Peticion) => {
  const orden = Object.entries(params ?? {})
    .filter(([, v]) => v !== undefined && v !== null)
    .sort(([a], [b]) => a.localeCompare(b));
  return `${url}${orden.length ? `?${JSON.stringify(orden)}` : ''}`;
};

/** Las fotos no caben y las ventas ya tienen su propia copia. */
const seCopia = (p: Peticion) =>
  (p.method ?? 'get').toLowerCase() === 'get' && !!p.url && p.url !== '/ventas' && (!p.responseType || p.responseType === 'json');

// Las escrituras van en fila para que dos respuestas a la vez no pierdan el índice
let fila: Promise<unknown> = Promise.resolve();

export const copiaLecturas = {
  guardar: (peticion: Peticion, datos: unknown): Promise<void> => {
    const id = usuarioActual();
    if (!id || !seCopia(peticion)) return Promise.resolve();
    const texto = JSON.stringify({ en: new Date().toISOString(), datos });
    if (texto.length > MAX_CARACTERES) return Promise.resolve();

    const tarea = fila.then(async () => {
      const clave = prefijo(id) + nombre(peticion);
      const anteriores: string[] = JSON.parse((await AsyncStorage.getItem(claveIndice(id))) ?? '[]');
      const indice = [clave, ...anteriores.filter((c) => c !== clave)];
      const sobran = indice.splice(MAX_COPIAS);
      await AsyncStorage.setItem(clave, texto);
      await AsyncStorage.setItem(claveIndice(id), JSON.stringify(indice));
      if (sobran.length) await AsyncStorage.multiRemove(sobran);
    });
    fila = tarea.catch(() => {});
    return tarea;
  },

  leer: async (peticion: Peticion): Promise<{ en: string; datos: unknown } | null> => {
    const id = usuarioActual();
    if (!id || !seCopia(peticion)) return null;
    try {
      const texto = await AsyncStorage.getItem(prefijo(id) + nombre(peticion));
      return texto ? JSON.parse(texto) : null;
    } catch {
      return null;
    }
  },

  /** Al cerrar sesión a propósito: no dejar datos de la cuenta en el teléfono. */
  borrar: (usuarioId: string): Promise<void> => {
    const tarea = fila.then(async () => {
      const indice: string[] = JSON.parse((await AsyncStorage.getItem(claveIndice(usuarioId))) ?? '[]');
      await AsyncStorage.multiRemove([...indice, claveIndice(usuarioId)]);
    });
    fila = tarea.catch(() => {});
    return tarea;
  },
};
