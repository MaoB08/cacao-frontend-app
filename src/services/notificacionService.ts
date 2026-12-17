import { api } from './api';
import { Notificacion } from '../types/notificacion';
import { PageResponse } from '../types/visita';

/**
 * Bandeja de notificaciones del usuario autenticado (generadas por el backend
 * a partir de visitas técnicas y diagnósticos con alerta).
 */
export const notificacionService = {
  listar: async (page = 0, size = 20): Promise<PageResponse<Notificacion>> => {
    const response = await api.get('/notificaciones', { params: { page, size } });
    return response.data;
  },

  totalNoLeidas: async (): Promise<number> => {
    const response = await api.get('/notificaciones/no-leidas/total');
    return Number(response.data?.total ?? 0);
  },

  marcarLeida: async (id: string): Promise<Notificacion> => {
    const response = await api.patch(`/notificaciones/${id}/leida`);
    return response.data;
  },

  marcarTodasLeidas: async (): Promise<number> => {
    const response = await api.patch('/notificaciones/leidas');
    return Number(response.data?.actualizadas ?? 0);
  },
};
