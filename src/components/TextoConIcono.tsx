import React from 'react';
import { StyleProp, StyleSheet, Text, TextProps, TextStyle, View } from 'react-native';
import { useAccesibilidad } from '../contexts/AccesibilidadContext';

interface TextoConIconoProps extends TextProps {
  /** Componente de ícono de Icons.tsx (recibe color y size). */
  Icono: React.ComponentType<{ color?: string; size?: number }>;
  style?: StyleProp<TextStyle>;
  /** Color del ícono; por defecto, el mismo del texto. */
  colorIcono?: string;
  children: React.ReactNode;
}

/**
 * Texto precedido por un ícono SVG, en lugar de un emoji: se ve igual en todos
 * los teléfonos y el lector de pantalla no lo anuncia.
 * El ícono toma el color y un tamaño proporcional a la letra del texto.
 */
export const TextoConIcono = ({ Icono, style, colorIcono, children, ...props }: TextoConIconoProps) => {
  const { colores } = useAccesibilidad();
  const plano = StyleSheet.flatten(style) ?? {};
  const tamano = Math.round((plano.fontSize ?? 16) * 1.15);
  // La posición (márgenes, flex, alineación) pasa a la fila; el resto queda en el texto.
  const {
    margin, marginTop, marginBottom, marginVertical, marginHorizontal, marginLeft, marginRight,
    flex, alignSelf,
    ...estiloTexto
  } = plano;

  return (
    <View
      style={[
        styles.fila,
        { margin, marginTop, marginBottom, marginVertical, marginHorizontal, marginLeft, marginRight, flex, alignSelf },
        plano.textAlign === 'center' && { justifyContent: 'center' },
      ]}
    >
      <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <Icono color={colorIcono ?? (plano.color as string | undefined) ?? colores.onSurface} size={tamano} />
      </View>
      <Text {...props} style={[estiloTexto, styles.texto]}>
        {children}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  texto: {
    flexShrink: 1,
  },
});
