import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useAccesibilidad } from '../../contexts/AccesibilidadContext';

import { ImageIcon, LayersIcon, MapIcon } from '../Icons';

export type MapType = 'standard' | 'satellite' | 'hybrid';

interface MapTypeSelectorProps {
  currentType: MapType;
  onChangeType: (type: MapType) => void;
}

const MAP_TYPES: { key: MapType; label: string; Icono: React.ComponentType<{ color?: string; size?: number }> }[] = [
  { key: 'standard', label: 'Mapa', Icono: MapIcon },
  { key: 'satellite', label: 'Satélite', Icono: ImageIcon },
  { key: 'hybrid', label: 'Híbrido', Icono: LayersIcon },
];

/**
 * Botón flotante que despliega un selector de tipo de mapa
 * (Standard / Satellite / Hybrid).
 */
export const MapTypeSelector: React.FC<MapTypeSelectorProps> = ({
  currentType,
  onChangeType,
}) => {
  const { colores, escalaTexto } = useAccesibilidad();
  const [expanded, setExpanded] = useState(false);

  return (
    <View style={styles.container}>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="Tipo de mapa" accessibilityState={{ expanded }}
        style={[styles.fab, { backgroundColor: colores.surfaceContainerLowest }]}
        onPress={() => setExpanded(!expanded)}
      >
        <LayersIcon color={colores.primary} size={22} />
      </TouchableOpacity>
      {expanded && (
        <View style={[styles.menu, { backgroundColor: colores.surfaceContainerLowest }]}>
          {MAP_TYPES.map((item) => (
            <TouchableOpacity accessibilityRole="radio" accessibilityLabel={item.label} accessibilityState={{ checked: currentType === item.key }}
              key={item.key}
              style={[
                styles.menuItem,
                currentType === item.key && [
                  styles.menuItemActive,
                  { backgroundColor: colores.primary + '18' },
                ],
              ]}
              onPress={() => {
                onChangeType(item.key);
                setExpanded(false);
              }}
            >
              <item.Icono color={currentType === item.key ? colores.primary : colores.onSurfaceVariant} size={18} />
              <Text
                style={[
                  styles.menuLabel,
                  {
                    color: currentType === item.key ? colores.primary : colores.onSurfaceVariant,
                    fontSize: 12 * escalaTexto,
                  },
                ]}
              >
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 60,
    right: 16,
    zIndex: 10,
    alignItems: 'flex-end',
  },
  fab: {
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
  menu: {
    borderRadius: 14,
    marginTop: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 8,
    overflow: 'hidden',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 10,
  },
  menuItemActive: {
    borderRadius: 10,
  },
  menuLabel: {
    fontWeight: '600',
  },
});
