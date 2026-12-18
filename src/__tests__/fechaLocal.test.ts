import { fechaLocal } from '../utils/fechaRelativa';

test('una fecha sin hora conserva su día en cualquier zona horaria', () => {
  const f = fechaLocal('2026-12-17');
  expect([f.getFullYear(), f.getMonth(), f.getDate(), f.getHours()]).toEqual([2026, 11, 17, 0]);
});

test('una fecha con hora se respeta', () => {
  const f = fechaLocal('2026-12-17T20:38:20');
  expect([f.getDate(), f.getHours()]).toEqual([17, 20]);
});
