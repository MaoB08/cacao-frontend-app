import { useAuthStore } from '../store/useAuthStore';
import { useDiagnosticoStore } from '../store/useDiagnosticoStore';
import { ventasLocales } from '../services/ventasLocales';

const mockDisco = new Map<string, string>();
jest.mock('../utils/safeStorage', () => ({
  safeStorage: {
    getItem: async (k: string) => mockDisco.get(k) ?? null,
    setItem: async (k: string, v: string) => void mockDisco.set(k, v),
    removeItem: async (k: string) => void mockDisco.delete(k),
  },
}));
jest.mock('../services/diagnosticoService', () => ({ diagnosticoService: {} }));

const entrar = (id: string) =>
  useAuthStore.getState().setSession({ id, nombre: id, email: '', rol: 'AGRICULTOR' }, 'a', 'r');

beforeEach(() => mockDisco.clear());

test('cada cuenta ve solo sus ventas en un teléfono compartido', async () => {
  mockDisco.set('@cultivia_ventas_registradas', '[{"id":"de-nadie-se-sabe"}]');
  await entrar('ana');
  expect(await ventasLocales.leer()).toEqual([]);
  await ventasLocales.guardar([{ id: 'venta-ana' }]);

  await useAuthStore.getState().clearSession();
  expect(await ventasLocales.leer()).toEqual([]);

  await entrar('beto');
  expect(await ventasLocales.leer()).toEqual([]);
  await entrar('ana');
  expect(await ventasLocales.leer()).toEqual([{ id: 'venta-ana' }]);
});

test('el último diagnóstico no pasa a la siguiente cuenta, pero sobrevive a renovar la sesión', async () => {
  await entrar('ana');
  useDiagnosticoStore.setState({ currentImageUri: 'file:///foto.jpg', currentDiagnosis: { id: 'd1' } as any });
  await entrar('ana');
  expect(useDiagnosticoStore.getState().currentDiagnosis).not.toBeNull();
  await entrar('beto');
  expect(useDiagnosticoStore.getState()).toMatchObject({ currentImageUri: null, currentDiagnosis: null });
});
