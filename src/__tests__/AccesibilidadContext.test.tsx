import React from 'react';
import { act, renderHook } from '@testing-library/react-native';
import { AccesibilidadProvider, useAccesibilidad } from '../contexts/AccesibilidadContext';

jest.mock('../utils/safeStorage', () => ({
  safeStorage: {
    getItem: jest.fn().mockResolvedValue(null),
    setItem: jest.fn().mockResolvedValue(undefined),
    removeItem: jest.fn().mockResolvedValue(undefined),
  },
}));

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <AccesibilidadProvider>{children}</AccesibilidadProvider>
);

describe('AccesibilidadContext', () => {
  it('dos cambios seguidos no se pisan entre sí', async () => {
    const { result } = await renderHook(() => useAccesibilidad(), { wrapper });


    await act(async () => {
      result.current.setTamanoTexto('grande');
      result.current.setAltoContraste(true);
    });

    expect(result.current.tamanoTexto).toBe('grande');
    expect(result.current.altoContraste).toBe(true);
    expect(result.current.escalaTexto).toBe(1.25);
    expect(result.current.colores.background).toBe('#ffffff');
  });

  it('el valor del contexto es estable si la configuración no cambia', async () => {
    const { result, rerender } = await renderHook(() => useAccesibilidad(), { wrapper });

    const antes = result.current;
    await rerender({});
    expect(result.current).toBe(antes);
    expect(result.current.setBotonesGrandes).toBe(antes.setBotonesGrandes);
  });
});
