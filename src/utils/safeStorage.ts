import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

const inMemoryStore = new Map<string, string>();

/**
 * Claves con credenciales o datos personales de la sesión.
 * Nunca se escriben en AsyncStorage ni en localStorage (ambos sin cifrar):
 * - nativo: solo SecureStore (Keychain / Keystore); si falla, solo memoria.
 * - web: solo sessionStorage (se borra al cerrar la pestaña).
 */
const SENSITIVE_KEYS = new Set(['accessToken', 'refreshToken', 'user']);

export const isSensitiveKey = (key: string): boolean => SENSITIVE_KEYS.has(key);

const getWebStorage = (kind: 'local' | 'session'): Storage | null => {
  try {
    if (typeof window === 'undefined') return null;
    return (kind === 'local' ? window.localStorage : window.sessionStorage) ?? null;
  } catch {
    return null;
  }
};

const warn = (msg: string, key: string) => {
  // Nunca registrar el valor, solo la clave.
  console.warn(`[safeStorage] ${msg} (clave: ${key})`);
};

// ---------- Claves sensibles ----------

const getSensitive = async (key: string): Promise<string | null> => {
  if (Platform.OS === 'web') {
    const session = getWebStorage('session');
    const val = session?.getItem(key) ?? null;
    // Migración: copias antiguas en localStorage se mueven y se borran.
    const local = getWebStorage('local');
    const legacy = local?.getItem(key) ?? null;
    if (legacy !== null) {
      local?.removeItem(key);
      if (val === null) {
        session?.setItem(key, legacy);
        return legacy;
      }
    }
    return val ?? inMemoryStore.get(key) ?? null;
  }

  try {
    const secureVal = await SecureStore.getItemAsync(key);
    if (secureVal !== null) return secureVal;
  } catch {
    warn('No se pudo leer de SecureStore', key);
  }

  // Migración: versiones anteriores podían dejar el valor en AsyncStorage sin cifrar.
  try {
    const legacy = await AsyncStorage.getItem(key);
    if (legacy !== null) {
      await AsyncStorage.removeItem(key);
      try {
        await SecureStore.setItemAsync(key, legacy);
      } catch {
        inMemoryStore.set(key, legacy);
      }
      return legacy;
    }
  } catch {
    // AsyncStorage no disponible: nada que migrar.
  }

  return inMemoryStore.get(key) ?? null;
};

const setSensitive = async (key: string, value: string): Promise<void> => {
  if (Platform.OS === 'web') {
    inMemoryStore.set(key, value);
    getWebStorage('local')?.removeItem(key);
    try {
      getWebStorage('session')?.setItem(key, value);
    } catch {
      warn('sessionStorage no disponible; el valor solo vivirá en memoria', key);
    }
    return;
  }

  try {
    await SecureStore.setItemAsync(key, value);
    inMemoryStore.delete(key);
  } catch {
    // Sin respaldo inseguro: la sesión dura mientras la app esté abierta.
    inMemoryStore.set(key, value);
    warn('SecureStore falló; el valor se guarda solo en memoria', key);
  }
};

// ---------- API pública ----------

/**
 * Almacenamiento compatible con Web, Expo Go, Android e iOS.
 * Previene el error [AsyncStorageError: Native module is null].
 * Las claves sensibles (ver SENSITIVE_KEYS) nunca caen a almacenamiento sin cifrar.
 */
export const safeStorage = {
  getItem: async (key: string): Promise<string | null> => {
    if (isSensitiveKey(key)) return getSensitive(key);

    // 1. Intentar en Web con localStorage
    if (Platform.OS === 'web') {
      try {
        const val = getWebStorage('local')?.getItem(key) ?? null;
        if (val !== null) return val;
      } catch (e) {
        // Ignorar error de web
      }
    }

    // 2. Intentar con SecureStore
    try {
      const secureVal = await SecureStore.getItemAsync(key);
      if (secureVal !== null) return secureVal;
    } catch (e) {
      // Ignorar error de SecureStore (p. ej. clave con caracteres no válidos)
    }

    // 3. Intentar con AsyncStorage
    try {
      const asyncVal = await AsyncStorage.getItem(key);
      if (asyncVal !== null) return asyncVal;
    } catch (e) {
      // Ignorar error de AsyncStorage (Native module is null)
    }

    // 4. Retornar del almacén en memoria
    return inMemoryStore.get(key) ?? null;
  },

  setItem: async (key: string, value: string): Promise<void> => {
    if (isSensitiveKey(key)) return setSensitive(key, value);

    inMemoryStore.set(key, value);

    // 1. Guardar en Web si aplica
    if (Platform.OS === 'web') {
      try {
        const local = getWebStorage('local');
        if (local) {
          local.setItem(key, value);
          return;
        }
      } catch (e) {
        // Ignorar error web
      }
    }

    // 2. Guardar en SecureStore
    try {
      await SecureStore.setItemAsync(key, value);
      return;
    } catch (e) {
      // Ignorar error SecureStore
    }

    // 3. Guardar en AsyncStorage (solo datos no sensibles)
    try {
      await AsyncStorage.setItem(key, value);
      return;
    } catch (e) {
      // Ignorar error de AsyncStorage (Native module is null)
    }
  },

  removeItem: async (key: string): Promise<void> => {
    inMemoryStore.delete(key);

    if (Platform.OS === 'web') {
      try {
        getWebStorage('local')?.removeItem(key);
        getWebStorage('session')?.removeItem(key);
      } catch (e) {}
    }

    try {
      await SecureStore.deleteItemAsync(key);
    } catch (e) {}

    try {
      await AsyncStorage.removeItem(key);
    } catch (e) {}
  },
};
