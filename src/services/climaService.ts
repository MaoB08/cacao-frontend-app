import * as Location from 'expo-location';
import { Coordenada, LoteMapa } from '../types/geo';
import { calcularCentroide } from '../utils/geoUtils';

/**
 * Clima actual desde Open-Meteo (https://open-meteo.com): API pública, sin clave,
 * por HTTPS. Las coordenadas se redondean a 2 decimales (~1 km) para no enviar la
 * posición exacta de la finca a un tercero; para el clima esa precisión basta.
 */
const OPEN_METEO_URL = 'https://api.open-meteo.com/v1/forecast';
const CACHE_MS = 30 * 60 * 1000;
const TIMEOUT_MS = 8000;

export interface ClimaActual {
  temperatura: number;
  humedad: number | null;
  precipitacionMm: number | null;
  descripcion: string;
  /** Fuente de la ubicación usada, para explicarlo en la UI. */
  origen: 'lotes' | 'dispositivo';
  consultadoEn: number;
}

export type ResultadoClima =
  | { estado: 'ok'; clima: ClimaActual }
  | { estado: 'sin_ubicacion' }
  | { estado: 'error' };

// Códigos WMO de Open-Meteo → texto en español
const DESCRIPCION_WMO: Record<number, string> = {
  0: 'Despejado',
  1: 'Mayormente despejado',
  2: 'Parcialmente nublado',
  3: 'Nublado',
  45: 'Neblina',
  48: 'Neblina con escarcha',
  51: 'Llovizna ligera',
  53: 'Llovizna',
  55: 'Llovizna intensa',
  56: 'Llovizna helada',
  57: 'Llovizna helada intensa',
  61: 'Lluvia ligera',
  63: 'Lluvia',
  65: 'Lluvia fuerte',
  66: 'Lluvia helada',
  67: 'Lluvia helada fuerte',
  71: 'Nevada ligera',
  73: 'Nevada',
  75: 'Nevada fuerte',
  77: 'Granizo fino',
  80: 'Chubascos ligeros',
  81: 'Chubascos',
  82: 'Chubascos fuertes',
  85: 'Chubascos de nieve',
  86: 'Chubascos de nieve fuertes',
  95: 'Tormenta',
  96: 'Tormenta con granizo',
  99: 'Tormenta fuerte con granizo',
};

export function describirCodigoWmo(codigo: number | null | undefined): string {
  if (codigo == null) return 'Condición desconocida';
  return DESCRIPCION_WMO[codigo] ?? 'Condición variable';
}

const redondear = (n: number) => Math.round(n * 100) / 100;

/** Centro aproximado de todos los lotes con polígono; null si no hay ninguno. */
export function ubicacionDesdeLotes(lotes: LoteMapa[]): Coordenada | null {
  const centros = lotes
    .filter((l) => Array.isArray(l.coordenadas) && l.coordenadas.length > 0)
    .map((l) => calcularCentroide(l.coordenadas));
  if (centros.length === 0) return null;
  return calcularCentroide(centros);
}

/** Última ubicación conocida del dispositivo, solo si el permiso ya está concedido (no lo pide). */
async function ubicacionDispositivoSinPedirPermiso(): Promise<Coordenada | null> {
  try {
    const { status } = await Location.getForegroundPermissionsAsync();
    if (status !== 'granted') return null;
    const pos = await Location.getLastKnownPositionAsync({ maxAge: 6 * 60 * 60 * 1000 });
    return pos ? { latitud: pos.coords.latitude, longitud: pos.coords.longitude } : null;
  } catch {
    return null;
  }
}

let cache: { clave: string; clima: ClimaActual } | null = null;

/** Solo para tests. */
export function limpiarCacheClima() {
  cache = null;
}

export async function consultarClima(
  ubicacion: Coordenada,
  origen: ClimaActual['origen'],
  fetchImpl: typeof fetch = fetch,
): Promise<ClimaActual> {
  const lat = redondear(ubicacion.latitud);
  const lon = redondear(ubicacion.longitud);
  const clave = `${lat},${lon}`;
  if (cache && cache.clave === clave && Date.now() - cache.clima.consultadoEn < CACHE_MS) {
    return cache.clima;
  }

  const url =
    `${OPEN_METEO_URL}?latitude=${lat}&longitude=${lon}` +
    '&current=temperature_2m,relative_humidity_2m,precipitation,weather_code&timezone=auto';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetchImpl(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`Open-Meteo respondió ${res.status}`);
    const data = await res.json();
    const actual = data?.current;
    if (!actual || typeof actual.temperature_2m !== 'number') {
      throw new Error('Respuesta de clima incompleta');
    }
    const clima: ClimaActual = {
      temperatura: Math.round(actual.temperature_2m),
      humedad: typeof actual.relative_humidity_2m === 'number' ? Math.round(actual.relative_humidity_2m) : null,
      precipitacionMm: typeof actual.precipitation === 'number' ? actual.precipitation : null,
      descripcion: describirCodigoWmo(actual.weather_code),
      origen,
      consultadoEn: Date.now(),
    };
    cache = { clave, clima };
    return clima;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Clima de la finca: usa los lotes registrados y, si no hay, la última ubicación
 * conocida del teléfono (sin solicitar permisos desde el dashboard).
 */
export async function obtenerClimaFinca(lotes: LoteMapa[]): Promise<ResultadoClima> {
  let origen: ClimaActual['origen'] = 'lotes';
  let ubicacion = ubicacionDesdeLotes(lotes);
  if (!ubicacion) {
    origen = 'dispositivo';
    ubicacion = await ubicacionDispositivoSinPedirPermiso();
  }
  if (!ubicacion) return { estado: 'sin_ubicacion' };
  try {
    return { estado: 'ok', clima: await consultarClima(ubicacion, origen) };
  } catch {
    return { estado: 'error' };
  }
}
