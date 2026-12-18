import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Linking,
} from 'react-native';
import MapView, { Polygon, Marker, Region } from 'react-native-maps';
import * as Location from 'expo-location';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';

import { useLotes } from '../../hooks/useLotes';
import { LoteBottomSheet } from '../../components/mapa/LoteBottomSheet';
import { MapTypeSelector, MapType } from '../../components/mapa/MapTypeSelector';
import { getColorEnfermedad } from '../../types/geo';
import { calcularCentroide } from '../../utils/geoUtils';
import { useAccesibilidad } from '../../contexts/AccesibilidadContext';

import { LeafIcon, MapPinIcon } from '../../components/Icons';

/**
 * Pantalla principal del módulo de Mapas.
 *
 * Visualiza:
 * - Ubicación actual del agricultor.
 * - Todos los lotes registrados como Polygons con colores diferenciados.
 * - Marcadores de detecciones de enfermedades con colores por tipo.
 * - Bottom Sheet al tocar un lote con estadísticas completas.
 * - FAB para crear nuevo lote y selector de tipo de mapa.
 */
export const MapaMainScreen = () => {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { colores, escalaTexto } = useAccesibilidad();

  const mapRef = useRef<MapView>(null);
  const [mapType, setMapType] = useState<MapType>('hybrid');
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [showBottomSheet, setShowBottomSheet] = useState(false);
  const [initialRegionSet, setInitialRegionSet] = useState(false);
  // fitToCoordinates se ignora si el mapa aún no está montado: esperar a onMapReady
  const [mapaListo, setMapaListo] = useState(false);
  const [estadoUbicacion, setEstadoUbicacion] = useState<
    'pendiente' | 'concedida' | 'denegada' | 'no_disponible'
  >('pendiente');
  const [avisoUbicacionCerrado, setAvisoUbicacionCerrado] = useState(false);

  const {
    lotes,
    loteSeleccionado,
    cargando,
    error,
    cargarLotes,
    seleccionarLote,
    deseleccionarLote,
  } = useLotes();

  // Cargar lotes cada vez que la pantalla recibe foco
  useFocusEffect(
    useCallback(() => {
      cargarLotes();
    }, [cargarLotes])
  );

  /**
   * Pide permiso (si aún se puede) y obtiene la posición actual.
   * Devuelve la posición o null, y deja el estado listo para que la UI explique qué pasó.
   */
  const obtenerUbicacion = useCallback(async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setEstadoUbicacion('denegada');
        return null;
      }
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const pos = { latitude: location.coords.latitude, longitude: location.coords.longitude };
      setUserLocation(pos);
      setEstadoUbicacion('concedida');
      return pos;
    } catch {
      // GPS apagado o sin señal
      setEstadoUbicacion('no_disponible');
      return null;
    }
  }, []);

  useEffect(() => {
    obtenerUbicacion();
  }, [obtenerUbicacion]);

  // Encuadrar todos los lotes una vez, cuando el mapa ya puede aplicar el encuadre
  useEffect(() => {
    if (initialRegionSet || !mapaListo || !mapRef.current) return;

    const allCoords = lotes.flatMap((l) =>
      l.coordenadas.map((c) => ({ latitude: c.latitud, longitude: c.longitud }))
    );
    if (allCoords.length > 0) {
      mapRef.current.fitToCoordinates(allCoords, {
        edgePadding: { top: 80, right: 40, bottom: 200, left: 40 },
        animated: true,
      });
      setInitialRegionSet(true);
    } else if (!cargando && userLocation) {
      // Sin lotes: mostrar al usuario dónde está para empezar a delimitar
      mapRef.current.animateToRegion(
        { ...userLocation, latitudeDelta: 0.01, longitudeDelta: 0.01 },
        600
      );
      setInitialRegionSet(true);
    }
  }, [lotes, initialRegionSet, mapaListo, cargando, userLocation]);

  /**
   * Al tocar un Polygon, selecciona el lote y hace zoom animado.
   */
  const handlePressPoly = useCallback(
    async (loteId: string, coordenadas: { latitud: number; longitud: number }[], pendienteEnvio?: boolean) => {
      if (pendienteEnvio) {
        Alert.alert('Lote por enviar', 'Está guardado en el teléfono. Su área y su detalle aparecerán cuando se envíe.');
        return;
      }
      await seleccionarLote(loteId);
      setShowBottomSheet(true);

      // Zoom animado al lote seleccionado
      if (mapRef.current && coordenadas.length > 0) {
        const mapCoords = coordenadas.map((c) => ({
          latitude: c.latitud,
          longitude: c.longitud,
        }));
        mapRef.current.fitToCoordinates(mapCoords, {
          edgePadding: { top: 100, right: 60, bottom: 300, left: 60 },
          animated: true,
        });
      }
    },
    [seleccionarLote]
  );

  const handleCloseSheet = useCallback(() => {
    setShowBottomSheet(false);
    deseleccionarLote();
  }, [deseleccionarLote]);

  const handleVerHistorial = useCallback(
    (loteId: string) => {
      setShowBottomSheet(false);
      navigation.navigate('HistorialInspecciones', { loteId });
    },
    [navigation]
  );

  const handleIniciarInspeccion = useCallback(
    (loteId: string) => {
      setShowBottomSheet(false);
      navigation.navigate('Cámara', { screen: 'CamaraMain', params: { loteId } });
    },
    [navigation]
  );

  const abrirAjustes = useCallback(() => {
    Linking.openSettings().catch(() => {});
  }, []);

  const handleCentrarUsuario = useCallback(async () => {
    const pos = userLocation ?? (await obtenerUbicacion());
    if (pos && mapRef.current) {
      mapRef.current.animateToRegion(
        { ...pos, latitudeDelta: 0.005, longitudeDelta: 0.005 },
        800
      );
      return;
    }
    // Explicar por qué no se puede centrar en lugar de no hacer nada
    const permisoDenegado = (await Location.getForegroundPermissionsAsync()).status !== 'granted';
    if (permisoDenegado) {
      Alert.alert(
        'Permiso de ubicación desactivado',
        'Para ver dónde estás en el mapa, permite el acceso a la ubicación en los ajustes del teléfono.',
        [
          { text: 'Ahora no', style: 'cancel' },
          { text: 'Abrir ajustes', onPress: abrirAjustes },
        ]
      );
    } else {
      Alert.alert(
        'Ubicación no disponible',
        'No se pudo obtener tu posición. Verifica que el GPS esté encendido e inténtalo de nuevo.'
      );
    }
  }, [userLocation, obtenerUbicacion, abrirAjustes]);

  // Región inicial por defecto (Colombia central)
  const defaultRegion: Region = {
    latitude: userLocation?.latitude || 4.7,
    longitude: userLocation?.longitude || -74.0,
    latitudeDelta: 0.02,
    longitudeDelta: 0.02,
  };

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={styles.map}

        mapType={mapType}
        initialRegion={defaultRegion}
        onMapReady={() => setMapaListo(true)}
        showsUserLocation={estadoUbicacion === 'concedida'}
        showsMyLocationButton={false}
        showsCompass
        rotateEnabled={false}
        toolbarEnabled={false}
      >
        {/* Renderizar Polygons de los lotes */}
        {lotes.map((lote) => (
          <React.Fragment key={lote.id}>
            <Polygon
              coordinates={lote.coordenadas.map((c) => ({
                latitude: c.latitud,
                longitude: c.longitud,
              }))}
              strokeColor={lote.colorHex}
              fillColor={lote.colorHex + '30'}
              strokeWidth={2.5}
              tappable
              onPress={() => handlePressPoly(lote.id, lote.coordenadas, lote.pendienteEnvio)}
            />

            {/* Etiqueta del nombre del lote en el centroide */}
            {lote.coordenadas.length > 0 && (
              <Marker
                coordinate={{
                  latitude: calcularCentroide(lote.coordenadas).latitud,
                  longitude: calcularCentroide(lote.coordenadas).longitud,
                }}
                anchor={{ x: 0.5, y: 0.5 }}
                tracksViewChanges={false}
                onPress={() => handlePressPoly(lote.id, lote.coordenadas, lote.pendienteEnvio)}
              >
                <View style={[styles.loteLabel, { backgroundColor: lote.colorHex }]}>
                  <Text style={styles.loteLabelText} numberOfLines={1}>
                    {lote.nombre}
                  </Text>
                </View>
              </Marker>
            )}

            {/* Marcadores de detecciones dentro del lote */}
            {lote.detecciones.map((det) => (
              <Marker
                key={det.id}
                coordinate={{
                  latitude: det.latitud,
                  longitude: det.longitud,
                }}
                tracksViewChanges={false}
                onPress={() => {
                  Alert.alert(
                    det.enfermedad,
                    `Confianza: ${det.porcentajeConfianza}%\nSeveridad: ${det.severidad || '—'}\nFecha: ${new Date(det.fechaDeteccion).toLocaleDateString('es-CO')}`,
                  );
                }}
              >
                <View
                  style={[
                    styles.deteccionMarker,
                    { backgroundColor: getColorEnfermedad(det.enfermedad) },
                  ]}
                >
                  <Text style={styles.deteccionMarkerIcon}>🦠</Text>
                </View>
              </Marker>
            ))}
          </React.Fragment>
        ))}
      </MapView>

      {/* Selector de tipo de mapa */}
      <MapTypeSelector currentType={mapType} onChangeType={setMapType} />

      {/* FAB: Centrar en ubicación */}
      <TouchableOpacity
        style={[styles.fabLocation, { backgroundColor: colores.surfaceContainerLowest, bottom: 180 + insets.bottom }]}
        onPress={handleCentrarUsuario}
        accessibilityRole="button"
        accessibilityLabel="Centrar el mapa en mi ubicación"
      >
        <MapPinIcon color={colores.primary} size={22} />
      </TouchableOpacity>

      {/* FAB: Crear lote */}
      <TouchableOpacity
        style={[
          styles.fabCreate,
          { backgroundColor: colores.primary, bottom: 120 + insets.bottom },
        ]}
        onPress={() => navigation.navigate('CrearLote')}
        accessibilityRole="button"
        accessibilityLabel="Crear lote"
      >
        <Text style={styles.fabCreateIcon}>＋</Text>
        <Text style={[styles.fabCreateText, { fontSize: 12 * escalaTexto }]}>
          Crear lote
        </Text>
      </TouchableOpacity>

      {/* Indicador de carga */}
      {cargando && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="small" color={colores.primary} />
        </View>
      )}

      {/* Error al cargar los lotes */}
      {!cargando && !!error && (
        <View style={[styles.emptyState, { top: 120 }]}>
          <View
            style={[styles.emptyCard, { backgroundColor: colores.surfaceContainerLowest }]}
            accessibilityRole="alert"
          >
            <Text style={[styles.emptyTitle, { color: colores.onSurface, fontSize: 16 * escalaTexto }]}>
              No se pudieron cargar tus lotes
            </Text>
            <Text style={[styles.emptySubtitle, { color: colores.onSurfaceVariant, fontSize: 13 * escalaTexto }]}>
              Revisa tu conexión a internet e inténtalo de nuevo.
            </Text>
            <TouchableOpacity
              style={[styles.avisoBtn, { backgroundColor: colores.primary }]}
              onPress={cargarLotes}
              accessibilityRole="button"
            >
              <Text style={styles.avisoBtnText}>Reintentar</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Permiso de ubicación denegado o GPS no disponible */}
      {(estadoUbicacion === 'denegada' || estadoUbicacion === 'no_disponible') && !avisoUbicacionCerrado && (
        <View
          style={[styles.avisoUbicacion, { backgroundColor: colores.surfaceContainerLowest, top: insets.top + 64 }]}
          accessibilityRole="alert"
        >
          <Text style={[styles.avisoTexto, { color: colores.onSurface, fontSize: 13 * escalaTexto }]}>
            {estadoUbicacion === 'denegada'
              ? 'Sin permiso de ubicación no podemos mostrar dónde estás ni ayudarte a delimitar lotes caminando.'
              : 'No se pudo obtener tu ubicación. Verifica que el GPS esté encendido.'}
          </Text>
          <View style={styles.avisoAcciones}>
            <TouchableOpacity
              onPress={() => setAvisoUbicacionCerrado(true)}
              style={styles.avisoBtnSecundario}
              accessibilityRole="button"
            >
              <Text style={[styles.avisoBtnSecundarioText, { color: colores.onSurfaceVariant }]}>Cerrar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.avisoBtn, { backgroundColor: colores.primary, marginTop: 0 }]}
              onPress={estadoUbicacion === 'denegada' ? abrirAjustes : obtenerUbicacion}
              accessibilityRole="button"
            >
              <Text style={styles.avisoBtnText}>
                {estadoUbicacion === 'denegada' ? 'Abrir ajustes' : 'Reintentar'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Estado vacío */}
      {!cargando && lotes.length === 0 && !error && (
        <View style={[styles.emptyState, { top: 120 }]}>
          <View style={[styles.emptyCard, { backgroundColor: colores.surfaceContainerLowest }]}>
            <LeafIcon color={colores.primary} size={40} />
            <Text style={[styles.emptyTitle, { color: colores.onSurface, fontSize: 16 * escalaTexto }]}>
              Sin lotes registrados
            </Text>
            <Text style={[styles.emptySubtitle, { color: colores.onSurfaceVariant, fontSize: 13 * escalaTexto }]}>
              Presiona “Crear lote” y camina alrededor{'\n'}de tu terreno para delimitarlo.
            </Text>
          </View>
        </View>
      )}

      {/* Bottom Sheet */}
      <LoteBottomSheet
        lote={loteSeleccionado}
        visible={showBottomSheet}
        onClose={handleCloseSheet}
        onVerHistorial={handleVerHistorial}
        onIniciarInspeccion={handleIniciarInspeccion}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  map: {
    flex: 1,
  },
  loteLabel: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    maxWidth: 120,
  },
  loteLabelText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
  deteccionMarker: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.3,
    shadowRadius: 2,
    elevation: 4,
  },
  deteccionMarkerIcon: {
    fontSize: 14,
  },
  fabLocation: {
    position: 'absolute',
    right: 24,
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 6,
  },
  fabCreate: {
    position: 'absolute',
    right: 24,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: 28,
    gap: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 8,
  },
  fabCreateIcon: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: '700',
  },
  fabCreateText: {
    color: '#ffffff',
    fontWeight: '700',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 120,
    alignSelf: 'center',
    backgroundColor: 'rgba(255,255,255,0.9)',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
  },
  emptyState: {
    position: 'absolute',
    left: 32,
    right: 32,
    alignItems: 'center',
  },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: 28,
    paddingHorizontal: 24,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  emptyTitle: {
    fontWeight: '700',
    marginTop: 12,
  },
  emptySubtitle: {
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 20,
  },
  avisoUbicacion: {
    position: 'absolute',
    left: 16,
    right: 16,
    padding: 14,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 6,
  },
  avisoTexto: {
    lineHeight: 19,
  },
  avisoAcciones: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  avisoBtn: {
    marginTop: 14,
    minHeight: 48,
    paddingHorizontal: 20,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avisoBtnText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 14,
  },
  avisoBtnSecundario: {
    minHeight: 48,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  avisoBtnSecundarioText: {
    fontWeight: '600',
    fontSize: 14,
  },
});
