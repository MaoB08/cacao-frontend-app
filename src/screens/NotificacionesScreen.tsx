import React, { useState } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Switch, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAccesibilidad } from '../contexts/AccesibilidadContext';
import { usePerfilStore } from '../store/usePerfilStore';
import { ChevronLeftIcon, BellIcon, ShieldIcon, CalendarIcon } from '../components/Icons';
import { useShallow } from 'zustand/react/shallow';

interface NotificacionItem {
  id: string;
  titulo: string;
  mensaje: string;
  fecha: string;
  tipo: 'alerta' | 'visita' | 'sistema';
  leida: boolean;
}

export const NotificacionesScreen = ({ navigation }: any) => {
  const { escalaTexto, colores, botonesGrandes } = useAccesibilidad();
  const { perfil, updatePerfil } = usePerfilStore(
    useShallow((s) => ({ perfil: s.perfil, updatePerfil: s.updatePerfil })),
  );

  const [notificaciones, setNotificaciones] = useState<NotificacionItem[]>([
    {
      id: 'notif-1',
      titulo: 'Monitoreo preventivo de Monilia',
      mensaje: 'Durante periodos de alta humedad, inspeccione semanalmente los lotes y retire mazorcas con síntomas iniciales para evitar esporulación.',
      fecha: 'Hoy',
      tipo: 'alerta',
      leida: false,
    },
    {
      id: 'notif-2',
      titulo: 'Agenda de Visitas Técnicas',
      mensaje: 'Consulte la pestaña de visitas para coordinar con su agrónomo la revisión de parcelas y verificación de cultivos.',
      fecha: 'Esta semana',
      tipo: 'visita',
      leida: true,
    },
    {
      id: 'notif-3',
      titulo: 'Precios de referencia actualizados',
      mensaje: 'Los precios de referencia del cacao y calculadora de conversión a arrobas/cargas están disponibles en el módulo de ventas.',
      fecha: 'Hace 3 días',
      tipo: 'sistema',
      leida: true,
    },
  ]);

  const getScaledFont = (size: number) => size * escalaTexto;

  const handleToggleNotificaciones = async (val: boolean) => {
    try {
      await updatePerfil({ notificacionesActivas: val });
    } catch (e) {
      console.warn('Error al actualizar preferencia de notificaciones', e);
    }
  };

  const marcarComoLeida = (id: string) => {
    setNotificaciones(prev =>
      prev.map(n => (n.id === id ? { ...n, leida: true } : n))
    );
  };

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.container, { backgroundColor: colores.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={[
            styles.backBtn,
            {
              backgroundColor: colores.surfaceContainer,
              height: botonesGrandes ? 48 : 40,
              width: botonesGrandes ? 48 : 40,
              borderRadius: botonesGrandes ? 24 : 20,
            },
          ]}
          onPress={() => navigation.goBack()}
          accessibilityLabel="Volver a la pantalla anterior"
        >
          <ChevronLeftIcon color={colores.primary} size={24} />
        </TouchableOpacity>
        <Text style={[styles.title, { fontSize: getScaledFont(18), color: colores.onSurface }]}>
          Notificaciones y Avisos
        </Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Card de Configuración de Preferencia */}
        <View style={[styles.configCard, { backgroundColor: colores.surfaceContainer, borderColor: colores.outlineVariant }]}>
          <View style={styles.configInfo}>
            <Text style={[styles.configTitle, { fontSize: getScaledFont(15), color: colores.onSurface }]}>
              Avisos en el dispositivo
            </Text>
            <Text style={[styles.configSubtitle, { fontSize: getScaledFont(12), color: colores.onSurfaceVariant }]}>
              Recibir alertas sobre visitas técnicas y sanidad del cultivo
            </Text>
          </View>
          <Switch
            value={perfil?.notificacionesActivas ?? true}
            onValueChange={handleToggleNotificaciones}
            thumbColor={colores.primary}
            trackColor={{ false: '#ccc', true: colores.primaryContainer }}
          />
        </View>

        {/* Sección de Notificaciones */}
        <Text style={[styles.sectionTitle, { fontSize: getScaledFont(14), color: colores.onSurfaceVariant }]}>
          Avisos Recientes del Sistema
        </Text>

        {notificaciones.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={[styles.emptyText, { fontSize: getScaledFont(14), color: colores.onSurfaceVariant }]}>
              No tienes notificaciones pendientes en este momento.
            </Text>
          </View>
        ) : (
          notificaciones.map((item) => (
            <TouchableOpacity
              key={item.id}
              style={[
                styles.notifCard,
                {
                  backgroundColor: item.leida ? colores.surfaceContainerLowest : colores.surfaceContainer,
                  borderColor: item.leida ? colores.outlineVariant : colores.primary,
                  borderLeftWidth: item.leida ? 1 : 4,
                },
              ]}
              onPress={() => marcarComoLeida(item.id)}
              activeOpacity={0.8}
            >
              <View style={styles.notifHeader}>
                <View style={styles.notifBadge}>
                  {item.tipo === 'alerta' ? (
                    <ShieldIcon color="#b3261e" size={16} />
                  ) : item.tipo === 'visita' ? (
                    <CalendarIcon color={colores.primary} size={16} />
                  ) : (
                    <BellIcon color={colores.onSurfaceVariant} size={16} />
                  )}
                  <Text style={[styles.notifTipo, { fontSize: getScaledFont(11), color: colores.onSurfaceVariant }]}>
                    {item.tipo === 'alerta' ? 'Sanidad Vegetal' : item.tipo === 'visita' ? 'Visita Técnica' : 'Sistema'}
                  </Text>
                </View>
                <Text style={[styles.notifFecha, { fontSize: getScaledFont(11), color: colores.outline }]}>
                  {item.fecha}
                </Text>
              </View>

              <Text style={[styles.notifTitulo, { fontSize: getScaledFont(14), color: colores.onSurface }]}>
                {item.titulo}
              </Text>
              <Text style={[styles.notifMensaje, { fontSize: getScaledFont(13), color: colores.onSurfaceVariant }]}>
                {item.mensaje}
              </Text>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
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
  title: { fontWeight: '700' },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  configCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 20,
  },
  configInfo: {
    flex: 1,
    paddingRight: 12,
  },
  configTitle: {
    fontWeight: '700',
    marginBottom: 4,
  },
  configSubtitle: {
    lineHeight: 16,
  },
  sectionTitle: {
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 12,
  },
  notifCard: {
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 12,
  },
  notifHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  notifBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  notifTipo: {
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  notifFecha: {},
  notifTitulo: {
    fontWeight: '700',
    marginBottom: 4,
  },
  notifMensaje: {
    lineHeight: 18,
  },
  emptyContainer: {
    padding: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    textAlign: 'center',
  },
});
