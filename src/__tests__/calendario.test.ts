import {
  aFechaStr,
  celdasDelMes,
  deFechaStr,
  formatearFechaLarga,
  formatearHora,
  franjasHorarias,
} from '../utils/calendario';

describe('calendario', () => {
  it('convierte entre Date local y "AAAA-MM-DD" sin desfase de zona horaria', () => {
    expect(aFechaStr(new Date(2026, 11, 18, 23, 30))).toBe('2026-12-18');
    expect(aFechaStr(deFechaStr('2026-01-05')!)).toBe('2026-01-05');
  });

  it('rechaza textos que no son fechas reales', () => {
    expect(deFechaStr('2026-02-30')).toBeNull();
    expect(deFechaStr('18/12/2026')).toBeNull();
    expect(formatearFechaLarga('no-fecha')).toBe('');
  });

  it('formatea la fecha completa en español', () => {
    expect(formatearFechaLarga('2026-12-18')).toBe('viernes, 18 de diciembre de 2026');
  });

  it('formatea la hora en 12 horas como el resto de la app', () => {
    expect(formatearHora('09:00')).toBe('9:00 a. m.');
    expect(formatearHora('12:30')).toBe('12:30 p. m.');
    expect(formatearHora('00:15')).toBe('12:15 a. m.');
    expect(formatearHora('9')).toBe('');
  });

  it('arma la cuadrícula del mes empezando en lunes', () => {
    // 1 de diciembre de 2026 es martes: un hueco antes del día 1
    const dic = celdasDelMes(2026, 11);
    expect(dic[0]).toBeNull();
    expect(dic[1]).toBe('2026-12-01');
    expect(dic.filter(Boolean)).toHaveLength(31);
    // 1 de febrero de 2026 es domingo: seis huecos
    expect(celdasDelMes(2026, 1).indexOf('2026-02-01')).toBe(6);
  });

  it('genera franjas horarias cada 30 minutos', () => {
    const f = franjasHorarias(6, 18, 30);
    expect(f[0]).toBe('06:00');
    expect(f[1]).toBe('06:30');
    expect(f[f.length - 1]).toBe('18:00');
    expect(f).toHaveLength(25);
  });
});
