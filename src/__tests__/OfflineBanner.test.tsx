import React from 'react';
import { Text } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { OfflineBanner } from '../components/OfflineBanner';
import { useAuthStore } from '../store/useAuthStore';
import { useConexionStore } from '../store/useConexionStore';
import { useEnviosStore } from '../store/useEnviosStore';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
const mockReintentar = jest.fn(async () => {});
jest.mock('../services/colaEnvios', () => ({ colaEnvios: { reintentar: (c: string) => mockReintentar(c), descartar: jest.fn() } }));
jest.mock('../contexts/AccesibilidadContext', () => ({
  useAccesibilidad: () => ({ colores: {}, escalaTexto: 1 }),
}));

const envio = (clave: string, rechazo?: string): any => ({
  clave, rechazo, tipo: 'venta', grupo: clave, titulo: `Venta ${clave}`, datos: {}, creadoEn: '2026-12-17T10:00:00Z',
});
const abrir = () =>
  render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 400, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 20 } }}>
      <OfflineBanner><Text>contenido</Text></OfflineBanner>
    </SafeAreaProvider>,
  );

test('con señal y todo enviado no ocupa sitio', async () => {
  const p = await abrir();
  p.getByText('contenido');
  expect(p.queryByText(/conexión|enviar|responde/)).toBeNull();
});

test('dice qué falta y deja reintentar lo rechazado', async () => {
  const p = await abrir();
  await act(async () => {
    useAuthStore.setState({ isConnected: false });
    useEnviosStore.setState({ envios: [envio('a'), envio('b'), envio('c', 'Nombre repetido')] });
  });
  await fireEvent.press(p.getByText('Sin conexión · 1 registro por revisar · 2 registros por enviar'));
  p.getByText('No se aceptó: Nombre repetido');
  expect(p.queryByRole('button', { name: 'Reintentar Venta a' })).toBeNull();
  await fireEvent.press(p.getByRole('button', { name: 'Reintentar Venta c' }));
  expect(mockReintentar).toHaveBeenCalledWith('c');
});

test('avisa cuando los datos no vienen del servidor', async () => {
  useAuthStore.setState({ isConnected: true });
  useEnviosStore.setState({ envios: [] });
  useConexionStore.setState({ copiaDe: '2026-12-17T10:00:00Z' });
  const p = await abrir();
  p.getByText(/El servidor no responde · datos del 17/);
});
