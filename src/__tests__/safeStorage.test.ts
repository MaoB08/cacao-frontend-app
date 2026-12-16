import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { safeStorage, isSensitiveKey } from '../utils/safeStorage';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(),
    setItem: jest.fn(),
    removeItem: jest.fn(),
  },
}));

describe('safeStorage', () => {
  const secure = new Map<string, string>();
  const plain = new Map<string, string>();

  beforeEach(async () => {
    jest.clearAllMocks();
    secure.clear();
    plain.clear();
    (SecureStore.getItemAsync as jest.Mock).mockImplementation(async (k: string) => secure.get(k) ?? null);
    (SecureStore.setItemAsync as jest.Mock).mockImplementation(async (k: string, v: string) => {
      secure.set(k, v);
    });
    (SecureStore.deleteItemAsync as jest.Mock).mockImplementation(async (k: string) => {
      secure.delete(k);
    });
    (AsyncStorage.getItem as jest.Mock).mockImplementation(async (k: string) => plain.get(k) ?? null);
    (AsyncStorage.setItem as jest.Mock).mockImplementation(async (k: string, v: string) => {
      plain.set(k, v);
    });
    (AsyncStorage.removeItem as jest.Mock).mockImplementation(async (k: string) => {
      plain.delete(k);
    });
    // limpiar el almacén en memoria entre tests
    for (const k of ['accessToken', 'refreshToken', 'user', 'preferencias']) {
      await safeStorage.removeItem(k);
    }
    jest.clearAllMocks();
  });

  it('marca como sensibles los tokens y el usuario', () => {
    expect(isSensitiveKey('accessToken')).toBe(true);
    expect(isSensitiveKey('refreshToken')).toBe(true);
    expect(isSensitiveKey('user')).toBe(true);
    expect(isSensitiveKey('@cacaocare_ventas')).toBe(false);
  });

  it('guarda los tokens en SecureStore y nunca en AsyncStorage', async () => {
    await safeStorage.setItem('accessToken', 'tok');
    expect(secure.get('accessToken')).toBe('tok');
    expect(AsyncStorage.setItem).not.toHaveBeenCalled();
    expect(await safeStorage.getItem('accessToken')).toBe('tok');
  });

  it('si SecureStore falla, el token queda solo en memoria (sin AsyncStorage)', async () => {
    (SecureStore.setItemAsync as jest.Mock).mockRejectedValueOnce(new Error('keystore'));
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    await safeStorage.setItem('refreshToken', 'secreto-123');
    expect(AsyncStorage.setItem).not.toHaveBeenCalled();
    expect(plain.size).toBe(0);
    expect(await safeStorage.getItem('refreshToken')).toBe('secreto-123');
    // el aviso no incluye el valor
    expect(warn.mock.calls.flat().join(' ')).not.toContain('secreto-123');
    warn.mockRestore();
  });

  it('migra tokens antiguos de AsyncStorage a SecureStore y los borra', async () => {
    plain.set('accessToken', 'viejo');
    expect(await safeStorage.getItem('accessToken')).toBe('viejo');
    expect(plain.has('accessToken')).toBe(false);
    expect(secure.get('accessToken')).toBe('viejo');
  });

  it('los datos no sensibles siguen pudiendo caer a AsyncStorage', async () => {
    (SecureStore.setItemAsync as jest.Mock).mockRejectedValueOnce(new Error('clave inválida'));
    await safeStorage.setItem('preferencias', '{"a":1}');
    expect(plain.get('preferencias')).toBe('{"a":1}');
  });
});
