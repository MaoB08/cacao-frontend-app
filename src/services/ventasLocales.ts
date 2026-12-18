import { useAuthStore } from '../store/useAuthStore';
import { safeStorage } from '../utils/safeStorage';

const CLAVE = '@cultivia_ventas_registradas';

// Una copia por cuenta: en un teléfono compartido nadie debe ver las ventas de otra persona
const claveDe = (usuarioId: string) => `${CLAVE}_${usuarioId}`;
const usuarioActual = () => useAuthStore.getState().user?.id;

/** Copia de lectura del historial de ventas para verlo sin conexión. */
export const ventasLocales = {
  guardar: async (ventas: unknown[]): Promise<void> => {
    const id = usuarioActual();
    if (id) await safeStorage.setItem(claveDe(id), JSON.stringify(ventas));
  },

  leer: async <T>(): Promise<T[]> => {
    const id = usuarioActual();
    if (!id) return [];
    // La copia antigua no decía de quién era. El servidor conserva los datos.
    await safeStorage.removeItem(CLAVE);
    const guardado = await safeStorage.getItem(claveDe(id));
    const ventas = guardado ? JSON.parse(guardado) : [];
    return Array.isArray(ventas) ? ventas : [];
  },

  borrar: async (): Promise<void> => {
    const id = usuarioActual();
    if (id) await safeStorage.removeItem(claveDe(id));
  },
};
