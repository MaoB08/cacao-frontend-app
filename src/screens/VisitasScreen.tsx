import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { visitaService } from '../services/visitaService';
import { VisitaResumen } from '../types/visita';
import { Theme } from '../constants/theme';
import { AlertTriangleIcon, CalendarIcon, ChevronRightIcon, CloseIcon, MapPinIcon, PencilIcon, PlusIcon, SearchIcon } from '../components/Icons';
import { useAccesibilidad } from '../contexts/AccesibilidadContext';

import { PieListaPaginada } from '../components/PieListaPaginada';
import { useListaPaginada } from '../hooks/useListaPaginada';
import { TextoConIcono } from '../components/TextoConIcono';
import { estiloEstadoVisita } from '../utils/estadoVisita';

type TabTipo = 'PROGRAMADAS' | 'HISTORIAL';

const ESTADOS_POR_TAB: Record<TabTipo, string> = {
  PROGRAMADAS: 'PROGRAMADA,EN_CURSO,REPROGRAMADA',
  HISTORIAL: 'COMPLETADA,CANCELADA',
};


const formatFechaHora = (fechaIso: string) => {
  try {
    const d = new Date(fechaIso);
    return {
      fecha: d.toLocaleDateString('es-CO', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
      hora: d.toLocaleTimeString('es-CO', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
  } catch {
    return { fecha: fechaIso, hora: '' };
  }
};

export const VisitasScreen = ({ navigation, route }: any) => {
  const { colores, escalaTexto, botonesGrandes } = useAccesibilidad();
  const getScaledFont = (size: number) => size * escalaTexto;

  const [activeTab, setActiveTab] = useState<TabTipo>(route?.params?.tab || 'PROGRAMADAS');

  useEffect(() => {
    if (route?.params?.tab) {
      setActiveTab(route.params.tab);
    }
  }, [route?.params?.tab]);
  const [searchQuery, setSearchQuery] = useState('');
  const [busqueda, setBusqueda] = useState('');

  // Se busca en el servidor: esperar a que se deje de escribir
  useEffect(() => {
    const timer = setTimeout(() => setBusqueda(searchQuery.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const pedirPagina = useCallback(
    (page: number) =>
      visitaService.listarVisitas({
        estado: ESTADOS_POR_TAB[activeTab],
        busqueda: busqueda || undefined,
        page,
        size: 20,
      }),
    [activeTab, busqueda],
  );
  const lista = useListaPaginada(pedirPagina);

  const renderItem = ({ item }: { item: VisitaResumen }) => {
    const badge = estiloEstadoVisita(item.estado);
    const { fecha, hora } = formatFechaHora(item.fechaProgramada);

    return (
      <TouchableOpacity
        style={[
          styles.card,
          {
            backgroundColor: colores.surfaceContainerLowest,
            borderColor: colores.outlineVariant,
          },
        ]}
        onPress={() => navigation.navigate('DetalleVisita', { visitaId: item.id })}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={`Visita técnica a ${item.fincaNombre}, estado ${badge.label}`}
      >
        <View style={styles.cardHeader}>
          <View style={styles.fechaBadgeRow}>
            <CalendarIcon color={colores.secondary} size={15} />
            <Text
              style={[
                styles.fechaText,
                { fontSize: getScaledFont(13), color: colores.secondary },
              ]}
            >
              {fecha}
            </Text>
            <Text style={[styles.horaText, { fontSize: getScaledFont(13), color: colores.outline }]}>
              • {hora}
            </Text>
          </View>
          <View style={[styles.badge, { backgroundColor: badge.bg }]}>
            <Text
              style={[
                styles.badgeText,
                { fontSize: getScaledFont(11), color: badge.text },
              ]}
            >
              {badge.label}
            </Text>
          </View>
        </View>

        <Text
          style={[
            styles.fincaName,
            { fontSize: getScaledFont(16), color: colores.onSurface },
          ]}
          numberOfLines={1}
        >
          {item.fincaNombre}
        </Text>

        <View style={styles.metaRow}>
          <MapPinIcon color={colores.outline} size={14} />
          <Text
            style={[
              styles.metaText,
              { fontSize: getScaledFont(13), color: colores.onSurfaceVariant },
            ]}
            numberOfLines={1}
          >
            {item.fincaMunicipio} • Productor: {item.agricultorNombre}
          </Text>
        </View>

        {item.loteNombre && (
          <TextoConIcono Icono={MapPinIcon}
            style={[
              styles.loteText,
              { fontSize: getScaledFont(12), color: colores.primary },
            ]}
          >
            Lote: {item.loteNombre}
            {item.loteVariedadCacao ? ` (${item.loteVariedadCacao})` : ''}
          </TextoConIcono>
        )}

        {item.motivo ? (
          <TextoConIcono Icono={PencilIcon}
            style={[
              styles.motivoText,
              { fontSize: getScaledFont(13), color: colores.onSurfaceVariant },
            ]}
            numberOfLines={2}
          >
            {item.motivo}
          </TextoConIcono>
        ) : null}

        <View style={styles.cardFooter}>
          <Text
            style={[
              styles.detalleLink,
              { fontSize: getScaledFont(13), color: colores.primary },
            ]}
          >
            Ver detalle completo
          </Text>
          <ChevronRightIcon color={colores.primary} size={16} />
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.container, { backgroundColor: colores.background }]}
    >
      {/* Top Header */}
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text
            style={[
              styles.headerTitle,
              { fontSize: getScaledFont(22), color: colores.primary },
            ]}
          >
            Agenda de Visitas
          </Text>
          <Text
            style={[
              styles.headerSubtitle,
              { fontSize: getScaledFont(13), color: colores.secondary },
            ]}
          >
            Gestión y seguimiento técnico en campo
          </Text>
        </View>

        <TouchableOpacity
          style={[
            styles.nuevoBtn,
            {
              backgroundColor: colores.primary,
              minHeight: botonesGrandes ? 56 : 48,
            },
          ]}
          onPress={() => navigation.navigate('ProgramarVisita')}
          accessibilityRole="button"
          accessibilityLabel="Programar nueva visita"
        >
          <PlusIcon color="#ffffff" size={18} />
          <Text style={[styles.nuevoBtnText, { fontSize: getScaledFont(13) }]}>
            Agendar
          </Text>
        </TouchableOpacity>
      </View>

      {/* Tabs Segmentados: Programadas vs Historial */}
      <View
        style={[
          styles.tabContainer,
          {
            backgroundColor: colores.surfaceContainer,
            borderColor: colores.outlineVariant,
          },
        ]}
      >
        <TouchableOpacity
          style={[
            styles.tabButton,
            activeTab === 'PROGRAMADAS' && [
              styles.activeTabButton,
              { backgroundColor: colores.surfaceContainerLowest },
            ],
            { minHeight: botonesGrandes ? 54 : 48 },
          ]}
          onPress={() => setActiveTab('PROGRAMADAS')}
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === 'PROGRAMADAS' }}
        >
          <Text
            style={[
              styles.tabButtonText,
              {
                fontSize: getScaledFont(14),
                color: activeTab === 'PROGRAMADAS' ? colores.primary : colores.onSurfaceVariant,
                fontWeight: activeTab === 'PROGRAMADAS' ? '800' : '600',
              },
            ]}
          >
            Programadas
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.tabButton,
            activeTab === 'HISTORIAL' && [
              styles.activeTabButton,
              { backgroundColor: colores.surfaceContainerLowest },
            ],
            { minHeight: botonesGrandes ? 54 : 48 },
          ]}
          onPress={() => setActiveTab('HISTORIAL')}
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === 'HISTORIAL' }}
        >
          <Text
            style={[
              styles.tabButtonText,
              {
                fontSize: getScaledFont(14),
                color: activeTab === 'HISTORIAL' ? colores.primary : colores.onSurfaceVariant,
                fontWeight: activeTab === 'HISTORIAL' ? '800' : '600',
              },
            ]}
          >
            Historial
          </Text>
        </TouchableOpacity>
      </View>

      {/* Barra de Búsqueda */}
      <View
        style={[
          styles.searchBar,
          {
            backgroundColor: colores.surfaceContainerLowest,
            borderColor: colores.outlineVariant,
          },
        ]}
      >
        <SearchIcon color={colores.outline} size={18} />
        <TextInput
          style={[
            styles.searchInput,
            { fontSize: getScaledFont(14), color: colores.onSurface },
          ]}
          placeholder="Buscar por finca, productor o motivo..."
          placeholderTextColor={colores.outline}
          value={searchQuery}
          onChangeText={setSearchQuery}
          accessibilityLabel="Buscar visitas"
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Borrar búsqueda" hitSlop={8} onPress={() => setSearchQuery('')}>
            <CloseIcon color={colores.outline} size={20} />
          </TouchableOpacity>
        )}
      </View>

      {/* Contenido / Listado */}
      {lista.cargando ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colores.primary} />
          <Text
            style={[
              styles.centerText,
              { fontSize: getScaledFont(15), color: colores.onSurfaceVariant },
            ]}
          >
            Cargando visitas técnicas...
          </Text>
        </View>
      ) : lista.error ? (
        <View style={styles.centerContainer}>
          <AlertTriangleIcon color={colores.error} size={44} />
          <Text style={[styles.errorText, { fontSize: getScaledFont(15), color: colores.error }]}>
            {lista.error}
          </Text>
          <TouchableOpacity accessibilityRole="button"
            style={[styles.retryBtn, { backgroundColor: colores.primary }]}
            onPress={lista.reintentar}
          >
            <Text style={{ color: '#ffffff', fontWeight: '700' }}>Reintentar</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={lista.items}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={lista.refrescando}
              onRefresh={lista.refrescar}
              tintColor={colores.primary}
            />
          }
          onEndReached={lista.cargarMas}
          onEndReachedThreshold={0.4}
          ListFooterComponent={
            <PieListaPaginada cargando={lista.cargandoMas} error={lista.errorMas} onReintentar={lista.reintentarMas} />
          }
          ListEmptyComponent={
            <View
              style={[
                styles.emptyContainer,
                {
                  backgroundColor: colores.surfaceContainerLowest,
                  borderColor: colores.outlineVariant,
                },
              ]}
            >
              <CalendarIcon color={colores.outline} size={44} />
              <Text
                style={[
                  styles.emptyTitle,
                  { fontSize: getScaledFont(16), color: colores.onSurface },
                ]}
              >
                {activeTab === 'PROGRAMADAS'
                  ? 'No hay visitas programadas'
                  : 'No hay visitas en el historial'}
              </Text>
              <Text
                style={[
                  styles.emptySubtitle,
                  { fontSize: getScaledFont(14), color: colores.onSurfaceVariant },
                ]}
              >
                {activeTab === 'PROGRAMADAS'
                  ? 'Agente una nueva visita técnica para programar labores en campo.'
                  : 'Las visitas finalizadas o canceladas aparecerán registradas aquí.'}
              </Text>
              {activeTab === 'PROGRAMADAS' && (
                <TouchableOpacity accessibilityRole="button"
                  style={[
                    styles.emptyBtn,
                    {
                      backgroundColor: colores.primary,
                      minHeight: botonesGrandes ? 56 : 48,
                    },
                  ]}
                  onPress={() => navigation.navigate('ProgramarVisita')}
                >
                  <Text style={[styles.emptyBtnText, { fontSize: getScaledFont(14) }]}>
                    Programar visita ahora
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Theme.spacing.marginMobile,
    paddingTop: 10,
    paddingBottom: 14,
  },
  headerTitle: {
    fontWeight: '800',
  },
  headerSubtitle: {
    fontWeight: '600',
    marginTop: 2,
  },
  nuevoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    borderRadius: Theme.roundness.full,
    gap: 6,
    shadowColor: Theme.colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  nuevoBtnText: {
    color: '#ffffff',
    fontWeight: '700',
  },
  tabContainer: {
    flexDirection: 'row',
    marginHorizontal: Theme.spacing.marginMobile,
    borderRadius: Theme.roundness.md,
    padding: 4,
    borderWidth: 1,
    marginBottom: 12,
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Theme.roundness.sm,
  },
  activeTabButton: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  tabButtonText: {},
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: Theme.spacing.marginMobile,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Theme.roundness.md,
    borderWidth: 1,
    marginBottom: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: Theme.spacing.marginMobile,
    paddingBottom: 30,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  centerText: {
    marginTop: 14,
  },
  errorText: {
    textAlign: 'center',
    marginTop: 14,
    marginBottom: 16,
  },
  retryBtn: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: Theme.roundness.md,
  },
  card: {
    borderRadius: Theme.roundness.lg,
    borderWidth: 1,
    padding: 16,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  fechaBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  fechaText: {
    fontWeight: '700',
  },
  horaText: {},
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Theme.roundness.full,
  },
  badgeText: {
    fontWeight: '700',
  },
  fincaName: {
    fontWeight: '800',
    marginBottom: 4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  metaText: {
    flex: 1,
  },
  loteText: {
    fontWeight: '600',
    marginBottom: 6,
  },
  motivoText: {
    fontStyle: 'italic',
    lineHeight: 18,
    marginBottom: 10,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 10,
    gap: 4,
  },
  detalleLink: {
    fontWeight: '700',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 30,
    borderRadius: Theme.roundness.lg,
    borderWidth: 1,
    marginTop: 20,
  },
  emptyTitle: {
    fontWeight: '700',
    marginTop: 14,
    marginBottom: 6,
  },
  emptySubtitle: {
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  emptyBtn: {
    minHeight: 48,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: Theme.roundness.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBtnText: {
    color: '#ffffff',
    fontWeight: '700',
  },
});
