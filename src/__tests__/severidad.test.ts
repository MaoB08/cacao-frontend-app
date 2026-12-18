import { Theme } from '../constants/theme';
import { estiloSeveridad } from '../utils/severidad';

test('usa la primera palabra del texto del backend', () => {
  expect(estiloSeveridad('Alta — esporulación blanca visible').texto).toBe(Theme.colors.error);
  expect(estiloSeveridad('Media — mancha café/aceitosa')).toBe(Theme.estados.severidadMedia);
  expect(estiloSeveridad('Baja — abultamientos o deformaciones visibles')).toBe(Theme.estados.severidadBaja);
  expect(estiloSeveridad('Nula')).toBe(Theme.estados.saludable);
  expect(estiloSeveridad('ALTA').texto).toBe(Theme.colors.error);
});

test('lo desconocido o no concluyente queda neutro, no como severidad baja', () => {
  expect(estiloSeveridad('No concluyente')).toBe(Theme.estados.neutro);
  expect(estiloSeveridad(null)).toBe(Theme.estados.neutro);
});
