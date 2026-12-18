import { duracionLegible } from '../utils/fechaRelativa';

describe('duracionLegible', () => {
  it.each([
    [0, '0 min'],
    [45, '45 min'],
    [60, '1 h'],
    [125, '2 h 5 min'],
    [1440, '1 d'],
    [86685, '60 d 4 h'],
  ])('%i minutos → %s', (minutos, texto) => {
    expect(duracionLegible(minutos)).toBe(texto);
  });
});
