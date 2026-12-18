import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useAccesibilidad } from '../contexts/AccesibilidadContext';
import { Theme } from '../constants/theme';
import { ChevronLeftIcon } from './Icons';

interface EncabezadoPantallaProps {
  titulo: string;
  /** Si se omite, no se muestra el botón de volver (queda un espacio del mismo ancho). */
  onVolver?: () => void;
  etiquetaVolver?: string;
  /** Acción a la derecha (por ejemplo, actualizar). Si se omite, queda un espacio para centrar el título. */
  derecha?: React.ReactNode;
  colorTitulo?: string;
  /** Línea inferior para separar el encabezado del contenido. */
  conBorde?: boolean;
}

/**
 * Encabezado común de las pantallas internas: volver a la izquierda,
 * título centrado y una acción opcional a la derecha.
 */
export const EncabezadoPantalla = ({
  titulo,
  onVolver,
  etiquetaVolver = 'Volver',
  derecha,
  colorTitulo,
  conBorde = false,
}: EncabezadoPantallaProps) => {
  const { colores, escalaTexto, botonesGrandes } = useAccesibilidad();
  const lado = botonesGrandes ? 56 : Theme.spacing.touchTargetMin;

  return (
    <View
      style={[
        styles.contenedor,
        conBorde && { borderBottomWidth: 1, borderBottomColor: colores.outlineVariant },
      ]}
    >
      {onVolver ? (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={etiquetaVolver}
          onPress={onVolver}
          activeOpacity={0.8}
          style={[
            styles.volver,
            { width: lado, height: lado, borderRadius: lado / 2, backgroundColor: colores.surfaceContainer },
          ]}
        >
          <ChevronLeftIcon color={colores.primary} size={24} />
        </TouchableOpacity>
      ) : (
        <View style={{ width: lado }} />
      )}

      <Text
        accessibilityRole="header"
        numberOfLines={2}
        style={[styles.titulo, { fontSize: 18 * escalaTexto, color: colorTitulo ?? colores.onSurface }]}
      >
        {titulo}
      </Text>

      <View style={[styles.derecha, { minWidth: lado }]}>{derecha}</View>
    </View>
  );
};

const styles = StyleSheet.create({
  contenedor: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Theme.spacing.marginMobile,
    paddingVertical: 12,
    gap: 12,
  },
  volver: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  titulo: {
    flex: 1,
    textAlign: 'center',
    fontWeight: '800',
  },
  derecha: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
});
