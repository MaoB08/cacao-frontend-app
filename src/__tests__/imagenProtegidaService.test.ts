jest.mock('../services/api', () => ({ api: { get: jest.fn() } }));
jest.mock('../store/useAuthStore', () => ({ useAuthStore: { getState: jest.fn() } }));

import { api } from '../services/api';
import { useAuthStore } from '../store/useAuthStore';
import { cargarImagenProtegida } from '../services/imagenProtegidaService';

const get = api.get as jest.Mock;
const sesion = (id: string) => (useAuthStore.getState as jest.Mock).mockReturnValue({ user: { id } });

beforeEach(() => {
  get.mockReset();
  sesion('u1');
  (global as any).FileReader = class {
    result = 'data:image/jpeg;base64,AAA';
    onload?: () => void;
    readAsDataURL() {
      this.onload?.();
    }
  };
});

test('descarga con el cliente autenticado y no repite la descarga', async () => {
  get.mockResolvedValue({ data: {} });
  expect(await cargarImagenProtegida('http://s/a.jpg')).toBe('data:image/jpeg;base64,AAA');
  await cargarImagenProtegida('http://s/a.jpg');
  expect(get).toHaveBeenCalledTimes(1);
  expect(get).toHaveBeenCalledWith('http://s/a.jpg', { responseType: 'blob' });
});

test('recuerda muchas miniaturas, pero pocas fotos completas', async () => {
  get.mockResolvedValue({ data: {} });
  const pedir = async (sufijo: string) => {
    for (let i = 0; i < 30; i++) await cargarImagenProtegida(`http://s/m${i}.jpg${sufijo}`);
  };
  await pedir('?miniatura=true');
  await pedir('?miniatura=true');
  expect(get).toHaveBeenCalledTimes(30);
  await pedir('');
  await pedir('');
  expect(get).toHaveBeenCalledTimes(90);
});

test('no comparte fotos entre usuarios', async () => {
  get.mockResolvedValue({ data: {} });
  await cargarImagenProtegida('http://s/b.jpg');
  sesion('u2');
  await cargarImagenProtegida('http://s/b.jpg');
  expect(get).toHaveBeenCalledTimes(2);
});

test('tras un fallo vuelve a intentarlo', async () => {
  get.mockRejectedValueOnce(new Error('red')).mockResolvedValueOnce({ data: {} });
  await expect(cargarImagenProtegida('http://s/c.jpg')).rejects.toThrow('red');
  await expect(cargarImagenProtegida('http://s/c.jpg')).resolves.toContain('data:');
});
