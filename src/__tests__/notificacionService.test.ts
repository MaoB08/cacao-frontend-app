import { notificacionService } from '../services/notificacionService';
import { api } from '../services/api';

jest.mock('../services/api', () => ({
  api: { get: jest.fn(), patch: jest.fn() },
}));

describe('notificacionService', () => {
  beforeEach(() => jest.clearAllMocks());

  it('listar pide la página indicada', async () => {
    (api.get as jest.Mock).mockResolvedValue({ data: { content: [], last: true } });
    await notificacionService.listar(2, 10);
    expect(api.get).toHaveBeenCalledWith('/notificaciones', { params: { page: 2, size: 10 } });
  });

  it('totalNoLeidas devuelve el número del backend', async () => {
    (api.get as jest.Mock).mockResolvedValue({ data: { total: 4 } });
    await expect(notificacionService.totalNoLeidas()).resolves.toBe(4);
    expect(api.get).toHaveBeenCalledWith('/notificaciones/no-leidas/total');
  });

  it('marcarLeida y marcarTodasLeidas usan PATCH', async () => {
    (api.patch as jest.Mock).mockResolvedValueOnce({ data: { id: 'n1', leida: true } });
    await notificacionService.marcarLeida('n1');
    expect(api.patch).toHaveBeenCalledWith('/notificaciones/n1/leida');

    (api.patch as jest.Mock).mockResolvedValueOnce({ data: { actualizadas: 3 } });
    await expect(notificacionService.marcarTodasLeidas()).resolves.toBe(3);
    expect(api.patch).toHaveBeenLastCalledWith('/notificaciones/leidas');
  });
});
