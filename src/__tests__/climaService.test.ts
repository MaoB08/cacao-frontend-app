import {
  consultarClima,
  describirCodigoWmo,
  limpiarCacheClima,
  obtenerClimaFinca,
  ubicacionDesdeLotes,
} from '../services/climaService';
import * as Location from 'expo-location';
import { LoteMapa } from '../types/geo';

jest.mock('expo-location', () => ({
  getForegroundPermissionsAsync: jest.fn(),
  getLastKnownPositionAsync: jest.fn(),
}));

const lote = (coords: [number, number][]): LoteMapa => ({
  id: 'l1',
  nombre: 'Lote',
  colorHex: '#00ff00',
  estado: 'ACTIVO',
  coordenadas: coords.map(([latitud, longitud]) => ({ latitud, longitud })),
  detecciones: [],
});

const respuestaOk = {
  ok: true,
  json: async () => ({
    current: { temperature_2m: 27.6, relative_humidity_2m: 81.2, precipitation: 0.4, weather_code: 61 },
  }),
};

describe('climaService', () => {
  beforeEach(() => {
    limpiarCacheClima();
    jest.clearAllMocks();
  });

  it('traduce códigos WMO', () => {
    expect(describirCodigoWmo(0)).toBe('Despejado');
    expect(describirCodigoWmo(95)).toBe('Tormenta');
    expect(describirCodigoWmo(12345)).toBe('Condición variable');
    expect(describirCodigoWmo(undefined)).toBe('Condición desconocida');
  });

  it('calcula el centro de los lotes e ignora lotes sin polígono', () => {
    const centro = ubicacionDesdeLotes([lote([[7, -73], [7.2, -73.2]]), lote([])]);
    expect(centro?.latitud).toBeCloseTo(7.1);
    expect(centro?.longitud).toBeCloseTo(-73.1);
    expect(ubicacionDesdeLotes([])).toBeNull();
  });

  it('consulta Open-Meteo con coordenadas redondeadas y mapea la respuesta', async () => {
    const fetchMock = jest.fn().mockResolvedValue(respuestaOk);
    const clima = await consultarClima({ latitud: 6.883456, longitud: -73.413987 }, 'lotes', fetchMock as any);

    const url: string = fetchMock.mock.calls[0][0];
    expect(url).toContain('https://api.open-meteo.com/v1/forecast');
    expect(url).toContain('latitude=6.88');
    expect(url).toContain('longitude=-73.41');
    expect(url).not.toContain('6.883456');
    expect(clima).toMatchObject({ temperatura: 28, humedad: 81, precipitacionMm: 0.4, descripcion: 'Lluvia ligera' });
  });

  it('reutiliza la respuesta en caché para la misma zona', async () => {
    const fetchMock = jest.fn().mockResolvedValue(respuestaOk);
    await consultarClima({ latitud: 6.88, longitud: -73.41 }, 'lotes', fetchMock as any);
    await consultarClima({ latitud: 6.881, longitud: -73.412 }, 'lotes', fetchMock as any);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('lanza error si la API responde con fallo', async () => {
    const fetchMock = jest.fn().mockResolvedValue({ ok: false, status: 500 });
    await expect(consultarClima({ latitud: 1, longitud: 1 }, 'lotes', fetchMock as any)).rejects.toThrow();
  });

  it('sin lotes ni permiso de ubicación devuelve sin_ubicacion sin pedir permiso', async () => {
    (Location.getForegroundPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'denied' });
    await expect(obtenerClimaFinca([])).resolves.toEqual({ estado: 'sin_ubicacion' });
    expect(Location.getLastKnownPositionAsync).not.toHaveBeenCalled();
  });
});
