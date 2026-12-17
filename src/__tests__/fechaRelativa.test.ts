import { fechaRelativa } from '../utils/fechaRelativa';

describe('fechaRelativa', () => {
  const ahora = new Date(2026, 11, 16, 15, 0, 0); // 16 dic 2026, 3:00 p. m. local

  it('devuelve "Ahora" para menos de un minuto', () => {
    expect(fechaRelativa('2026-12-16T14:59:30', ahora)).toBe('Ahora');
  });

  it('devuelve minutos dentro de la última hora', () => {
    expect(fechaRelativa('2026-12-16T14:35:00', ahora)).toBe('Hace 25 min');
  });

  it('devuelve "Hoy" con la hora para el mismo día', () => {
    expect(fechaRelativa('2026-12-16T09:30:00', ahora)).toMatch(/^Hoy, /);
  });

  it('devuelve "Ayer" y "Hace N días"', () => {
    expect(fechaRelativa('2026-12-15T23:00:00', ahora)).toBe('Ayer');
    expect(fechaRelativa('2026-12-13T10:00:00', ahora)).toBe('Hace 3 días');
  });

  it('devuelve la fecha completa a partir de una semana', () => {
    const texto = fechaRelativa('2026-11-20T10:00:00', ahora);
    expect(texto).toContain('2026');
    expect(texto).not.toMatch(/^Hace/);
  });

  it('devuelve cadena vacía si la fecha no es válida', () => {
    expect(fechaRelativa('no-es-fecha', ahora)).toBe('');
  });
});
