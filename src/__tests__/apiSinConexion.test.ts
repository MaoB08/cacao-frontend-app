import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import { api } from '../services/api';
import { copiaLecturas } from '../services/copiaLecturas';
import { useAuthStore } from '../store/useAuthStore';
import { useConexionStore } from '../store/useConexionStore';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const entrar = (id: string) =>
  useAuthStore.setState({ user: { id } as any, accessToken: 'viejo', refreshToken: 'r', isConnected: true });
const responder = (status: number, data: any) => async (config: any) => {
  const response = { data, status, statusText: '', headers: {}, config };
  if (status < 400) return response;
  throw Object.assign(new Error(String(status)), { config, response });
};
const caido = async (config: any) => {
  throw Object.assign(new Error('Network Error'), { config });
};
const servidor = (f: any) => void (api.defaults.adapter = f);

beforeEach(async () => {
  jest.restoreAllMocks();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  await AsyncStorage.clear();
  useConexionStore.setState({ copiaDe: null });
  entrar('ana');
});

test('sin señal o sin servidor muestra lo último guardado y lo avisa', async () => {
  servidor(responder(200, [{ id: 'f1' }]));
  await api.get('/fincas', { params: { page: 0, q: undefined } });

  servidor(caido);
  expect((await api.get('/fincas', { params: { page: 0 } })).data).toEqual([{ id: 'f1' }]);
  expect(useConexionStore.getState().copiaDe).not.toBeNull();

  useAuthStore.setState({ isConnected: false });
  expect((await api.get('/fincas', { params: { page: 0 } })).data).toEqual([{ id: 'f1' }]);
  await expect(api.get('/fincas', { params: { page: 1 } })).rejects.toMatchObject({ error: 'offline' });
  await expect(api.post('/fincas', {})).rejects.toMatchObject({ error: 'offline' });

  useAuthStore.setState({ isConnected: true });
  servidor(responder(200, []));
  await api.get('/otra');
  expect(useConexionStore.getState().copiaDe).toBeNull();
});

test('la copia es de cada cuenta y se borra al cerrar sesión', async () => {
  servidor(responder(200, 'de ana'));
  await api.get('/fincas');
  servidor(caido);
  entrar('beto');
  await expect(api.get('/fincas')).rejects.toMatchObject({ error: 'sin_servidor' });
  entrar('ana');
  expect((await api.get('/fincas')).data).toBe('de ana');
  await copiaLecturas.borrar('ana');
  await expect(api.get('/fincas')).rejects.toMatchObject({ error: 'sin_servidor' });
});

test('un error real del servidor no se tapa con la copia', async () => {
  servidor(responder(200, 'ok'));
  await api.get('/fincas');
  servidor(responder(404, { mensaje: 'no existe' }));
  await expect(api.get('/fincas')).rejects.toEqual({ mensaje: 'no existe', httpStatus: 404 });
});

test.each([
  ['sin red', undefined, true],
  ['servidor caído', 500, true],
  ['demasiadas solicitudes', 429, true],
  ['sesión rechazada', 400, false],
])('al renovar la sesión con %s, ¿sigue dentro?', async (_n, status, sigue) => {
  servidor(responder(401, {}));
  jest.spyOn(axios, 'post').mockRejectedValue(status ? { response: { status, data: {} } } : new Error('Network Error'));
  await expect(api.get('/perfil')).rejects.toBeDefined();
  expect(!!useAuthStore.getState().user).toBe(sigue);
});
