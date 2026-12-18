import React, { useEffect, useState, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  Animated,
  Easing,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAccesibilidad } from '../contexts/AccesibilidadContext';
import { useDiagnosticoStore } from '../store/useDiagnosticoStore';
import { useAuthStore } from '../store/useAuthStore';
import { CultivIALogo } from '../components/CultivIALogo';

import { Theme } from '../constants/theme';

export const PantallaCargaScreen = ({ route, navigation }: any) => {
  const { imageUri } = route.params || {};
  const { colores, escalaTexto } = useAccesibilidad();
  const ejecutarAnalisis = useDiagnosticoStore((s) => s.ejecutarAnalisis);
  const user = useAuthStore((state) => state.user);

  const nombreFinca = user?.nombreFinca ? user.nombreFinca.toUpperCase() : 'MI FINCA CACAOTERA';
  const getScaledFont = (size: number) => size * escalaTexto;

  // Mensajes según el tiempo real de espera (no pasos inventados): el análisis es una
  // sola petición al backend, así que solo podemos decir honestamente cuánto lleva.
  const MENSAJES_ESPERA = [
    'Analizando la foto de la mazorca…',
    'Sigue analizando. Con señal débil puede tardar un poco más.',
    'Está tardando más de lo normal. Revisa tu conexión a internet.',
  ];

  const [messageIndex, setMessageIndex] = useState(0);
  const progressAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // Animación de pulso continuo del logo
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.15,
          duration: 1500,
          useNativeDriver: true,
          easing: Easing.inOut(Easing.ease),
        }),
        Animated.timing(pulseAnim, {
          toValue: 0.95,
          duration: 1500,
          useNativeDriver: true,
          easing: Easing.inOut(Easing.ease),
        }),
      ])
    ).start();

    // Barra indeterminada: no conocemos el porcentaje real, así que no fingimos uno.
    Animated.loop(
      Animated.timing(progressAnim, {
        toValue: 1,
        duration: 1400,
        useNativeDriver: false,
        easing: Easing.inOut(Easing.ease),
      })
    ).start();

    const avisoLento = setTimeout(() => setMessageIndex(1), 10000);
    const avisoMuyLento = setTimeout(() => setMessageIndex(2), 25000);

    // Ejecutar el análisis y navegar en cuanto haya respuesta (sin esperas añadidas)
    let isMounted = true;
    const run = async () => {
      try {
        const result = await ejecutarAnalisis(imageUri);
        if (isMounted) {
          navigation.replace('ResultadoAnalisis', { diagnostico: result, imageUri });
        }
      } catch (err: any) {
        if (isMounted) {
          navigation.replace('ErrorAnalisis', {
            errorMessage:
              err?.mensaje ||
              err?.response?.data?.message ||
              err?.message ||
              'El servicio de análisis neuronal no está disponible actualmente.',
            imageUri,
          });
        }
      }
    };
    run();

    return () => {
      isMounted = false;
      clearTimeout(avisoLento);
      clearTimeout(avisoMuyLento);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- el análisis y las animaciones deben ejecutarse una sola vez por imagen.
  }, []);

  const progressBarLeft = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['-35%', '100%'],
  });

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colores.background }]}>
      {/* Área Superior / Logo Animado & Marca */}
      <View style={styles.centerContainer}>
        {/* Wrapper Alineado para Halo e Ícono */}
        <View style={styles.logoWrapper}>
          {/* Glowing Halo perfectly centered */}
          <Animated.View
            style={[
              styles.halo,
              {
                backgroundColor: Theme.estados.saludable.fondo,
                transform: [{ scale: pulseAnim }],
              },
            ]}
          />

          {/* Contenedor de Logo */}
          <View style={[styles.logoCard, { backgroundColor: '#ffffff', overflow: 'hidden' }]}>
            <CultivIALogo size={96} />
          </View>
        </View>

        {/* Tipografía CultivIA */}
        <Text style={[styles.brandTitle, { fontSize: getScaledFont(32), color: colores.primary }]}>
          CultivIA
        </Text>
        <Text style={[styles.brandSubtitle, { fontSize: getScaledFont(13), color: colores.onSurfaceVariant }]}>
          INTELIGENCIA AGRÍCOLA
        </Text>
      </View>

      {/* Área Inferior / Estado y Barra de Progreso */}
      <View style={styles.bottomArea}>
        <View style={styles.statusWrapper}>
          <Text
            style={[styles.statusMessage, { fontSize: getScaledFont(15), color: colores.onSurfaceVariant }]}
            accessibilityLiveRegion="polite"
          >
            {MENSAJES_ESPERA[messageIndex]}
          </Text>
        </View>

        {/* Puntos Rebotantes Animados */}
        <View style={styles.dotsRow}>
          <View style={[styles.dot, { backgroundColor: colores.primary }]} />
          <View style={[styles.dot, { backgroundColor: colores.primary }]} />
          <View style={[styles.dot, { backgroundColor: colores.primary }]} />
        </View>

        {/* Contenedor de Barra de Progreso */}
        <View
          style={[styles.progressTrack, { backgroundColor: colores.surfaceContainer, overflow: 'hidden' }]}
          accessibilityRole="progressbar"
          accessibilityLabel="Analizando"
          accessibilityState={{ busy: true }}
        >
          <Animated.View
            style={[
              styles.progressBar,
              {
                backgroundColor: colores.primary,
                width: '35%',
                position: 'absolute',
                left: progressBarLeft,
              },
            ]}
          />
        </View>

        {/* Meta Info */}
        <View style={styles.metaRow}>
          <Text style={[styles.metaText, { fontSize: getScaledFont(10), color: colores.outline }]}>
            FINCA: {nombreFinca}
          </Text>
          <Text style={[styles.metaText, { fontSize: getScaledFont(10), color: colores.outline }]}>
            v1.0.0
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 32,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
  },
  logoWrapper: {
    position: 'relative',
    width: 140,
    height: 140,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  halo: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    opacity: 0.4,
  },
  logoCard: {
    width: 110,
    height: 110,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
    shadowColor: Theme.colors.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
  },
  brandTitle: {
    fontFamily: 'Montserrat',
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  brandSubtitle: {
    fontFamily: 'Inter',
    fontWeight: '600',
    letterSpacing: 2,
    marginTop: 6,
  },
  bottomArea: {
    width: '100%',
    maxWidth: 320,
    marginBottom: 24,
  },
  statusWrapper: {
    minHeight: 28,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  statusMessage: {
    fontFamily: 'Inter',
    textAlign: 'center',
    fontWeight: '500',
  },
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    marginBottom: 16,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  progressTrack: {
    height: 6,
    width: '100%',
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 16,
  },
  progressBar: {
    height: '100%',
    borderRadius: 3,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  metaText: {
    fontFamily: 'Montserrat',
    fontWeight: '700',
    letterSpacing: 1,
  },
});
