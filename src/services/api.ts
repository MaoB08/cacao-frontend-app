import axios from 'axios';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { useAuthStore } from '../store/useAuthStore';
import { useConexionStore } from '../store/useConexionStore';
import { copiaLecturas } from './copiaLecturas';

/**
 * URL del backend.
 * 1. EXPO_PUBLIC_API_URL (definida en .env o en el perfil de EAS) siempre tiene prioridad.
 * 2. Solo en desarrollo: IP del host de Metro (Expo Go / Dev Client en Wi-Fi).
 * 3. Solo en desarrollo: fallback por plataforma (localhost / 10.0.2.2).
 * En builds de release la URL es obligatoria y debe usar HTTPS.
 */
export const resolveApiUrl = (
  envUrl: string | undefined,
  isDev: boolean,
  hostUri: string | undefined,
  platform: string,
): string => {
  const explicit = envUrl?.trim();

  if (!isDev) {
    if (!explicit) {
      throw new Error('EXPO_PUBLIC_API_URL no está definida para el build de release.');
    }
    if (!explicit.toLowerCase().startsWith('https://')) {
      throw new Error('EXPO_PUBLIC_API_URL debe usar HTTPS en builds de release.');
    }
    return explicit;
  }

  if (explicit) return explicit;

  if (hostUri) {
    const hostIp = hostUri.split(':')[0];
    if (hostIp && hostIp !== 'localhost' && hostIp !== '127.0.0.1' && !hostIp.includes('exp.direct')) {
      return `http://${hostIp}:8080/api/v1`;
    }
  }

  if (platform === 'web' || platform === 'ios') {
    return 'http://localhost:8080/api/v1';
  }
  return 'http://10.0.2.2:8080/api/v1';
};

const readMetroHostUri = (): string | undefined => {
  try {
    return Constants?.expoConfig?.hostUri || Constants?.manifest2?.extra?.expoGo?.developer?.tool;
  } catch {
    return undefined;
  }
};

const API_URL = resolveApiUrl(process.env.EXPO_PUBLIC_API_URL, __DEV__, readMetroHostUri(), Platform.OS);
if (__DEV__) {
  // eslint-disable-next-line no-console -- ayuda a diagnosticar la URL en desarrollo
  console.log('🔗 Conectando al Backend CultivIA en:', API_URL);
}

export const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000,
});

const SIN_SERVIDOR = { error: 'sin_servidor', mensaje: 'Servidor inaccesible. Por favor intenta más tarde.' };

let isRefreshing = false;
let failedQueue: any[] = [];

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

/**
 * Si el servidor no respondió, sirve lo último que se guardó de esa consulta en el teléfono.
 * Sin copia (o si no era una consulta), el error sigue su curso.
 */
const copiaOError = async (config: any, error: { error: string; mensaje: string }) => {
  const copia = config ? await copiaLecturas.leer(config) : null;
  if (!copia) return Promise.reject(error);
  const { copiaDe } = useConexionStore.getState();
  if (!copiaDe || copia.en < copiaDe) useConexionStore.setState({ copiaDe: copia.en });
  return { data: copia.datos, status: 200, statusText: 'copia local', headers: {}, config };
};

/** El cuerpo del error con el código HTTP, para distinguir un rechazo de una falla pasajera. */
const errorDelServidor = (response: any) => {
  const cuerpo = response.data;
  return cuerpo && cuerpo.constructor === Object
    ? { ...cuerpo, httpStatus: response.status }
    : { error: 'error_servidor', mensaje: 'El servidor no pudo completar la solicitud.', httpStatus: response.status };
};

// Interceptor de Peticiones
api.interceptors.request.use(
  async (config) => {
    // 1. Validar estado de conectividad antes de enviar la petición
    const isConnected = useAuthStore.getState().isConnected;
    if (!isConnected) {
      return Promise.reject(Object.assign(new Error('no_connectivity'), { config }));
    }

    // 2. Inyectar token de acceso si existe
    const { accessToken: token, user } = useAuthStore.getState();
    (config as any).usuarioId = user?.id;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Interceptor de Respuestas
api.interceptors.response.use(
  (response) => {
    if (useConexionStore.getState().copiaDe) useConexionStore.setState({ copiaDe: null });
    const config = response.config as any;
    // Si la cuenta cambió mientras llegaba la respuesta, no es de quien está ahora
    if (config.usuarioId === useAuthStore.getState().user?.id) {
      copiaLecturas.guardar(config, response.data).catch(() => {});
    }
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    // Manejar caso de falta de conectividad
    if (error.message === 'no_connectivity') {
      return copiaOError(originalRequest, { error: 'offline', mensaje: 'No hay conexión a internet. Revisa tu señal.' });
    }

    // Manejar caso de caída del servidor (Timeout o Red)
    if (!error.response) {
      console.warn('⚠️ [API Error] Servidor inaccesible:', error.message, error.code, 'intentando conectar a:', (originalRequest?.baseURL || API_URL) + (originalRequest?.url || ''));
      return copiaOError(originalRequest, SIN_SERVIDOR);
    }

    // Interceptar error 401 (No autorizado) para renovar el token automáticamente
    if (error.response.status === 401 && !originalRequest._retry) {
      
      // Si el error 401 viene del login o del refresh, fallar directamente
      if (originalRequest.url === '/auth/login' || originalRequest.url === '/auth/refresh') {
        return Promise.reject(error.response.data);
      }

      if (isRefreshing) {
        // Encolar peticiones mientras se está refrescando el token
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            return api(originalRequest);
          })
          .catch((err) => (err === SIN_SERVIDOR ? copiaOError(originalRequest, err) : Promise.reject(err)));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      const refreshToken = useAuthStore.getState().refreshToken;

      if (!refreshToken) {
        await useAuthStore.getState().clearSession();
        isRefreshing = false;
        return Promise.reject(error.response.data);
      }

      try {
        // Petición directa a axios para saltarse los interceptores
        const response = await axios.post(`${API_URL}/auth/refresh`, { refreshToken }, { timeout: 15000 });
        const { accessToken: newAccessToken, refreshToken: newRefreshToken } = response.data;

        // Actualizar tokens en store y SecureStore sin hacer escrituras dobles
        if (newRefreshToken) {
          await useAuthStore.getState().setSession(
            useAuthStore.getState().user!,
            newAccessToken,
            newRefreshToken
          );
        } else {
          await useAuthStore.getState().updateAccessToken(newAccessToken);
        }

        processQueue(null, newAccessToken);
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        isRefreshing = false;
        return api(originalRequest);
      } catch (refreshError: any) {
        isRefreshing = false;
        const estado = refreshError?.response?.status;
        // Solo se cierra la sesión si el servidor la rechazó. Sin señal, con el servidor caído o
        // saturado (429), la persona sigue dentro y se renueva en el siguiente intento.
        if (estado === 400 || estado === 401 || estado === 403) {
          const rechazo = errorDelServidor(refreshError.response);
          processQueue(rechazo, null);
          await useAuthStore.getState().clearSession();
          return Promise.reject(rechazo);
        }
        processQueue(SIN_SERVIDOR, null);
        return copiaOError(originalRequest, SIN_SERVIDOR);
      }
    }

    // El servidor está detrás de un proxy y no contesta: para la persona es lo mismo que sin señal
    if ([502, 503, 504].includes(error.response.status) && originalRequest?.method === 'get') {
      return copiaOError(originalRequest, errorDelServidor(error.response));
    }

    return Promise.reject(errorDelServidor(error.response));
  }
);
