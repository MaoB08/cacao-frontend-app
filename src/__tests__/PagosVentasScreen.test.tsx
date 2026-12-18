import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { PagosVentasScreen } from '../screens/PagosVentasScreen';
import { AccesibilidadProvider } from '../contexts/AccesibilidadContext';
import { api } from '../services/api';
import { ventasLocales } from '../services/ventasLocales';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('../services/api', () => ({ api: { get: jest.fn(), post: jest.fn(), delete: jest.fn() } }));
jest.mock('../services/ventasLocales', () => ({
  ventasLocales: { guardar: jest.fn(async () => {}), leer: jest.fn(async () => []), borrar: jest.fn(async () => {}) },
}));
jest.mock('../services/cacaoPriceService', () => ({ fetchCacaoPrices: jest.fn(async () => null) }));

const venta = (id: string, cantidad: number) => ({
  id, cantidad, fecha: '17/12/2026', unidad: 'Kg', tipoGrano: 'Seco', totalEstimado: 1000,
});
const abrir = () =>
  render(
    <AccesibilidadProvider>
      <PagosVentasScreen navigation={{}} route={{ name: 'Ventas' }} />
    </AccesibilidadProvider>,
  );
const get = api.get as jest.Mock;

test('muestra el total real y trae más ventas al pedirlas', async () => {
  get.mockImplementation(async (_url: string, { params }: any) =>
    params.page === 0
      ? { data: { content: [venta('a', 11)], totalElements: 2, last: false } }
      : { data: { content: [venta('b', 22)], totalElements: 2, last: true } });
  const pantalla = await abrir();

  await waitFor(() => pantalla.getByText('11 Kg (Seco)'));
  pantalla.getByText(/Mis Ventas Registradas.*2/);
  expect(pantalla.queryByText('22 Kg (Seco)')).toBeNull();

  await fireEvent.press(pantalla.getByText('Ver más ventas'));
  await waitFor(() => pantalla.getByText('22 Kg (Seco)'));
  expect(pantalla.queryByText('Ver más ventas')).toBeNull();
  // La copia del teléfono guarda las más recientes, no la última página vista
  expect(ventasLocales.guardar).toHaveBeenCalledTimes(1);
});

test('sin conexión muestra la copia del teléfono sin inventar un total', async () => {
  get.mockRejectedValue(new Error('sin red'));
  (ventasLocales.leer as jest.Mock).mockResolvedValue([venta('local', 33)]);
  const pantalla = await abrir();
  await waitFor(() => pantalla.getByText('33 Kg (Seco)'));
  expect(pantalla.queryByText(/Mis Ventas Registradas \(/)).toBeNull();
});
