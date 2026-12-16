jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

import { resolveApiUrl } from '../services/api';

describe('resolveApiUrl', () => {
  it('en desarrollo prioriza EXPO_PUBLIC_API_URL sobre la IP de Metro', () => {
    expect(resolveApiUrl('http://10.0.2.2:8080/api/v1', true, '192.168.1.5:8081', 'android'))
      .toBe('http://10.0.2.2:8080/api/v1');
  });

  it('en desarrollo sin variable usa la IP del host de Metro', () => {
    expect(resolveApiUrl(undefined, true, '192.168.1.5:8081', 'android'))
      .toBe('http://192.168.1.5:8080/api/v1');
  });

  it('en desarrollo sin variable ni Metro usa el fallback por plataforma', () => {
    expect(resolveApiUrl(undefined, true, undefined, 'android')).toBe('http://10.0.2.2:8080/api/v1');
    expect(resolveApiUrl('  ', true, 'localhost:8081', 'ios')).toBe('http://localhost:8080/api/v1');
  });

  it('en release exige la variable', () => {
    expect(() => resolveApiUrl(undefined, false, '192.168.1.5:8081', 'android')).toThrow(/no está definida/);
  });

  it('en release rechaza HTTP y acepta HTTPS', () => {
    expect(() => resolveApiUrl('http://api.ejemplo.com/api/v1', false, undefined, 'android')).toThrow(/HTTPS/);
    expect(resolveApiUrl('https://api.ejemplo.com/api/v1', false, undefined, 'android'))
      .toBe('https://api.ejemplo.com/api/v1');
  });
});
