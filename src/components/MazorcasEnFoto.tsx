import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MazorcaResultado } from '../types/diagnostico';

export interface Tamano {
  ancho: number;
  alto: number;
}

/**
 * Parte del contenedor que ocupa una foto mostrada entera ("contain"): la foto conserva su
 * proporción y quedan franjas vacías a los lados o arriba y abajo.
 */
export function zonaDeLaFoto(contenedor: Tamano, foto: Tamano) {
  if (contenedor.ancho <= 0 || contenedor.alto <= 0 || foto.ancho <= 0 || foto.alto <= 0) return null;
  const escala = Math.min(contenedor.ancho / foto.ancho, contenedor.alto / foto.alto);
  const ancho = foto.ancho * escala;
  const alto = foto.alto * escala;
  return { x: (contenedor.ancho - ancho) / 2, y: (contenedor.alto - alto) / 2, ancho, alto };
}

const COLORES: Record<string, string> = {
  healthy: '#2e7d32',
  monilia_m1: '#f59e0b',
  monilia_m2: '#ea580c',
  monilia_m3: '#ba1a1a',
};

export function colorMazorca(m: Pick<MazorcaResultado, 'codigoClase' | 'concluyente'>) {
  return m.concluyente ? COLORES[m.codigoClase] ?? '#6b7280' : '#6b7280';
}

/** Recuadros numerados sobre la foto. Lo mismo se lee en la lista, por eso no los anuncia el lector de pantalla. */
export const RecuadrosMazorcas = ({
  mazorcas,
  contenedor,
  foto,
}: {
  mazorcas: MazorcaResultado[];
  contenedor: Tamano;
  foto: Tamano;
}) => {
  const zona = zonaDeLaFoto(contenedor, foto);
  if (!zona) return null;
  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {mazorcas.map((m, i) => {
        const color = colorMazorca(m);
        return (
          <View
            key={`${m.x}-${m.y}-${m.ancho}-${m.alto}`}
            testID={`recuadro-${i + 1}`}
            style={[
              styles.recuadro,
              {
                left: zona.x + m.x * zona.ancho,
                top: zona.y + m.y * zona.alto,
                width: m.ancho * zona.ancho,
                height: m.alto * zona.alto,
                borderColor: color,
                borderStyle: m.concluyente ? 'solid' : 'dashed',
              },
            ]}
          >
            <View style={[styles.numero, { backgroundColor: color }]}>
              <Text style={styles.numeroTexto}>{i + 1}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
};

/** Una fila por mazorca, con el mismo número y color que su recuadro. */
export const ListaMazorcas = ({
  mazorcas,
  escalaTexto,
  colorTexto,
  colorSecundario,
}: {
  mazorcas: MazorcaResultado[];
  escalaTexto: number;
  colorTexto: string;
  colorSecundario: string;
}) => (
  <View style={styles.lista}>
    {mazorcas.map((m, i) => {
      const porcentaje = `${(m.probabilidad * 100).toFixed(0)} %`;
      const detalle = m.concluyente ? porcentaje : `${porcentaje}, no concluyente`;
      return (
        <View
          key={`${m.x}-${m.y}-${m.ancho}-${m.alto}`}
          style={styles.fila}
          accessible
          accessibilityLabel={`Mazorca ${i + 1}: ${m.nombre}, ${detalle}`}
        >
          <View style={[styles.numero, styles.numeroFila, { backgroundColor: colorMazorca(m) }]}>
            <Text style={styles.numeroTexto}>{i + 1}</Text>
          </View>
          <Text style={[styles.nombre, { fontSize: 14 * escalaTexto, color: colorTexto }]}>{m.nombre}</Text>
          <Text style={[styles.detalle, { fontSize: 13 * escalaTexto, color: colorSecundario }]}>{detalle}</Text>
        </View>
      );
    })}
  </View>
);

const styles = StyleSheet.create({
  recuadro: {
    position: 'absolute',
    borderWidth: 2,
    borderRadius: 4,
  },
  numero: {
    position: 'absolute',
    top: -2,
    left: -2,
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  numeroFila: {
    position: 'relative',
    top: 0,
    left: 0,
  },
  numeroTexto: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
  lista: {
    gap: 8,
  },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 32,
  },
  nombre: {
    flex: 1,
    fontWeight: '700',
  },
  detalle: {
    fontWeight: '600',
  },
});
