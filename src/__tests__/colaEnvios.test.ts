import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { api } from '../services/api';
import { colaEnvios, enviar } from '../services/colaEnvios';
import { visitaService } from '../services/visitaService';
import { useAuthStore } from '../store/useAuthStore';
import { useEnviosStore } from '../store/useEnviosStore';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('../services/api', () => ({ api: { get: jest.fn(), post: jest.fn() } }));
jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///docs/',
  makeDirectoryAsync: jest.fn(async () => {}),
  copyAsync: jest.fn(async () => {}),
  deleteAsync: jest.fn(async () => {}),
  getInfoAsync: jest.fn(async () => ({ exists: true })),
}));

const post = api.post as jest.Mock;
const sinRed = { error: 'sin_servidor', mensaje: 'x' };
const pendientes = () => useEnviosStore.getState().envios;
const enDisco = async (id: string) => JSON.parse((await AsyncStorage.getItem(`@cultivia_envios_${id}`)) ?? '[]');
const entrar = async (id: string | null) => {
  useAuthStore.setState({ user: id ? ({ id } as any) : null, isConnected: true });
  await colaEnvios.cargar();
};
const urls = () => post.mock.calls.map((c) => c[0]);

beforeEach(async () => {
  await entrar(null);
  await AsyncStorage.clear();
  post.mockReset();
  (FileSystem.deleteAsync as jest.Mock).mockClear();
  (FileSystem.getInfoAsync as jest.Mock).mockResolvedValue({ exists: true });
  await entrar('ana');
});

test('con señal confirma y no deja nada pendiente', async () => {
  post.mockImplementation(async () => {
    // Ya está en el disco antes de enviar: si la app se cierra aquí, no se pierde
    expect(await enDisco('ana')).toHaveLength(1);
    return { data: { id: 'v1' } };
  });
  expect(await enviar('venta', { cantidad: 1 }, 'Venta')).toEqual({ enviado: true, data: { id: 'v1' } });
  expect(await enDisco('ana')).toEqual([]);
});

test('sin señal queda pendiente y se reenvía con la misma clave y la hora original', async () => {
  post.mockRejectedValueOnce(sinRed);
  expect((await enviar('venta', { cantidad: 1 }, 'Venta')).enviado).toBe(false);
  expect(await enDisco('ana')).toHaveLength(1);

  post.mockResolvedValue({ data: {} });
  await colaEnvios.sincronizar();
  expect(pendientes()).toEqual([]);
  expect(post.mock.calls[1]).toEqual(post.mock.calls[0]);
  expect(post.mock.calls[0][1].claveCliente).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
});

test('lo pendiente sobrevive a cerrar la app y no se mezcla entre cuentas', async () => {
  post.mockRejectedValue(sinRed);
  await enviar('venta', { cantidad: 1 }, 'Venta de Ana');
  await entrar('beto');
  expect(pendientes()).toEqual([]);
  await colaEnvios.sincronizar();
  expect(post).toHaveBeenCalledTimes(1);

  await entrar('ana');
  expect(pendientes().map((e) => e.titulo)).toEqual(['Venta de Ana']);
});

test('un dato inválido se informa enseguida y no queda pendiente', async () => {
  const rechazo = { error: 'Ya existe un lote con ese nombre en esta finca', httpStatus: 400 };
  post.mockRejectedValue(rechazo);
  await expect(enviar('lote', { nombre: 'A' }, 'Lote')).rejects.toBe(rechazo);
  expect(pendientes()).toEqual([]);
});

test('una falla pasajera del servidor se reintenta; un rechazo posterior espera a la persona', async () => {
  post.mockRejectedValueOnce({ httpStatus: 503 });
  expect((await enviar('lote', { nombre: 'A' }, 'Lote')).enviado).toBe(false);

  post.mockRejectedValueOnce({ error: 'Nombre repetido', httpStatus: 400 });
  await colaEnvios.sincronizar();
  expect(pendientes()[0].rechazo).toBe('Nombre repetido');

  await colaEnvios.sincronizar();
  expect(post).toHaveBeenCalledTimes(2); // no insiste solo

  post.mockResolvedValueOnce({ data: {} });
  await colaEnvios.reintentar(pendientes()[0].clave);
  expect(pendientes()).toEqual([]);
});

test('una visita completa sin señal se ve terminada y se envía en orden', async () => {
  (api.get as jest.Mock).mockResolvedValue({ data: { id: 'v1', estado: 'PROGRAMADA', imagenes: [] } });
  post.mockRejectedValue(sinRed);
  expect((await visitaService.iniciarVisita('v1')).estado).toBe('EN_CURSO');
  const foto = await visitaService.subirImagen('v1', 'file:///cache/foto.jpg', undefined, 'hoja');
  expect(foto).toMatchObject({ pendienteEnvio: true, notas: 'hoja' });
  expect(foto.imagenUrl).toBe(`file:///docs/envios/${foto.id}.jpg`);
  const fin = await visitaService.finalizarVisita('v1', { informeFinal: 'ok' });
  expect(fin).toMatchObject({ estado: 'COMPLETADA', informeFinal: 'ok', pendienteEnvio: true });
  expect(fin.imagenes).toHaveLength(1);

  post.mockReset();
  post.mockResolvedValue({ data: {} });
  await colaEnvios.sincronizar();
  expect(urls()).toEqual(['/visitas/v1/iniciar', '/visitas/v1/imagenes', '/visitas/v1/finalizar']);
  expect(FileSystem.deleteAsync).toHaveBeenCalledWith(foto.imagenUrl, { idempotent: true });
});

test('si una foto se pierde, la visita no se finaliza sin ella y los demás registros sí salen', async () => {
  post.mockRejectedValue(sinRed);
  await visitaService.subirImagen('v1', 'file:///cache/foto.jpg');
  (api.get as jest.Mock).mockResolvedValue({ data: { id: 'v1', estado: 'EN_CURSO' } });
  await visitaService.finalizarVisita('v1', {});
  await enviar('venta', {}, 'Venta');

  post.mockReset();
  post.mockResolvedValue({ data: {} });
  (FileSystem.getInfoAsync as jest.Mock).mockResolvedValue({ exists: false });
  await colaEnvios.sincronizar();
  expect(urls()).toEqual(['/ventas']);
  expect(pendientes().map((e) => e.rechazo)).toEqual(['La foto ya no está en el teléfono.', undefined]);

  await colaEnvios.descartar(pendientes()[0].clave);
  await colaEnvios.sincronizar();
  expect(urls()).toEqual(['/ventas', '/visitas/v1/finalizar']);
});

test('sin espacio en el teléfono no promete que quedó guardado', async () => {
  (AsyncStorage.setItem as jest.Mock).mockRejectedValueOnce(new Error('lleno'));
  post.mockRejectedValue(sinRed);
  await expect(enviar('venta', {}, 'Venta')).rejects.toMatchObject({ error: 'sin_servidor' });
  expect(pendientes()).toEqual([]);
});
