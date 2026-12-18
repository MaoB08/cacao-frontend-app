import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { useAccesibilidad } from '../contexts/AccesibilidadContext';

interface Props {
  cargando: boolean;
  error: boolean;
  onReintentar: () => void;
}

/** Pie de una lista por páginas: cargando más, o aviso para reintentar si falló. */
export const PieListaPaginada = ({ cargando, error, onReintentar }: Props) => {
  const { colores, escalaTexto } = useAccesibilidad();
  if (cargando) {
    return <ActivityIndicator size="small" color={colores.primary} style={styles.cargando} />;
  }
  if (!error) return null;
  return (
    <TouchableOpacity accessibilityRole="button" style={styles.boton} onPress={onReintentar}>
      <Text style={[styles.texto, { color: colores.primary, fontSize: 14 * escalaTexto }]}>
        No se pudieron cargar más. Toca para reintentar
      </Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  cargando: { paddingVertical: 16 },
  boton: { minHeight: 48, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 16 },
  texto: { fontWeight: '700', textAlign: 'center' },
});
