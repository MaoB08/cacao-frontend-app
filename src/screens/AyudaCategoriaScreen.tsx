import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  TextInput,
  LayoutAnimation,
  Platform,
  UIManager,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAccesibilidad } from '../contexts/AccesibilidadContext';
import {
  ChevronLeftIcon,
  ChevronDownIcon,
  SearchIcon,
  CameraIcon,
  GridIcon,
  WifiIcon,
  ShieldIcon,
  CheckIcon,
} from '../components/Icons';
import { PagosVentasScreen } from './PagosVentasScreen';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

interface ArticuloGuia {
  id: string;
  titulo: string;
  resumen: string;
  pasos: string[];
  consejoClave: string;
}

const GUIAS_POR_CATEGORIA: Record<string, ArticuloGuia[]> = {
  camara: [
    {
      id: 'cam-1',
      titulo: 'Cómo capturar la foto para detección de Monilia',
      resumen: 'Recomendaciones prácticas para que el clasificador neuronal evalúe correctamente la mazorca.',
      pasos: [
        'Asegúrese de contar con buena iluminación natural evitando sombras fuertes sobre el fruto.',
        'Ubique la cámara a una distancia entre 15 y 30 cm de la mazorca afectada o a revisar.',
        'Centre en el visor las manchas pardas, abultamientos o esporulación blanca si existen.',
        'Mantenga el dispositivo firme y toque la pantalla para enfocar antes de obturar.',
      ],
      consejoClave: 'Si el resultado es "No concluyente", tome una segunda foto con mejor luz o consulte a su agrónomo asignado.',
    },
    {
      id: 'cam-2',
      titulo: 'Interpretación de severidad y confianza del modelo',
      resumen: 'Comprenda qué significan los porcentajes y etapas mostradas tras el análisis.',
      pasos: [
        'Etapa inicial (M1): Deformaciones, abultamientos o manchas pequeñas de color café.',
        'Etapa intermedia (M2): Manchas chocolate extendidas sobre la superficie del fruto.',
        'Etapa avanzada (M3): Cobertura de felpa o esporulación blanca característica de Moniliophthora roreri.',
        'Confianza (%): Probabilidad matemática del modelo neuronal; no representa severidad.',
      ],
      consejoClave: 'Las estimaciones del modelo son herramientas de apoyo fitosanitario y deben validarse con criterio de campo.',
    },
  ],
  parcelas: [
    {
      id: 'parc-1',
      titulo: 'Delimitación de lotes con GPS en campo',
      resumen: 'Pasos para trazar el polígono geográfico de cada una de sus parcelas de cacao.',
      pasos: [
        'Active la ubicación de alta precisión en su dispositivo antes de iniciar el recorrido.',
        'Ingrese al módulo de Fincas y presione "Nuevo Lote".',
        'Camine por el borde del lote marcando puntos en cada esquina o vértice del terreno.',
        'Presione "Cerrar Polígono"; el sistema calculará automáticamente el área en hectáreas mediante PostGIS.',
      ],
      consejoClave: 'Espere unos segundos en cada esquina para que la señal GPS estabilice su precisión en metros.',
    },
    {
      id: 'parc-2',
      titulo: 'Registro de inspecciones fitosanitarias',
      resumen: 'Llevar el control de plantas sanas y enfermas en cada lote.',
      pasos: [
        'Abra el lote que desea inspeccionar y seleccione "Nueva Inspección".',
        'Cuente el número de árboles o frutos revisados a lo largo de las hileras.',
        'Anote plantas afectadas y síntomas predominantes observados.',
        'Guarde la inspección; los datos actualizarán los indicadores de salud del lote.',
      ],
      consejoClave: 'Realice rondas sanitarias semanales para retirar mazorcas enfermas antes de que esporulen.',
    },
  ],
  conectividad: [
    {
      id: 'con-1',
      titulo: 'Uso de CultivIA en zonas sin señal de internet',
      resumen: 'Qué puede hacer y qué no cuando está en áreas rurales sin cobertura.',
      pasos: [
        'Analizar fotos, consultar el mapa de lotes, registrar ventas y hablar con expertos requiere conexión a internet.',
        'Sin señal puede seguir viendo la información que ya estaba cargada en pantalla.',
        'Si es agrónomo, el borrador de una visita en curso se guarda en el teléfono y podrá finalizarla al recuperar la conexión.',
        'Lo que no se haya enviado no se sincroniza solo: vuelva a intentarlo cuando tenga cobertura.',
      ],
      consejoClave: 'Antes de salir al campo, abra las pantallas que vaya a necesitar mientras aún tiene señal.',
    },
  ],
  seguridad: [
    {
      id: 'seg-1',
      titulo: 'Protección de cuenta y acceso biométrico',
      resumen: 'Configure su huella dactilar o reconocimiento facial de forma segura.',
      pasos: [
        'Active la biometría desde la pantalla de inicio de sesión o perfil.',
        'CultivIA protege su token criptográfico en el almacenamiento seguro nativo del teléfono (Keychain / Keystore).',
        'Su contraseña nunca se almacena en texto plano en el dispositivo.',
        'Al cerrar sesión voluntariamente, las credenciales biométricas se revocan de inmediato.',
      ],
      consejoClave: 'Utilice siempre una contraseña segura de al menos 8 caracteres con números y letras.',
    },
  ],
};

export const AyudaCategoriaScreen = ({ route, navigation }: any) => {
  const { categoriaNombre } = route.params || { categoriaNombre: 'Ayuda' };
  const { escalaTexto, colores, botonesGrandes } = useAccesibilidad();

  const [search, setSearch] = useState('');
  const [openArticleId, setOpenArticleId] = useState<string | null>(null);

  // Redirección a Pagos y Ventas
  if (categoriaNombre && categoriaNombre.toLowerCase().includes('pago')) {
    return <PagosVentasScreen navigation={navigation} />;
  }

  const getScaledFont = (size: number) => size * escalaTexto;

  // Determinar clave de categoría
  const normCat = (categoriaNombre || '').toLowerCase();
  let catKey = 'camara';
  if (normCat.includes('parcela') || normCat.includes('lote') || normCat.includes('gestión')) {
    catKey = 'parcelas';
  } else if (normCat.includes('wifi') || normCat.includes('conectividad') || normCat.includes('señal')) {
    catKey = 'conectividad';
  } else if (normCat.includes('seguridad') || normCat.includes('cuenta')) {
    catKey = 'seguridad';
  }

  const articulos = GUIAS_POR_CATEGORIA[catKey] || GUIAS_POR_CATEGORIA.camara;

  const articulosFiltrados = articulos.filter(
    (a) =>
      a.titulo.toLowerCase().includes(search.toLowerCase()) ||
      a.resumen.toLowerCase().includes(search.toLowerCase())
  );

  const toggleArticle = (id: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setOpenArticleId(openArticleId === id ? null : id);
  };

  const getCategoryHeaderIcon = () => {
    switch (catKey) {
      case 'parcelas':
        return <GridIcon color={colores.primary} size={24} />;
      case 'conectividad':
        return <WifiIcon color={colores.primary} size={24} />;
      case 'seguridad':
        return <ShieldIcon color={colores.primary} size={24} />;
      default:
        return <CameraIcon color={colores.primary} size={24} />;
    }
  };

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.container, { backgroundColor: colores.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity accessibilityRole="button"
          style={[
            styles.backBtn,
            {
              backgroundColor: colores.surfaceContainer,
              height: botonesGrandes ? 56 : 48,
              width: botonesGrandes ? 56 : 48,
              borderRadius: botonesGrandes ? 28 : 24,
            },
          ]}
          onPress={() => navigation.goBack()}
          accessibilityLabel="Volver al Centro de Ayuda"
        >
          <ChevronLeftIcon color={colores.primary} size={24} />
        </TouchableOpacity>
        <Text style={[styles.title, { fontSize: getScaledFont(18), color: colores.onSurface }]}>
          {categoriaNombre}
        </Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Banner de la Categoría */}
        <View style={[styles.bannerCard, { backgroundColor: colores.surfaceContainer, borderColor: colores.outlineVariant }]}>
          <View style={[styles.bannerIconBg, { backgroundColor: colores.surfaceContainer }]}>
            {getCategoryHeaderIcon()}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.bannerTitle, { fontSize: getScaledFont(16), color: colores.onSurface }]}>
              Guías y Manuales: {categoriaNombre}
            </Text>
            <Text style={[styles.bannerDesc, { fontSize: getScaledFont(12), color: colores.onSurfaceVariant }]}>
              Consulte instrucciones detalladas y recomendaciones aprobadas para su cultivo.
            </Text>
          </View>
        </View>

        {/* Buscador */}
        <View style={[styles.searchBox, { backgroundColor: colores.surfaceContainer, borderColor: colores.outlineVariant }]}>
          <SearchIcon color={colores.onSurfaceVariant} size={18} />
          <TextInput accessibilityLabel="Buscar en estos artículos"
            style={[styles.searchInput, { fontSize: getScaledFont(14), color: colores.onSurface }]}
            placeholder="Buscar en estos artículos..."
            placeholderTextColor={colores.outline}
            value={search}
            onChangeText={setSearch}
          />
        </View>

        {/* Lista de Artículos */}
        {articulosFiltrados.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={[styles.emptyText, { fontSize: getScaledFont(14), color: colores.onSurfaceVariant }]}>
              No se encontraron artículos que coincidan con la búsqueda.
            </Text>
          </View>
        ) : (
          articulosFiltrados.map((art) => {
            const isOpen = openArticleId === art.id;
            return (
              <View
                key={art.id}
                style={[
                  styles.articleCard,
                  {
                    backgroundColor: colores.surfaceContainer,
                    borderColor: isOpen ? colores.primary : colores.outlineVariant,
                  },
                ]}
              >
                <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded: isOpen }}
                  style={styles.articleHeader}
                  onPress={() => toggleArticle(art.id)}
                  activeOpacity={0.8}
                >
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <Text style={[styles.articleTitle, { fontSize: getScaledFont(15), color: colores.onSurface }]}>
                      {art.titulo}
                    </Text>
                    <Text style={[styles.articleResumen, { fontSize: getScaledFont(12), color: colores.onSurfaceVariant }]}>
                      {art.resumen}
                    </Text>
                  </View>
                  <View style={{ transform: [{ rotate: isOpen ? '180deg' : '0deg' }] }}>
                    <ChevronDownIcon color={colores.primary} size={20} />
                  </View>
                </TouchableOpacity>

                {isOpen && (
                  <View style={styles.articleBody}>
                    <Text style={[styles.pasosHeader, { fontSize: getScaledFont(13), color: colores.primary }]}>
                      Pasos recomendados:
                    </Text>
                    {art.pasos.map((paso, idx) => (
                      <View key={paso} style={styles.pasoRow}>
                        <View style={[styles.pasoBullet, { backgroundColor: colores.primary }]}>
                          <Text style={styles.pasoBulletText}>{idx + 1}</Text>
                        </View>
                        <Text style={[styles.pasoText, { fontSize: getScaledFont(13), color: colores.onSurface }]}>
                          {paso}
                        </Text>
                      </View>
                    ))}

                    <View style={[styles.tipBox, { backgroundColor: colores.surfaceContainerLowest, borderColor: colores.outlineVariant }]}>
                      <CheckIcon color="#2e7d32" size={16} />
                      <Text style={[styles.tipText, { fontSize: getScaledFont(12), color: colores.onSurfaceVariant }]}>
                        {art.consejoClave}
                      </Text>
                    </View>
                  </View>
                )}
              </View>
            );
          })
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
  bannerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 16,
    gap: 12,
  },
  bannerIconBg: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerTitle: {
    fontWeight: '700',
    marginBottom: 4,
  },
  bannerDesc: {
    lineHeight: 16,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    marginBottom: 16,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    padding: 0,
  },
  articleCard: {
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 12,
    overflow: 'hidden',
  },
  articleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
  },
  articleTitle: {
    fontWeight: '700',
    marginBottom: 4,
  },
  articleResumen: {
    lineHeight: 16,
  },
  articleBody: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#e0e0e0',
    paddingTop: 12,
  },
  pasosHeader: {
    fontWeight: '700',
    marginBottom: 10,
  },
  pasoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 10,
    gap: 10,
  },
  pasoBullet: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  pasoBulletText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  pasoText: {
    flex: 1,
    lineHeight: 18,
  },
  tipBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 8,
    gap: 8,
  },
  tipText: {
    flex: 1,
    lineHeight: 16,
    fontStyle: 'italic',
  },
  emptyContainer: {
    padding: 30,
    alignItems: 'center',
  },
  emptyText: {
    textAlign: 'center',
  },
});
