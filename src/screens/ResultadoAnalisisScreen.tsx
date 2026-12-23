import React, { useEffect, useRef, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAccesibilidad } from '../contexts/AccesibilidadContext';
import { useDiagnosticoStore } from '../store/useDiagnosticoStore';
import { DiagnosticoResult } from '../types/diagnostico';
import {
  CheckIcon,
  WarningIcon,
  AlertTriangleIcon,
  HistoryIcon,
  ShareIcon,
  SparklesIcon,
  CameraIcon,
} from '../components/Icons';
import { ImagenProtegida } from '../components/ImagenProtegida';
import { ListaMazorcas, RecuadrosMazorcas, Tamano } from '../components/MazorcasEnFoto';
import { diagnosticoService } from '../services/diagnosticoService';
import { useShallow } from 'zustand/react/shallow';

import { EncabezadoPantalla } from '../components/EncabezadoPantalla';
import { Theme } from '../constants/theme';

export const ResultadoAnalisisScreen = ({ route, navigation }: any) => {
  const { colores, escalaTexto, botonesGrandes } = useAccesibilidad();
  const { currentDiagnosis, currentImageUri, guardarEnHistorial } = useDiagnosticoStore(
    useShallow((s) => ({ currentDiagnosis: s.currentDiagnosis, currentImageUri: s.currentImageUri, guardarEnHistorial: s.guardarEnHistorial })),
  );

  const [guardadoAhora, setGuardadoAhora] = useState(false);
  const [guardando, setGuardando] = useState(false);
  // El estado se actualiza al redibujar; la ref frena también dos toques casi simultáneos
  const guardadoEnCurso = useRef(false);

  // Recibir diagnóstico desde parámetros de navegación o del Store
  const recibido: DiagnosticoResult | null = route.params?.diagnostico || currentDiagnosis;

  // Desde Casa llega un resumen sin clase ni recomendaciones: se completa con lo guardado
  const [completo, setCompleto] = useState<DiagnosticoResult | null>(null);
  const idResumen = recibido?.id && !recibido.codigoClase ? recibido.id : null;
  useEffect(() => {
    if (!idResumen) return;
    let activo = true;
    diagnosticoService
      .obtenerDiagnostico(idResumen)
      .then((guardado) => activo && setCompleto(guardado))
      .catch(() => {
        // Sin conexión se sigue mostrando el resumen
      });
    return () => {
      activo = false;
    };
  }, [idResumen]);
  const diagnostico = idResumen && completo?.id === idResumen ? completo : recibido;

  // currentImageUri es la última foto tomada: no vale para un diagnóstico abierto del historial
  const localUri = route.params?.diagnostico ? route.params.imageUri : currentImageUri;
  // La foto recién tomada se muestra desde el teléfono; las del historial, desde el servidor
  const esLocal = /^(file|content|data|blob):/.test(localUri ?? '');
  const imagenUri = esLocal ? localUri : diagnostico?.imagenUrl || localUri;

  const getScaledFont = (size: number) => size * escalaTexto;

  // Con el modelo 1.1.0 la foto se muestra entera para que los recuadros caigan sobre cada mazorca
  const [contenedor, setContenedor] = useState<Tamano | null>(null);
  const [tamanoFoto, setTamanoFoto] = useState<{ uri: string; tamano: Tamano } | null>(null);

  if (!diagnostico) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colores.background, justifyContent: 'center', alignItems: 'center', padding: 24 }]}>
        <Text style={{ fontSize: getScaledFont(18), fontWeight: '700', color: colores.onSurface, textAlign: 'center', marginBottom: 12 }}>
          No se encontró un diagnóstico activo
        </Text>
        <Text style={{ fontSize: getScaledFont(14), color: colores.onSurfaceVariant, textAlign: 'center', marginBottom: 24 }}>
          Tome una fotografía de una mazorca para iniciar el análisis con la red neuronal.
        </Text>
        <TouchableOpacity accessibilityRole="button"
          style={[styles.primaryActionBtn, { backgroundColor: colores.primary, paddingHorizontal: 32, minHeight: 48 }]}
          onPress={() => navigation.navigate('CamaraMain')}
        >
          <Text style={[styles.primaryActionText, { fontSize: getScaledFont(15) }]}>Ir a la cámara</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  // Guardar Diagnóstico en la BD
  // Solo los que vienen del historial traen createdAt. Guardarlos otra vez crearía una
  // copia y volvería a avisar al agrónomo.
  const guardado = guardadoAhora || !!diagnostico.createdAt;

  const handleGuardarHistorial = async () => {
    if (guardado || guardadoEnCurso.current) return;
    guardadoEnCurso.current = true;
    setGuardando(true);
    const resultado = await guardarEnHistorial(diagnostico);
    const success = resultado !== 'error';
    guardadoEnCurso.current = success;
    setGuardando(false);
    if (success) {
      setGuardadoAhora(true);
      if (resultado === 'pendiente') {
        Alert.alert('Guardado en el teléfono', 'Sin conexión con el servidor. Se enviará a tu historial al recuperar la señal.');
      } else {
        Alert.alert('Éxito', '¡Diagnóstico guardado exitosamente en su historial de la finca!');
      }
    } else {
      Alert.alert(
        'No se guardó el diagnóstico',
        'Vuelve a intentarlo. Si sales de esta pantalla sin guardarlo, no quedará en tu historial.',
        [
          { text: 'Cerrar', style: 'cancel' },
          { text: 'Reintentar', onPress: handleGuardarHistorial },
        ],
      );
    }
  };

  const mazorcas = diagnostico.mazorcas ?? null;
  const conRecuadros = !!mazorcas && mazorcas.length > 0;
  const foto = tamanoFoto && tamanoFoto.uri === imagenUri ? tamanoFoto.tamano : null;

  // Compartir con Experto
  const handleCompartirExperto = () => {
    navigation.navigate('ChatExperto', { diagnosticoAdjunto: diagnostico });
  };

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.container, { backgroundColor: colores.background }]}>
      {/* Header Fijo */}
      <EncabezadoPantalla
        titulo="Mi Finca Cacaotera"
        onVolver={() => navigation.goBack()}
        conBorde
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Imagen del Análisis (Ancho Completo) */}
        <View
          style={styles.imageContainer}
          onLayout={(e) => setContenedor({ ancho: e.nativeEvent.layout.width, alto: e.nativeEvent.layout.height })}
        >
          <ImagenProtegida
            uri={imagenUri}
            style={styles.fullWidthImage}
            ajuste={conRecuadros ? 'contain' : 'cover'}
            onTamano={(ancho, alto) => imagenUri && setTamanoFoto({ uri: imagenUri, tamano: { ancho, alto } })}
            alternativa={
              <View style={styles.placeholderImageContainer}>
                <CameraIcon color="#ffffff" size={48} />
                <Text style={styles.placeholderImageText}>
                  {diagnostico?.nombreEnfermedad || 'Mazorca de Cacao Analizada'}
                </Text>
              </View>
            }
          />

          {conRecuadros && contenedor && foto && (
            <RecuadrosMazorcas mazorcas={mazorcas} contenedor={contenedor} foto={foto} />
          )}

          {/* Badge Sobre la Imagen (Esquina Superior Izquierda) */}
          <View style={styles.iaBadge}>
            <SparklesIcon color="#ffffff" size={14} />
            <Text style={styles.iaBadgeText}>Detección IA</Text>
          </View>
        </View>

        <View style={styles.contentPadding}>
          {/* Card de Resultado en caso de Enfermedad vs Sana */}
          <View style={[styles.resultCard, { backgroundColor: colores.surfaceContainerLowest, borderColor: colores.outlineVariant }]}>
            <View style={styles.resultCardHeader}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.resultLabel, { fontSize: getScaledFont(11), color: colores.outline }]}>
                  RESULTADO DEL ANÁLISIS
                </Text>
                <Text style={[styles.diseaseTitle, { fontSize: getScaledFont(20), color: colores.onSurface }]}>
                  {diagnostico.nombreEnfermedad}
                </Text>
                <Text style={[styles.scientificName, { fontSize: getScaledFont(14), color: colores.onSurfaceVariant }]}>
                  {diagnostico.nombreCientifico}
                </Text>
              </View>

              {/* Badge de Estado: No concluyente, Alerta o Buen Estado */}
              {!diagnostico.concluyente ? (
                <View style={styles.nonConclusiveBadge}>
                  <AlertTriangleIcon color="#b45309" size={16} />
                  <Text style={styles.nonConclusiveBadgeText}>No concluyente</Text>
                </View>
              ) : diagnostico.tieneEnfermedad ? (
                <View style={styles.alertBadge}>
                  <AlertTriangleIcon color="#ba1a1a" size={16} />
                  <Text style={styles.alertBadgeText}>Alerta</Text>
                </View>
              ) : (
                <View style={styles.healthyBadge}>
                  <CheckIcon color="#154212" size={16} />
                  <Text style={styles.healthyBadgeText}>
                    La mazorca de cacao se encuentra en buen estado
                  </Text>
                </View>
              )}
            </View>
          </View>

          {/* Dos Métricas en Tarjetas Lado a Lado */}
          <View style={styles.metricsRow}>
            {/* Tarjeta Izquierda: Confianza (Fondo Verde Oscuro) */}
            <View style={[styles.metricCard, { backgroundColor: colores.primary }]}>
              <View style={styles.metricHeader}>
                <View style={styles.metricIconBgGreen}>
                  <CheckIcon color="#ffffff" size={16} />
                </View>
                <Text style={[styles.metricLabel, { fontSize: getScaledFont(12), color: '#9dd090' }]}>
                  Confianza
                </Text>
              </View>
              <Text style={[styles.metricValue, { fontSize: getScaledFont(22), color: '#ffffff' }]}>
                {diagnostico.confianza}
              </Text>
            </View>

            {/* Tarjeta Derecha: Severidad (Fondo Naranja/Ocre) */}
            <View style={[styles.metricCard, { backgroundColor: Theme.estados.severidadMedia.texto }]}>
              <View style={styles.metricHeader}>
                <View style={styles.metricIconBgAmber}>
                  <WarningIcon color="#ffffff" size={16} />
                </View>
                <Text style={[styles.metricLabel, { fontSize: getScaledFont(12), color: '#ffb451' }]}>
                  Severidad
                </Text>
              </View>
              <Text style={[styles.metricValue, { fontSize: getScaledFont(22), color: '#ffffff' }]}>
                {diagnostico.severidad}
              </Text>
            </View>
          </View>

          {mazorcas && (
            <View
              style={[styles.resultCard, { backgroundColor: colores.surfaceContainerLowest, borderColor: colores.outlineVariant }]}
            >
              <Text style={[styles.sectionTitle, { fontSize: getScaledFont(16), color: colores.primary }]}>
                {mazorcas.length === 0
                  ? 'No se encontraron mazorcas'
                  : mazorcas.length === 1
                    ? '1 mazorca en la foto'
                    : `${mazorcas.length} mazorcas en la foto`}
              </Text>
              {conRecuadros ? (
                <ListaMazorcas
                  mazorcas={mazorcas}
                  escalaTexto={escalaTexto}
                  colorTexto={colores.onSurface}
                  colorSecundario={colores.onSurfaceVariant}
                />
              ) : (
                <Text style={{ fontSize: getScaledFont(13), color: colores.onSurfaceVariant }}>
                  Acércate a la mazorca y vuelve a tomar la foto.
                </Text>
              )}
            </View>
          )}

          {/* Sección Recomendaciones */}
          <View style={styles.recomendacionesSection}>
            <Text style={[styles.sectionTitle, { fontSize: getScaledFont(16), color: colores.primary }]}>
              Recomendaciones
            </Text>

            <View style={styles.recomendacionesList}>
              {diagnostico.recomendaciones.map((rec) => (
                <View
                  key={rec.id}
                  style={[styles.recomendacionItem, { backgroundColor: colores.surfaceContainer, borderColor: colores.outlineVariant }]}
                >
                  {/* Ícono Circular de Color */}
                  <View
                    style={[
                      styles.colorDot,
                      rec.tipo === 'rojo' && { backgroundColor: colores.error },
                      rec.tipo === 'naranja' && { backgroundColor: '#f59e0b' },
                      rec.tipo === 'cafe' && { backgroundColor: colores.secondary },
                      rec.tipo === 'verde' && { backgroundColor: colores.primary },
                    ]}
                  />

                  <View style={styles.recomendacionTextCol}>
                    <Text style={[styles.recomendacionTitle, { fontSize: getScaledFont(14), color: colores.onSurface }]}>
                      {rec.titulo}
                    </Text>
                    <Text style={[styles.recomendacionDesc, { fontSize: getScaledFont(13), color: colores.onSurfaceVariant }]}>
                      {`"${rec.descripcion}"`}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          </View>

          {/* Botones de Acción (Parte Inferior) */}
          <View style={styles.actionsContainer}>
            {/* Botón Primario Verde Oscuro */}
            <TouchableOpacity accessibilityRole="button"
              style={[
                styles.primaryActionBtn,
                {
                  backgroundColor: colores.primary,
                  minHeight: botonesGrandes ? 56 : 48,
                },
                guardado && { backgroundColor: colores.primaryContainer },
              ]}
              onPress={handleGuardarHistorial}
              disabled={guardado || guardando}
              accessibilityState={{ disabled: guardado || guardando }}
              activeOpacity={0.85}
            >
              {guardado ? <CheckIcon color="#ffffff" size={20} /> : <HistoryIcon color="#ffffff" size={20} />}
              <Text style={[styles.primaryActionText, { fontSize: getScaledFont(15) }]}>
                {guardado ? 'Guardado en Historial' : guardando ? 'Guardando…' : 'Guardar en Historial'}
              </Text>
            </TouchableOpacity>

            {/* Botón Secundario Outline */}
            <TouchableOpacity accessibilityRole="button"
              style={[
                styles.secondaryActionBtn,
                {
                  borderColor: colores.primary,
                  backgroundColor: colores.surfaceContainerLowest,
                  minHeight: botonesGrandes ? 56 : 48,
                },
              ]}
              onPress={handleCompartirExperto}
              activeOpacity={0.85}
            >
              <ShareIcon color="#154212" size={20} />
              <Text style={[styles.secondaryActionText, { fontSize: getScaledFont(15), color: colores.primary }]}>
                Compartir con experto
              </Text>
            </TouchableOpacity>
          </View>

          {/* Trazabilidad y Alcance Agronómico del Modelo */}
          <View style={[styles.scopeNoticeBox, { backgroundColor: colores.surfaceContainer, borderColor: colores.outlineVariant }]}>
            <Text style={[styles.scopeNoticeTitle, { fontSize: getScaledFont(12), color: colores.onSurface }]}>
              Alcance y limitaciones del análisis automatizado
            </Text>
            <Text style={[styles.scopeNoticeText, { fontSize: getScaledFont(11), color: colores.onSurfaceVariant }]}>
              {!diagnostico.concluyente
                ? 'Resultado no concluyente: la confianza no superó el umbral de referencia. Toma otra foto con luz natural o consulta a un experto.'
                : conRecuadros
                  ? 'El modelo localiza cada mazorca de la foto y estima, para cada una, si está sana o en qué etapa de moniliasis está (inicial, intermedia o avanzada). El resultado general corresponde a la mazorca más afectada. Es una estimación de apoyo y no sustituye la evaluación técnica presencial para otras plagas o enfermedades.'
                  : 'Este modelo clasifica únicamente signos visuales de moniliasis en mazorca de cacao (sana y etapas inicial/intermedia/avanzada). Es una estimación de apoyo con umbral provisional y no sustituye evaluación técnica presencial para otras plagas o enfermedades.'}
            </Text>
          </View>

          {diagnostico.modelVersion && (
            <View style={styles.modelVersionContainer}>
              <Text style={[styles.modelVersionText, { fontSize: getScaledFont(11), color: colores.outline }]}>
                Red Neuronal: {diagnostico.modelVersion}
                {diagnostico.codigoClase ? ` • Clase: ${diagnostico.codigoClase}` : ''}
              </Text>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: {
    paddingBottom: 40,
  },
  imageContainer: {
    width: '100%',
    height: 400,
    position: 'relative',
    backgroundColor: '#1b2319',
  },
  placeholderImageContainer: {
    width: '100%',
    height: '100%',
    backgroundColor: Theme.colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  placeholderImageText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
    marginTop: 12,
    textAlign: 'center',
    fontFamily: 'Montserrat',
  },
  fullWidthImage: {
    width: '100%',
    height: '100%',
  },
  iaBadge: {
    position: 'absolute',
    top: 16,
    left: 16,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Theme.colors.primaryContainer,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  iaBadgeText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
    fontFamily: 'Montserrat',
  },
  contentPadding: {
    paddingHorizontal: 24,
    paddingTop: 16,
  },
  resultCard: {
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    marginBottom: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
  },
  resultCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  resultLabel: {
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 4,
  },
  diseaseTitle: {
    fontFamily: 'Montserrat',
    fontWeight: '800',
    lineHeight: 26,
  },
  scientificName: {
    fontStyle: 'italic',
    marginTop: 2,
  },
  alertBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Theme.colors.errorContainer,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    gap: 4,
  },
  alertBadgeText: {
    color: Theme.colors.error,
    fontWeight: '800',
    fontSize: 13,
  },
  healthyBadge: {
    backgroundColor: Theme.estados.saludable.fondo,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    maxWidth: 140,
  },
  healthyBadgeText: {
    color: '#002201',
    fontWeight: '700',
    fontSize: 11,
    lineHeight: 14,
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
  },
  metricCard: {
    flex: 1,
    padding: 16,
    borderRadius: 20,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
  },
  metricHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  metricIconBgGreen: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricIconBgAmber: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricLabel: {
    fontWeight: '700',
    fontFamily: 'Montserrat',
  },
  metricValue: {
    fontFamily: 'Montserrat',
    fontWeight: '800',
  },
  recomendacionesSection: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontFamily: 'Montserrat',
    fontWeight: '800',
    marginBottom: 12,
  },
  recomendacionesList: {
    gap: 10,
  },
  recomendacionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    gap: 12,
  },
  colorDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  recomendacionTextCol: {
    flex: 1,
  },
  recomendacionTitle: {
    fontWeight: '700',
    marginBottom: 2,
  },
  recomendacionDesc: {
    fontStyle: 'italic',
    lineHeight: 18,
  },
  actionsContainer: {
    gap: 12,
    marginTop: 8,
  },
  primaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
    gap: 10,
    elevation: 3,
    shadowColor: Theme.colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
  },
  primaryActionText: {
    color: '#ffffff',
    fontWeight: '800',
    fontFamily: 'Montserrat',
  },
  secondaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
    borderWidth: 2,
    gap: 10,
  },
  secondaryActionText: {
    fontWeight: '800',
    fontFamily: 'Montserrat',
  },
  nonConclusiveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Theme.estados.aviso.fondo,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    gap: 4,
    borderWidth: 1,
    borderColor: '#fde68a',
  },
  nonConclusiveBadgeText: {
    color: '#92400e',
    fontSize: 12,
    fontWeight: '700',
  },
  modelVersionContainer: {
    marginTop: 12,
    alignItems: 'center',
    paddingVertical: 8,
  },
  modelVersionText: {
    textAlign: 'center',
    fontStyle: 'italic',
  },
  scopeNoticeBox: {
    marginTop: 16,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  scopeNoticeTitle: {
    fontWeight: '700',
    marginBottom: 4,
  },
  scopeNoticeText: {
    lineHeight: 16,
  },
});
