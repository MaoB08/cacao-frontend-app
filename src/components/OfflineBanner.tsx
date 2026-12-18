import React, { useState } from 'react';
import { Alert, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAccesibilidad } from '../contexts/AccesibilidadContext';
import { colaEnvios } from '../services/colaEnvios';
import { useAuthStore } from '../store/useAuthStore';
import { useConexionStore } from '../store/useConexionStore';
import { useEnviosStore } from '../store/useEnviosStore';
import { Theme } from '../constants/theme';
import { SyncIcon, WarningIcon } from './Icons';

const fechaCorta = (iso: string) =>
  new Date(iso).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

const registros = (n: number) => `${n} ${n === 1 ? 'registro' : 'registros'}`;

/**
 * Franja bajo la navegación que dice si se está sin señal y qué falta por enviar.
 * Ocupa su propio espacio para no tapar encabezados ni botones. Al tocarla se ve la lista.
 */
export const OfflineBanner = ({ children }: { children: React.ReactNode }) => {
  const insets = useSafeAreaInsets();
  const { colores, escalaTexto } = useAccesibilidad();
  const conectado = useAuthStore((s) => s.isConnected);
  const copiaDe = useConexionStore((s) => s.copiaDe);
  const envios = useEnviosStore((s) => s.envios);
  const enviando = useEnviosStore((s) => s.enviando);
  const [abierto, setAbierto] = useState(false);

  const rechazados = envios.filter((e) => e.rechazo).length;
  const partes: string[] = [];
  if (!conectado) partes.push('Sin conexión');
  else if (copiaDe) partes.push('El servidor no responde');
  if (copiaDe) partes.push(`datos del ${fechaCorta(copiaDe)}`);
  if (rechazados) partes.push(`${registros(rechazados)} por revisar`);
  const porEnviar = envios.length - rechazados;
  if (porEnviar) partes.push(enviando ? `enviando ${registros(porEnviar)}` : `${registros(porEnviar)} por enviar`);

  const visible = partes.length > 0;
  const texto = partes.join(' · ');

  const descartar = (clave: string, titulo: string) =>
    Alert.alert('¿Descartar este registro?', `"${titulo}" no se enviará y se borrará del teléfono.`, [
      { text: 'Conservar', style: 'cancel' },
      { text: 'Descartar', style: 'destructive', onPress: () => void colaEnvios.descartar(clave).catch(() => {}) },
    ]);

  return (
    <View style={styles.raiz}>
      {/* Con la franja visible, el margen inferior del teléfono lo pone ella */}
      <SafeAreaInsetsContext.Provider value={visible ? { ...insets, bottom: 0 } : insets}>
        <View style={styles.raiz}>{children}</View>
      </SafeAreaInsetsContext.Provider>

      {visible && (
        <TouchableOpacity
          style={[styles.franja, { paddingBottom: insets.bottom + 8 }, rechazados > 0 && styles.franjaRevisar]}
          onPress={() => setAbierto(true)}
          disabled={!envios.length}
          accessibilityRole={envios.length ? 'button' : 'text'}
          accessibilityLabel={envios.length ? `${texto}. Ver la lista` : texto}
          accessibilityLiveRegion="polite"
        >
          {enviando ? <SyncIcon color="#ffffff" size={16} /> : <WarningIcon color="#ffffff" size={16} />}
          <Text style={[styles.texto, { fontSize: 12 * escalaTexto }]}>{texto}</Text>
        </TouchableOpacity>
      )}

      <Modal visible={abierto} transparent animationType="slide" onRequestClose={() => setAbierto(false)}>
        <View style={styles.fondo}>
          <View style={[styles.hoja, { backgroundColor: colores.surface, paddingBottom: insets.bottom + 16 }]}>
            <Text accessibilityRole="header" style={[styles.titulo, { fontSize: 18 * escalaTexto, color: colores.onSurface }]}>
              Pendiente de enviar
            </Text>
            <Text style={{ fontSize: 13 * escalaTexto, color: colores.onSurfaceVariant, marginBottom: 12 }}>
              {envios.length
                ? 'Está guardado en este teléfono y se envía solo al recuperar la señal. No desinstales la app antes.'
                : 'Todo está enviado.'}
            </Text>

            <ScrollView>
              {envios.map((e) => (
                <View key={e.clave} style={[styles.fila, { borderTopColor: colores.outlineVariant }]}>
                  <Text style={{ fontSize: 14 * escalaTexto, fontWeight: '700', color: colores.onSurface }}>{e.titulo}</Text>
                  <Text style={{ fontSize: 12 * escalaTexto, color: colores.onSurfaceVariant }}>
                    Registrado el {fechaCorta(e.creadoEn)}
                  </Text>
                  {e.rechazo ? (
                    <Text style={{ fontSize: 12 * escalaTexto, color: colores.error }}>No se aceptó: {e.rechazo}</Text>
                  ) : null}
                  <View style={styles.acciones}>
                    {e.rechazo ? (
                      <TouchableOpacity
                        style={styles.accion}
                        accessibilityRole="button"
                        accessibilityLabel={`Reintentar ${e.titulo}`}
                        onPress={() => void colaEnvios.reintentar(e.clave).catch(() => {})}
                      >
                        <Text style={{ fontSize: 13 * escalaTexto, fontWeight: '700', color: colores.primary }}>Reintentar</Text>
                      </TouchableOpacity>
                    ) : null}
                    <TouchableOpacity
                      style={styles.accion}
                      accessibilityRole="button"
                      accessibilityLabel={`Descartar ${e.titulo}`}
                      onPress={() => descartar(e.clave, e.titulo)}
                    >
                      <Text style={{ fontSize: 13 * escalaTexto, fontWeight: '700', color: colores.error }}>Descartar</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </ScrollView>

            <TouchableOpacity
              style={[styles.cerrar, { backgroundColor: colores.primary }]}
              accessibilityRole="button"
              onPress={() => setAbierto(false)}
            >
              <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: 15 * escalaTexto }}>Cerrar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  raiz: { flex: 1 },
  franja: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 36,
    paddingTop: 8,
    paddingHorizontal: 16,
    backgroundColor: Theme.colors.secondary,
  },
  franjaRevisar: { backgroundColor: Theme.colors.error },
  texto: { color: '#ffffff', fontWeight: '600', flexShrink: 1, textAlign: 'center' },
  fondo: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  hoja: { maxHeight: '80%', padding: 20, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  titulo: { fontWeight: '800', marginBottom: 4 },
  fila: { paddingVertical: 12, borderTopWidth: 1, gap: 2 },
  acciones: { flexDirection: 'row', gap: 16 },
  accion: { minHeight: 44, justifyContent: 'center' },
  cerrar: { minHeight: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 12 },
});
