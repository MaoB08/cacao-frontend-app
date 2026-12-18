import { act, renderHook } from '@testing-library/react-native';
import { useListaPaginada } from '../hooks/useListaPaginada';

const TOTAL = 45;
const pagina = (n: number) => ({
  content: Array.from({ length: Math.min(20, TOTAL - n * 20) }, (_, i) => ({ id: `v${n * 20 + i}` })),
  last: (n + 1) * 20 >= TOTAL,
}) as any;

test('recorre 45 elementos sin repetir ni saltar, aunque una página falle', async () => {
  const pedir = jest.fn(async (n: number) => pagina(n));
  const { result } = await renderHook(() => useListaPaginada(pedir));
  expect(result.current.items).toHaveLength(20);

  await act(async () => {
    // Dos avisos seguidos de la lista: una sola petición
    result.current.cargarMas();
    result.current.cargarMas();
  });
  pedir.mockRejectedValueOnce(new Error('sin red'));
  await act(async () => result.current.cargarMas());
  expect(result.current.errorMas).toBe(true);
  expect(result.current.items).toHaveLength(40);

  await act(async () => result.current.cargarMas()); // no insiste solo
  await act(async () => result.current.reintentarMas());
  await act(async () => result.current.cargarMas()); // ya no hay más

  expect(result.current.items.map((i) => i.id)).toEqual(Array.from({ length: TOTAL }, (_, i) => `v${i}`));
  expect(pedir.mock.calls.map(([n]) => n)).toEqual([0, 1, 2, 2]);
});

test('una respuesta tardía del filtro anterior no pisa al filtro actual', async () => {
  let resolverLenta: (v: any) => void = () => {};
  const lenta = () => new Promise<any>((r) => { resolverLenta = r; });
  const rapida = async () => ({ content: [{ id: 'nueva' }], last: true }) as any;
  const { result, rerender } = await renderHook(({ pedir }: any) => useListaPaginada<any>(pedir), {
    initialProps: { pedir: lenta },
  });
  await rerender({ pedir: rapida });
  await act(async () => resolverLenta({ content: [{ id: 'vieja' }], last: true }));
  expect(result.current.items).toEqual([{ id: 'nueva' }]);
  expect(result.current.cargando).toBe(false);
});
