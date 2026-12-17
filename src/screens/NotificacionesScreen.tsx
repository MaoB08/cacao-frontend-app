import React, { useCallback, useState } from 'react';
import {
  StyleSheet, Text, View, TouchableOpacity, Switch, FlatList,
  ActivityIndicator, RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { useAccesibilidad } from '../contexts/AccesibilidadContext';
import { usePerfilStore } from '../store/usePerfilStore';
import { ChevronLeftIcon, BellIcon, ShieldIcon, CalendarIcon, AlertTriangleIcon } from '../components/Icons';
import { useShallow } from 'zustand/react/shallow';
import { notificacionService } from '../services/notificacionService';
import { Notificacion, TipoNotificacion } from '../types/notificacion';
import { fechaRelativa } from '../utils/fechaRelativa';

const PAGE_SIZE = 20;

const CATEGORIA: Record<TipoNotificacion, 'alerta' | 'visita'> = {
  VISITA_PROGRAMADA: 'visita',
  VISITA_REPROGRAMADA: 'visita',
  VISITA_CANCELADA: 'visita',
  VISITA_COMPLETADA: 'visita',
  DIAGNOSTICO_ALERTA: 'alerta',
};

export const NotificacionesScreen = ({ navigation }: any) => {
  const { escalaTexto, colores, botonesGrandes } = useAccesibilidad();
  const { perfil, updatePerfil } = usePerfilStore(
    useShallow((s) => ({ perfil: s.perfil, updatePerfil: s.updatePerfil })),
  );

  const [notificaciones, setNotificaciones] = useState<Notificacion[]>([]);
  const [pagina, setPagina] = useState(0);
  const [hayMas, setHayMas] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [cargandoMas, setCargandoMas] = useState(false);
  const [refrescando, setRefrescando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const getScaledFont = (size: number) => size * escalaTexto;
  const noLeidas = notificaciones.filter((n) => !n.leida).length;

  const cargar = useCallback(async () => {
    try {
      setError(null);
      const res = await notificacionService.listar(0, PAGE_SIZE);
      setNotificaciones(res.content ?? []);
      setPagina(0);
      setHayMas(!res.last);
    } catch (e: any) {
      setError(e?.mensaje || 'No se pudieron cargar las notificaciones.');
    } finally {
      setCargando(false);
      setRefrescando(false);
    }
  }, []);

  // Recargar cada vez que la pantalla gana el foco (p. ej. al volver de otra pantalla)
  useFocusEffect(
    useCallback(() => {
      cargar();
    }, [cargar]),
  );

  const cargarMas = async () => {
    if (!hayMas || cargandoMas) return;
    setCargandoMas(true);
    try {
      const res = await notificacionService.listar(pagina + 1, PAGE_SIZE);
      setNotificaciones((prev) => [...prev, ...(res.content ?? [])]);
      setPagina(pagina + 1);
      setHayMas(!res.last);
    } catch {
      // Se mantiene lo ya cargado; el usuario puede volver a desplazarse para reintentar.
    } finally {
      setCargandoMas(false);
    }
  };

  const handleToggleNotificaciones = async (val: boolean) => {
    try {
      await updatePerfil({ notificacionesActivas: val });
    } catch (e) {
      console.warn('Error al actualizar preferencia de notificaciones', e);
    }
  };

  const marcarComoLeida = async (item: Notificacion) => {
    if (item.leida) return;
    setNotificaciones((prev) => prev.map((n) => (n.id === item.id ? { ...n, leida: true } : n)));
    try {
      await notificacionService.marcarLeida(item.id);
    } catch {
      setNotificaciones((prev) => prev.map((n) => (n.id === item.id ? { ...n, leida: false } : n)));
    }
  };

  const marcarTodas = async () => {
    const previas = notificaciones;
    setNotificaciones((prev) => prev.map((n) => ({ ...n, leida: true })));
    try {
      await notificacionService.marcarTodasLeidas();
    } catch {
      setNotificaciones(previas);
    }
  };

  const renderItem = ({ item }: { item: Notificacion }) => {
    const categoria = CATEGORIA[item.tipo] ?? 'visita';
    const fecha = fechaRelativa(item.createdAt);
    return (
      <TouchableOpacity
        style={[
          styles.notifCard,
          {
            backgroundColor: item.leida ? colores.surfaceContainerLowest : colores.surfaceContainer,
            borderColor: item.leida ? colores.outlineVariant : colores.primary,
            borderLeftWidth: item.leida ? 1 : 4,
          },
        ]}
        onPress={() => marcarComoLeida(item)}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel={`${item.leida ? '' : 'No leída. '}${item.titulo}. ${item.mensaje}. ${fecha}`}
        accessibilityHint={item.leida ? undefined : 'Marca la notificación como leída'}
      >
        <View style={styles.notifHeader}>
          <View style={styles.notifBadge}>
            {categoria === 'alerta' ? (
              <ShieldIcon color={colores.error} size={16} />
            ) : (
              <CalendarIcon color={colores.primary} size={16} />
            )}
            <Text style={[styles.notifTipo, { fontSize: getScaledFont(11), color: colores.onSurfaceVariant }]}>
              {categoria === 'alerta' ? 'Sanidad vegetal' : 'Visita técnica'}
            </Text>
          </View>
          <Text style={[styles.notifFecha, { fontSize: getScaledFont(11), color: colores.outline }]}>
            {fecha}
          </Text>
        </View>
        <Text style={[styles.notifTitulo, { fontSize: getScaledFont(14), color: colores.onSurface }]}>
          {item.titulo}
        </Text>
        <Text style={[styles.notifMensaje, { fontSize: getScaledFont(13), color: colores.onSurfaceVariant }]}>
          {item.mensaje}
        </Text>
      </TouchableOpacity>
    );
  };

  const encabezadoLista = (
    <>
      <View style={[styles.configCard, { backgroundColor: colores.surfaceContainer, borderColor: colores.outlineVariant }]}>
        <View style={styles.configInfo}>
          <Text style={[styles.configTitle, { fontSize: getScaledFont(15), color: colores.onSurface }]}>
            Recibir notificaciones
          </Text>
          <Text style={[styles.configSubtitle, { fontSize: getScaledFont(12), color: colores.onSurfaceVariant }]}>
            Avisos sobre visitas técnicas y alertas sanitarias del cultivo
          </Text>
        </View>
        <Switch
          value={perfil?.notificacionesActivas ?? true}
          onValueChange={handleToggleNotificaciones}
          thumbColor={colores.primary}
          trackColor={{ false: '#ccc', true: colores.primaryContainer }}
          accessibilityLabel="Recibir notificaciones"
        />
      </View>

      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { fontSize: getScaledFont(14), color: colores.onSurfaceVariant }]}>
          {noLeidas > 0 ? `Recientes · ${noLeidas} sin leer` : 'Recientes'}
        </Text>
        {noLeidas > 0 && (
          <TouchableOpacity
            onPress={marcarTodas}
            style={styles.marcarTodasBtn}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel="Marcar todas las notificaciones como leídas"
          >
            <Text style={[styles.marcarTodasText, { fontSize: getScaledFont(13), color: colores.primary }]}>
              Marcar todas como leídas
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </>
  );

  const estadoVacio = cargando ? (
    <View style={styles.emptyContainer}>
      <ActivityIndicator size="large" color={colores.primary} />
    </View>
  ) : error ? (
    <View style={styles.emptyContainer}>
      <AlertTriangleIcon color={colores.error} size={36} />
      <Text style={[styles.emptyText, { fontSize: getScaledFont(14), color: colores.error }]}>{error}</Text>
      <TouchableOpacity
        style={[styles.retryBtn, { backgroundColor: colores.primary }]}
        onPress={() => { setCargando(true); cargar(); }}
        accessibilityRole="button"
      >
        <Text style={[styles.retryText, { fontSize: getScaledFont(15) }]}>Reintentar</Text>
      </TouchableOpacity>
    </View>
  ) : (
    <View style={styles.emptyContainer}>
      <BellIcon color={colores.onSurfaceVariant} size={36} />
      <Text style={[styles.emptyText, { fontSize: getScaledFont(14), color: colores.onSurfaceVariant }]}>
        No tienes notificaciones todavía.{'\n'}Aquí verás las visitas técnicas programadas, cambios de agenda y alertas sanitarias.
      </Text>
    </View>
  );

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.container, { backgroundColor: colores.background }]}>
      <View style={styles.header}>
        <TouchableOpacity
          style={[
            styles.backBtn,
            {
              backgroundColor: colores.surfaceContainer,
              height: botonesGrandes ? 56 : 48,
              width: botonesGrandes ? 56 : 48,
              borderRadius: botonesGrandes ? 28 : 24,
            },
          ]}
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel="Volver a la pantalla anterior"
        >
          <ChevronLeftIcon color={colores.primary} size={24} />
        </TouchableOpacity>
        <Text
          style={[styles.title, { fontSize: getScaledFont(18), color: colores.onSurface }]}
          accessibilityRole="header"
        >
          Notificaciones
        </Text>
        <View style={{ width: 48 }} />
      </View>

      <FlatList
        data={notificaciones}
        keyExtractor={(n) => n.id}
        renderItem={renderItem}
        ListHeaderComponent={encabezadoLista}
        ListEmptyComponent={estadoVacio}
        ListFooterComponent={cargandoMas ? <ActivityIndicator color={colores.primary} style={{ marginVertical: 16 }} /> : null}
        onEndReached={cargarMas}
        onEndReachedThreshold={0.4}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refrescando}
            onRefresh={() => { setRefrescando(true); cargar(); }}
            tintColor={colores.primary}
          />
        }
      />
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
  backBtn: { alignItems: 'center', justifyContent: 'center' },
  title: { fontWeight: '700' },
  scrollContent: { padding: 20, paddingBottom: 40, flexGrow: 1 },
  configCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 20,
  },
  configInfo: { flex: 1, paddingRight: 12 },
  configTitle: { fontWeight: '700', marginBottom: 4 },
  configSubtitle: { lineHeight: 16 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    marginBottom: 12,
    gap: 8,
  },
  sectionTitle: { fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  marcarTodasBtn: { minHeight: 32, justifyContent: 'center' },
  marcarTodasText: { fontWeight: '700' },
  notifCard: { padding: 16, borderRadius: 14, borderWidth: 1, marginBottom: 12 },
  notifHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  notifBadge: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  notifTipo: { fontWeight: '600' },
  notifFecha: {},
  notifTitulo: { fontWeight: '700', marginBottom: 4 },
  notifMensaje: { lineHeight: 18 },
  emptyContainer: { padding: 30, alignItems: 'center', justifyContent: 'center', gap: 12 },
  emptyText: { textAlign: 'center', lineHeight: 20 },
  retryBtn: { minHeight: 48, paddingHorizontal: 24, borderRadius: 24, justifyContent: 'center' },
  retryText: { color: '#ffffff', fontWeight: '700' },
});
