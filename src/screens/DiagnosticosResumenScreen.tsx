import React, { useEffect, useState, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  FlatList,
  Image,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAccesibilidad } from '../contexts/AccesibilidadContext';
import { useAuthStore } from '../store/useAuthStore';
import { diagnosticoService } from '../services/diagnosticoService';
import { DiagnosticoResult } from '../types/diagnostico';
import { getAuthorizedImageSource } from '../utils/mediaUtils';
import {
  ChevronLeftIcon,
  CameraIcon,
  ShieldIcon,
  AlertTriangleIcon,
  CheckIcon,
} from '../components/Icons';

export const DiagnosticosResumenScreen = ({ navigation }: any) => {
  const { escalaTexto, colores, botonesGrandes } = useAccesibilidad();
  const accessToken = useAuthStore((s) => s.accessToken);

  const [diagnosticos, setDiagnosticos] = useState<DiagnosticoResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const getScaledFont = (size: number) => size * escalaTexto;

  const cargarHistorial = useCallback(async () => {
    setError(null);
    try {
      const data = await diagnosticoService.obtenerHistorial();
      setDiagnosticos(data || []);
    } catch (err: any) {
      setError(err?.message || 'Error al cargar el historial de diagnósticos.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    cargarHistorial();
  }, [cargarHistorial]);

  const onRefresh = () => {
    setRefreshing(true);
    cargarHistorial();
  };

  const handleSelectDiagnostico = (item: DiagnosticoResult) => {
    navigation.navigate('ResultadoAnalisis', { diagnostico: item });
  };

  const renderItem = ({ item }: { item: DiagnosticoResult }) => {
    const isSana = !item.tieneEnfermedad || item.codigoClase === 'healthy';
    const isNoConcluyente = item.concluyente === false;

    const fechaStr = item.createdAt
      ? new Date(item.createdAt).toLocaleDateString('es-CO', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
      : 'Fecha reciente';

    return (
      <TouchableOpacity accessibilityRole="button"
        style={[
          styles.card,
          {
            backgroundColor: colores.surfaceContainer,
            borderColor: isNoConcluyente
              ? '#f57c00'
              : isSana
              ? '#2e7d32'
              : '#c62828',
          },
        ]}
        onPress={() => handleSelectDiagnostico(item)}
        activeOpacity={0.8}
        accessibilityLabel={`Diagnóstico ${item.nombreEnfermedad}, ${fechaStr}`}
      >
        {item.imagenUrl && getAuthorizedImageSource(item.imagenUrl, accessToken) ? (
          <Image
            source={getAuthorizedImageSource(item.imagenUrl, accessToken)!}
            style={styles.thumbnail}
            resizeMode="cover"
          />
        ) : (
          <View style={[styles.thumbnailPlaceholder, { backgroundColor: colores.surfaceContainer }]}>
            <CameraIcon color={colores.onSurfaceVariant} size={28} />
          </View>
        )}

        <View style={styles.cardContent}>
          <View style={styles.cardHeader}>
            <View style={styles.statusBadge}>
              {isNoConcluyente ? (
                <AlertTriangleIcon color="#f57c00" size={14} />
              ) : isSana ? (
                <CheckIcon color="#2e7d32" size={14} />
              ) : (
                <ShieldIcon color="#c62828" size={14} />
              )}
              <Text
                style={[
                  styles.statusText,
                  {
                    fontSize: getScaledFont(11),
                    color: isNoConcluyente
                      ? '#f57c00'
                      : isSana
                      ? '#2e7d32'
                      : '#c62828',
                  },
                ]}
              >
                {isNoConcluyente
                  ? 'No concluyente'
                  : isSana
                  ? 'Sana'
                  : item.severidad || 'Moniliasis'}
              </Text>
            </View>
            <Text style={[styles.fechaText, { fontSize: getScaledFont(11), color: colores.outline }]}>
              {fechaStr}
            </Text>
          </View>

          <Text
            style={[styles.enfermedadTitle, { fontSize: getScaledFont(15), color: colores.onSurface }]}
            numberOfLines={1}
          >
            {item.nombreEnfermedad || 'Diagnóstico de Mazorca'}
          </Text>

          <View style={styles.cardFooter}>
            <Text style={[styles.confianzaText, { fontSize: getScaledFont(12), color: colores.onSurfaceVariant }]}>
              Confianza: {item.confianza || `${Math.round(item.probabilidad * 100)}%`}
            </Text>
            {item.modelVersion && (
              <Text style={[styles.modelText, { fontSize: getScaledFont(10), color: colores.outline }]}>
                v: {item.modelVersion.split('-')[1] || item.modelVersion}
              </Text>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.container, { backgroundColor: colores.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity accessibilityRole="button"
          style={[
            styles.backBtn,
            {
              backgroundColor: colores.surfaceContainer,
              height: botonesGrandes ? 56 : 48,
              width: botonesGrandes ? 56 : 48,
              borderRadius: botonesGrandes ? 28 : 24,
            },
          ]}
          onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Inicio'))}
          accessibilityLabel="Volver a inicio"
        >
          <ChevronLeftIcon color={colores.primary} size={24} />
        </TouchableOpacity>
        <Text style={[styles.title, { fontSize: getScaledFont(18), color: colores.onSurface }]}>
          Historial de Diagnósticos
        </Text>
        <TouchableOpacity accessibilityRole="button"
          style={[
            styles.scanBtn,
            {
              backgroundColor: colores.primary,
              height: botonesGrandes ? 56 : 48,
              width: botonesGrandes ? 56 : 48,
              borderRadius: botonesGrandes ? 28 : 24,
            },
          ]}
          onPress={() => navigation.navigate('Camara')}
          accessibilityLabel="Escanear nueva mazorca"
        >
          <CameraIcon color="#ffffff" size={20} />
        </TouchableOpacity>
      </View>

      {/* Contenido principal */}
      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colores.primary} />
          <Text style={[styles.loadingText, { fontSize: getScaledFont(14), color: colores.onSurfaceVariant }]}>
            Cargando historial de evaluaciones...
          </Text>
        </View>
      ) : error ? (
        <View style={styles.centerContainer}>
          <AlertTriangleIcon color="#c62828" size={40} />
          <Text style={[styles.errorTitle, { fontSize: getScaledFont(16), color: colores.onSurface }]}>
            No se pudo cargar el historial
          </Text>
          <Text style={[styles.errorSubtitle, { fontSize: getScaledFont(13), color: colores.onSurfaceVariant }]}>
            {error}
          </Text>
          <TouchableOpacity accessibilityRole="button"
            style={[styles.retryBtn, { backgroundColor: colores.primary }]}
            onPress={cargarHistorial}
          >
            <Text style={[styles.retryBtnText, { fontSize: getScaledFont(13) }]}>Reintentar</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={diagnosticos}
          keyExtractor={(item, index) => item.id || `diag-${index}`}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colores.primary]} />}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <View style={[styles.emptyIconBg, { backgroundColor: colores.surfaceContainer }]}>
                <CameraIcon color={colores.primary} size={40} />
              </View>
              <Text style={[styles.emptyTitle, { fontSize: getScaledFont(17), color: colores.onSurface }]}>
                Sin diagnósticos registrados
              </Text>
              <Text style={[styles.emptySubtitle, { fontSize: getScaledFont(13), color: colores.onSurfaceVariant }]}>
                Aún no has guardado evaluaciones de mazorca. Toma una fotografía clara de un fruto para evaluar la presencia de Monilia.
              </Text>
              <TouchableOpacity accessibilityRole="button"
                style={[
                  styles.emptyCtaBtn,
                  { backgroundColor: colores.primary, minHeight: botonesGrandes ? 56 : 48 },
                ]}
                onPress={() => navigation.navigate('Camara')}
              >
                <CameraIcon color="#ffffff" size={18} />
                <Text style={[styles.emptyCtaText, { fontSize: getScaledFont(14) }]}>
                  Escanear Mazorca Ahora
                </Text>
              </TouchableOpacity>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  backBtn: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  scanBtn: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontWeight: '700' },
  listContent: {
    padding: 16,
    paddingBottom: 40,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 30,
  },
  loadingText: {
    marginTop: 12,
  },
  errorTitle: {
    fontWeight: '700',
    marginTop: 12,
    marginBottom: 6,
  },
  errorSubtitle: {
    textAlign: 'center',
    marginBottom: 16,
  },
  retryBtn: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
  },
  retryBtnText: {
    color: '#ffffff',
    fontWeight: '700',
  },
  card: {
    flexDirection: 'row',
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 12,
    elevation: 1,
  },
  thumbnail: {
    width: 90,
    height: 90,
  },
  thumbnailPlaceholder: {
    width: 90,
    height: 90,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardContent: {
    flex: 1,
    padding: 12,
    justifyContent: 'space-between',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statusText: {
    fontWeight: '700',
  },
  fechaText: {},
  enfermedadTitle: {
    fontWeight: '700',
    marginVertical: 4,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  confianzaText: {
    fontWeight: '600',
  },
  modelText: {
    fontStyle: 'italic',
  },
  emptyContainer: {
    padding: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 40,
  },
  emptyIconBg: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontWeight: '700',
    marginBottom: 8,
  },
  emptySubtitle: {
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 20,
  },
  emptyCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    borderRadius: 24,
  },
  emptyCtaText: {
    color: '#ffffff',
    fontWeight: '700',
  },
});
