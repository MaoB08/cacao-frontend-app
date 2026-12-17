import React, { useState } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Switch, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAccesibilidad, TamanoTextoType } from '../contexts/AccesibilidadContext';
import { usePerfilStore } from '../store/usePerfilStore';
import { ChevronLeftIcon } from '../components/Icons';
import { Toast } from '../components/Toast';
import { useShallow } from 'zustand/react/shallow';

export const ConfiguracionScreen = ({ navigation }: any) => {
  const {
    tamanoTexto,
    altoContraste,
    botonesGrandes,
    escalaTexto,
    colores,
    setTamanoTexto,
    setAltoContraste,
    setBotonesGrandes,
  } = useAccesibilidad();

  const { perfil, updatePerfil } = usePerfilStore(
    useShallow((s) => ({ perfil: s.perfil, updatePerfil: s.updatePerfil })),
  );
  const [notif, setNotif] = useState(perfil ? perfil.notificacionesActivas : true);
  const [toast, setToast] = useState<string | null>(null);

  // Un solo modelo de guardado: todo en esta pantalla se aplica al instante.
  // Las notificaciones se guardan en el backend al cambiar el interruptor.
  const cambiarNotificaciones = async (valor: boolean) => {
    setNotif(valor);
    try {
      await updatePerfil({ notificacionesActivas: valor });
      setToast(valor ? 'Notificaciones activadas' : 'Notificaciones desactivadas');
    } catch (err) {
      setNotif(!valor);
      setToast('No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.');
      console.warn('Error al guardar notificaciones', err);
    }
  };

  const ETIQUETAS_TAMANO: Record<TamanoTextoType, string> = {
    pequeno: 'Pequeño',
    normal: 'Normal',
    grande: 'Grande',
  };

  // Base font sizing helper
  const getScaledFont = (size: number) => size * escalaTexto;

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.container, { backgroundColor: colores.background }]}>
      <View style={styles.header}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Volver" 
          style={[styles.backBtn, { backgroundColor: colores.surfaceContainer }]} 
          onPress={() => navigation.goBack()}
        >
          <ChevronLeftIcon color={colores.primary} size={24} />
        </TouchableOpacity>
        <Text style={[styles.title, { fontSize: getScaledFont(18), color: colores.onSurface }]}>
          Configuración
        </Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={[styles.sectionTitle, { fontSize: getScaledFont(16), color: colores.secondary, marginTop: 12 }]}>
          Accesibilidad Visual
        </Text>
        <Text style={[styles.sectionDesc, { fontSize: getScaledFont(13), color: colores.onSurfaceVariant }]}>
          Ajusta la apariencia de la aplicación para facilitar su lectura en exteriores.
        </Text>

        <View style={[styles.card, { backgroundColor: colores.surfaceContainerLowest, borderColor: colores.outlineVariant }]}>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1, marginRight: 16 }}>
              <Text style={[styles.settingLabel, { fontSize: getScaledFont(15), color: colores.onSurface }]}>
                Tamaño del Texto
              </Text>
              <Text style={[styles.settingDesc, { fontSize: getScaledFont(12), color: colores.onSurfaceVariant }]}>
                Aumenta el tamaño de la letra para verla mejor.
              </Text>
            </View>
          </View>
          
          <View style={styles.selectorRow}>
            {(['pequeno', 'normal', 'grande'] as TamanoTextoType[]).map((t) => (
              <TouchableOpacity accessibilityRole="radio" accessibilityState={{ checked: tamanoTexto === t }}
                key={t}
                style={[
                  styles.selectorBtn,
                  tamanoTexto === t && { backgroundColor: colores.primary },
                  { borderColor: colores.outlineVariant }
                ]}
                onPress={() => setTamanoTexto(t)}
              >
                <Text
                  style={[
                    styles.selectorText,
                    { fontSize: getScaledFont(13) },
                    tamanoTexto === t ? { color: '#ffffff', fontWeight: '700' } : { color: colores.onSurface }
                  ]}
                >
                  {ETIQUETAS_TAMANO[t]}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Toggles */}
        <View style={[styles.card, { backgroundColor: colores.surfaceContainerLowest, borderColor: colores.outlineVariant }]}>
          <View style={styles.toggleRow}>
            <View style={{ flex: 1, marginRight: 16 }}>
              <Text style={[styles.settingLabel, { fontSize: getScaledFont(15), color: colores.onSurface }]}>
                Alto Contraste
              </Text>
              <Text style={[styles.settingDesc, { fontSize: getScaledFont(12), color: colores.onSurfaceVariant }]}>
                Optimiza colores para legibilidad bajo luz solar directa.
              </Text>
            </View>
            <Switch accessibilityLabel="Alto contraste"
              value={altoContraste}
              onValueChange={setAltoContraste}
              trackColor={{ false: '#dcdcdc', true: colores.primary }}
              thumbColor={altoContraste ? '#ffffff' : '#f4f3f4'}
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.toggleRow}>
            <View style={{ flex: 1, marginRight: 16 }}>
              <Text style={[styles.settingLabel, { fontSize: getScaledFont(15), color: colores.onSurface }]}>
                Botones Grandes
              </Text>
              <Text style={[styles.settingDesc, { fontSize: getScaledFont(12), color: colores.onSurfaceVariant }]}>
                Aumenta las áreas táctiles para evitar toques erróneos.
              </Text>
            </View>
            <Switch accessibilityLabel="Botones grandes"
              value={botonesGrandes}
              onValueChange={setBotonesGrandes}
              trackColor={{ false: '#dcdcdc', true: colores.primary }}
              thumbColor={botonesGrandes ? '#ffffff' : '#f4f3f4'}
            />
          </View>

          <View style={styles.divider} />

          {/* El lector de pantalla lo activa el sistema (TalkBack / VoiceOver); la app no puede encenderlo */}
          <Text style={[styles.settingDesc, { fontSize: getScaledFont(12), color: colores.onSurfaceVariant }]}>
            ¿Usa lector de pantalla? Actívelo en los ajustes de accesibilidad de su teléfono (TalkBack en Android, VoiceOver en iPhone).
          </Text>
        </View>

        <Text style={[styles.sectionTitle, { fontSize: getScaledFont(16), color: colores.secondary, marginTop: 24 }]}>
          Notificaciones y Finca
        </Text>

        <View style={[styles.card, { backgroundColor: colores.surfaceContainerLowest, borderColor: colores.outlineVariant }]}>
          <View style={styles.toggleRow}>
            <View style={{ flex: 1, marginRight: 16 }}>
              <Text style={[styles.settingLabel, { fontSize: getScaledFont(15), color: colores.onSurface }]}>
                Notificaciones
              </Text>
              <Text style={[styles.settingDesc, { fontSize: getScaledFont(12), color: colores.onSurfaceVariant }]}>
                Avisos de visitas técnicas programadas, cambios y alertas de diagnóstico, en la bandeja de la app.
              </Text>
            </View>
            <Switch accessibilityLabel="Notificaciones"
              value={notif}
              onValueChange={cambiarNotificaciones}
              trackColor={{ false: '#dcdcdc', true: colores.primary }}
              thumbColor={notif ? '#ffffff' : '#f4f3f4'}
            />
          </View>
        </View>

        <Text style={[styles.settingDesc, { fontSize: getScaledFont(12), color: colores.onSurfaceVariant, marginTop: 16, textAlign: 'center' }]}>
          Los cambios se guardan automáticamente.
        </Text>
      </ScrollView>

      <Toast
        message={toast ?? ''}
        visible={toast !== null}
        onHide={() => setToast(null)}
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
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  backBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontWeight: '700' },
  scroll: { paddingHorizontal: 24, paddingBottom: 40 },
  sectionTitle: { fontWeight: '700', marginBottom: 4 },
  sectionDesc: { marginBottom: 16, lineHeight: 18 },
  card: {
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  settingLabel: { fontWeight: '700', marginBottom: 2 },
  settingDesc: { lineHeight: 16 },
  selectorRow: { flexDirection: 'row', gap: 8, marginTop: 16 },
  selectorBtn: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  selectorText: { fontWeight: '600' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  divider: { height: 1, backgroundColor: '#f0f0f0', marginVertical: 14 },
});
