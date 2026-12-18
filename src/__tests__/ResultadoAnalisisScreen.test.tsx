import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { ResultadoAnalisisScreen } from '../screens/ResultadoAnalisisScreen';

const mockGuardar = jest.fn();
jest.mock('../store/useDiagnosticoStore', () => ({
  useDiagnosticoStore: (selector: any) =>
    selector({ currentDiagnosis: null, currentImageUri: null, guardarEnHistorial: mockGuardar }),
}));
jest.mock('../services/diagnosticoService', () => ({ diagnosticoService: { obtenerHistorial: jest.fn() } }));
jest.mock('../components/ImagenProtegida', () => ({ ImagenProtegida: () => null }));
jest.mock('../contexts/AccesibilidadContext', () => ({
  useAccesibilidad: () => ({ colores: {}, escalaTexto: 1, botonesGrandes: false }),
}));

const diagnostico = {
  id: 'd1', imagenUrl: 'x', tieneEnfermedad: true, nombreEnfermedad: 'Moniliasis', nombreCientifico: 'M. roreri',
  codigoClase: 'monilia_m3', probabilidad: 0.99, confianza: '99%', severidad: 'Alta', modelVersion: 'v1',
  concluyente: true, recomendaciones: [],
};
const pantalla = (extra = {}) =>
  render(
    <ResultadoAnalisisScreen
      navigation={{ goBack: jest.fn(), navigate: jest.fn() }}
      route={{ params: { diagnostico: { ...diagnostico, ...extra } } }}
    />,
  );

beforeEach(() => mockGuardar.mockReset());

test('un diagnóstico del historial no se puede guardar otra vez', async () => {
  const { getByText } = await pantalla({ createdAt: '2026-12-17T20:38:20' });
  await fireEvent.press(getByText('Guardado en Historial'));
  expect(mockGuardar).not.toHaveBeenCalled();
});

test('dos toques casi simultáneos guardan una sola copia', async () => {
  mockGuardar.mockResolvedValue(true);
  const { getByRole, findByText } = await pantalla();
  const boton = getByRole('button', { name: 'Guardar en Historial' });
  await act(async () => {
    fireEvent.press(boton);
    fireEvent.press(boton);
  });
  await findByText('Guardado en Historial');
  expect(mockGuardar).toHaveBeenCalledTimes(1);
});
