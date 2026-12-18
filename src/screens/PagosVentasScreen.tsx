import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  TextInput,
  RefreshControl,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ventasLocales } from '../services/ventasLocales';
import { api } from '../services/api';
import { colaEnvios, enviar, textoDeError } from '../services/colaEnvios';
import { useEnviosStore } from '../store/useEnviosStore';
import { useListaPaginada } from '../hooks/useListaPaginada';
import { PieListaPaginada } from '../components/PieListaPaginada';
import { PageResponse } from '../types/visita';
import { useAccesibilidad } from '../contexts/AccesibilidadContext';
import { CheckIcon, ClipboardIcon, DollarIcon, HelpCircleIcon, MapPinIcon, SparklesIcon, SyncIcon, TrendUpIcon, UsersIcon } from '../components/Icons';
import { fetchCacaoPrices, CacaoPriceData } from '../services/cacaoPriceService';

import { EncabezadoPantalla } from '../components/EncabezadoPantalla';
import { TextoConIcono } from '../components/TextoConIcono';
import { Theme } from '../constants/theme';

interface VentaRegistrada {
  id: string;
  fecha: string;
  cantidad: number;
  unidad: string;
  tipoGrano: string;
  totalEstimado: number;
}

const POR_ENVIAR = 'Por enviar';

const aVenta = (item: any): VentaRegistrada => ({
  id: item.id,
  fecha: item.fecha || new Date().toLocaleDateString('es-CO'),
  cantidad: Number(item.cantidad),
  unidad: item.unidad,
  tipoGrano: item.tipoGrano,
  totalEstimado: Number(item.totalEstimado),
});

/** Página del historial. Sin conexión, la primera sale de la copia del teléfono. */
const pedirVentas = async (page: number): Promise<PageResponse<VentaRegistrada>> => {
  try {
    const { data } = await api.get<PageResponse<any>>('/ventas', { params: { page } });
    const content = data.content.map(aVenta);
    if (page === 0) await ventasLocales.guardar(content).catch(() => {});
    return { ...data, content };
  } catch (e) {
    if (page > 0) throw e;
    const content = await ventasLocales.leer<VentaRegistrada>();
    // Total 0: el teléfono solo tiene las más recientes y no sabe cuántas hay en realidad
    return { content, totalElements: 0, totalPages: 1, size: content.length, number: 0, first: true, last: true, empty: !content.length };
  }
};

export const PagosVentasScreen = ({ navigation, route }: any) => {
  // Como pestaña ("Ventas") es un destino principal: sin flecha de volver.
  // Abierta desde Perfil ("PagosVentas") sí vuelve a Perfil.
  const muestraVolver = route?.name === 'PagosVentas';
  const { escalaTexto, colores, botonesGrandes } = useAccesibilidad();

  // Estados de datos de mercado
  const [priceData, setPriceData] = useState<CacaoPriceData | null>(null);
  const [loadingPrice, setLoadingPrice] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Estados de la Calculadora
  const [cantidadInput, setCantidadInput] = useState('100');
  const [unidadSeleccionada, setUnidadSeleccionada] = useState<'kg' | 'arroba' | 'carga'>('kg');
  const [tipoGrano, setTipoGrano] = useState<'seco' | 'baba' | 'pasilla'>('seco');
  const [humedad, setHumedad] = useState<'7' | '9' | '12'>('7');

  // Historial de ventas guardadas
  const {
    items: ventasGuardadas,
    total: totalVentas,
    hayMas: hayMasVentas,
    cargandoMas: cargandoMasVentas,
    errorMas: errorMasVentas,
    recargar: recargarVentas,
    reintentarMas: cargarMasVentas,
  } = useListaPaginada(pedirVentas);
  const [guardandoVenta, setGuardandoVenta] = useState(false);

  // Ventas registradas sin señal: van primero y se distinguen hasta que el servidor las confirme
  const envios = useEnviosStore((s) => s.envios);
  const ventasPorEnviar = useMemo(
    () =>
      envios
        .filter((e) => e.tipo === 'venta')
        .map((e): VentaRegistrada => ({ ...e.datos, id: e.clave, fecha: POR_ENVIAR }))
        .reverse(),
    [envios],
  );
  const porEnviarAntes = useRef(0);
  useEffect(() => {
    if (ventasPorEnviar.length < porEnviarAntes.current) recargarVentas();
    porEnviarAntes.current = ventasPorEnviar.length;
  }, [ventasPorEnviar.length, recargarVentas]);

  const getScaledFont = (size: number) => size * escalaTexto;

  const loadMarketPrices = useCallback(async () => {
    try {
      const data = await fetchCacaoPrices();
      setPriceData(data);
    } catch (e) {
      console.warn('Error cargando precios de cacao', e);
    } finally {
      setLoadingPrice(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadMarketPrices();
  }, [loadMarketPrices]);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadMarketPrices(), recargarVentas()]);
  };

  // Lógica de cálculo de la calculadora
  const calcularEstimacion = () => {
    const rawStr = (cantidadInput || '').toString().replace(',', '.').trim();
    const kilosBase = parseFloat(rawStr) || 0;
    if (kilosBase <= 0 || isNaN(kilosBase)) return { subtotal: 0, totalFinal: 0, kilosEquivalentes: 0 };

    // Convertir todo a kilogramos equivalentes
    let totalKg = kilosBase;
    if (unidadSeleccionada === 'arroba') totalKg = kilosBase * 12.5;
    if (unidadSeleccionada === 'carga') totalKg = kilosBase * 125;

    const precioBaseKg = priceData?.precioHoyKg || 14850;

    // Factor por tipo de grano
    let factorGrano = 1.0;
    if (tipoGrano === 'baba') factorGrano = 0.40; // rendimiento de secado ~40%
    if (tipoGrano === 'pasilla') factorGrano = 0.80; // pasilla ~80% del valor base

    // Factor por humedad
    let factorHumedad = 1.0;
    if (humedad === '9') factorHumedad = 0.97; // 3% descuento
    if (humedad === '12') factorHumedad = 0.93; // 7% descuento

    const valorBruto = totalKg * precioBaseKg * factorGrano;
    const totalFinal = Math.round(valorBruto * factorHumedad);
    const subtotalBruto = Math.round(totalKg * precioBaseKg);

    return {
      subtotal: isNaN(subtotalBruto) ? 0 : subtotalBruto,
      totalFinal: isNaN(totalFinal) ? 0 : totalFinal,
      kilosEquivalentes: isNaN(totalKg) ? 0 : Number(totalKg.toFixed(2)),
    };
  };

  const estimacion = calcularEstimacion();

  // Guardar cotización/venta estimada en backend & local
  const handleGuardarVenta = async () => {
    const rawStr = (cantidadInput || '').toString().replace(',', '.').trim();
    const cantNum = parseFloat(rawStr);

    if (isNaN(cantNum) || cantNum <= 0 || estimacion.totalFinal <= 0) {
      Alert.alert('Atención', 'Ingresa una cantidad válida mayor a 0 para calcular y guardar la venta.');
      return;
    }

    const unidadTexto = unidadSeleccionada === 'kg' ? 'Kg' : unidadSeleccionada === 'arroba' ? 'Arrobas (@)' : 'Cargas';
    const tipoGranoTexto = tipoGrano === 'seco' ? 'Seco Fermentado' : tipoGrano === 'baba' ? 'En Baba' : 'Pasilla';

    if (guardandoVenta) return;
    setGuardandoVenta(true);
    try {
      const res = await enviar<any>('venta', {
        cantidad: cantNum,
        unidad: unidadTexto,
        tipoGrano: tipoGranoTexto,
        humedad: `${humedad}%`,
        totalEstimado: estimacion.totalFinal,
      }, `Venta de ${cantNum} ${unidadTexto}`);

      if (!res.enviado) {
        Alert.alert('Venta guardada en el teléfono', 'Sin conexión con el servidor. Se enviará a tu historial al recuperar la señal.');
        return;
      }

      if (!res.data?.id) {
        throw new Error('respuesta sin id');
      }

      const venta: VentaRegistrada = {
        id: res.data.id,
        fecha: res.data.fecha || new Date().toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' }),
        cantidad: Number(res.data.cantidad || cantNum),
        unidad: res.data.unidad || unidadTexto,
        tipoGrano: res.data.tipoGrano || tipoGranoTexto,
        totalEstimado: Number(res.data.totalEstimado || estimacion.totalFinal),
      };
      // Primero la copia del teléfono: si la recarga falla, la venta igual aparece
      await ventasLocales.guardar([venta, ...ventasGuardadas]).catch(() => {});
      await recargarVentas();

      Alert.alert('Venta registrada', 'La venta quedó guardada en tu historial.');
    } catch (e) {
      Alert.alert(
        'No se pudo registrar la venta',
        `${textoDeError(e)} Los datos de la calculadora se conservan.`,
      );
    } finally {
      setGuardandoVenta(false);
    }
  };

  const handleBorrarHistorial = async () => {
    Alert.alert(
      'Limpiar Historial',
      '¿Deseas eliminar todos los registros de ventas guardados?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Sí, eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.delete('/ventas');
            } catch {
              // Si el servidor no lo borró, el historial volvería al recargar: no fingir
              Alert.alert('No se pudo eliminar', 'Revisa tu conexión a internet e inténtalo de nuevo.');
              return;
            }
            for (const v of ventasPorEnviar) await colaEnvios.descartar(v.id).catch(() => {});
            await ventasLocales.borrar();
            await recargarVentas();
          },
        },
      ]
    );
  };

  const formatCOP = (val: number) => {
    if (val === undefined || val === null || isNaN(val)) return '$0';
    return '$' + Math.round(val).toLocaleString('es-CO');
  };

  // Datos del gráfico de tendencia: rango real del periodo y resumen para TalkBack
  const historico = priceData?.historico30Dias ?? [];
  const preciosHistorico = historico.map((h) => h.precioKg);
  const minHistorico = preciosHistorico.length ? Math.min(...preciosHistorico) : 0;
  const maxHistorico = preciosHistorico.length ? Math.max(...preciosHistorico) : 0;
  const ultimoHistorico = historico[historico.length - 1];
  const resumenGrafico = historico.length
    ? `Tendencia del precio en el último mes: mínimo ${formatCOP(minHistorico)}, máximo ${formatCOP(maxHistorico)}` +
      (ultimoHistorico ? `, último registro ${formatCOP(ultimoHistorico.precioKg)} por kilo.` : '.')
    : 'Sin datos de tendencia.';

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.container, { backgroundColor: colores.background }]}>
      <EncabezadoPantalla
        titulo="Pagos y Ventas de Cacao"
        onVolver={muestraVolver ? () => navigation.goBack() : undefined}
        derecha={
          <TouchableOpacity
            accessibilityRole="button"
            style={[
              styles.backBtn,
              {
                backgroundColor: colores.surfaceContainer,
                height: botonesGrandes ? 56 : 48,
                width: botonesGrandes ? 56 : 48,
                borderRadius: botonesGrandes ? 28 : 24,
              },
            ]}
            onPress={loadMarketPrices}
            accessibilityLabel="Actualizar precios"
          >
            <SyncIcon color={colores.primary} size={20} />
          </TouchableOpacity>
        }
      />

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colores.primary} />}
      >
        {/* ======================================================== */}
        {/* SECCIÓN 1: PRECIO DEL CACAO AL DÍA Y MÁXIMO DEL MES */}
        {/* ======================================================== */}
        <View style={styles.sectionHeader}>
          <DollarIcon color={colores.primary} size={22} />
          <Text style={[styles.sectionTitle, { fontSize: getScaledFont(16), color: colores.onSurface }]}>
            Precio de Mercado al Día
          </Text>
        </View>

        {loadingPrice ? (
          <View style={[styles.card, { backgroundColor: colores.surfaceContainerLowest, padding: 24, alignItems: 'center' }]}>
            <ActivityIndicator size="small" color={colores.primary} />
            <Text style={{ marginTop: 8, color: colores.onSurfaceVariant, fontSize: getScaledFont(13) }}>
              Obteniendo precios de mercado en tiempo real...
            </Text>
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            {/* Tarjeta de Precio del Día */}
            <View style={[styles.priceHeroCard, { backgroundColor: colores.primary }]}>
              <View style={styles.priceHeroHeader}>
                <Text style={[styles.priceHeroTag, { fontSize: getScaledFont(12) }]}>PRECIO DE REFERENCIA (HOY)</Text>
                <View
                  style={[
                    styles.badgeVariation,
                    { backgroundColor: priceData?.esPositiva ? 'rgba(255,255,255,0.25)' : 'rgba(255,100,100,0.3)' },
                  ]}
                >
                  <Text style={[styles.badgeVariationText, { fontSize: getScaledFont(12) }]}>
                    {priceData?.esPositiva ? '▲ +' : '▼ -'} {priceData?.variacionPorcentaje}%
                  </Text>
                </View>
              </View>

              <Text style={[styles.priceHeroMain, { fontSize: getScaledFont(32) }]}>
                {formatCOP(priceData?.precioHoyKg || 14850)} <Text style={{ fontSize: getScaledFont(16) }}>/ kg</Text>
              </Text>

              <View style={styles.priceHeroGrid}>
                <View style={styles.priceHeroGridItem}>
                  <Text style={[styles.priceHeroGridLabel, { fontSize: getScaledFont(11) }]}>Arroba (12.5 kg)</Text>
                  <Text style={[styles.priceHeroGridVal, { fontSize: getScaledFont(14) }]}>
                    {formatCOP(priceData?.precioHoyArroba || 185625)}
                  </Text>
                </View>
                <View style={styles.priceHeroGridItem}>
                  <Text style={[styles.priceHeroGridLabel, { fontSize: getScaledFont(11) }]}>Carga (125 kg)</Text>
                  <Text style={[styles.priceHeroGridVal, { fontSize: getScaledFont(14) }]}>
                    {formatCOP(priceData?.precioHoyCarga || 1856250)}
                  </Text>
                </View>
              </View>

              <Text style={[styles.priceHeroFooter, { fontSize: getScaledFont(10) }]}>
                Actualizado: {priceData?.fechaActualizacion} • Fuente: {priceData?.fuente || 'Referencia estimada'}
              </Text>
              <Text style={[styles.priceHeroFooter, { fontSize: getScaledFont(9), marginTop: 2, fontStyle: 'italic', opacity: 0.85 }]}>
                * Precio de referencia orientativo. No constituye cotización comercial vinculante de compraventa.
              </Text>
            </View>

            {/* Tarjeta de Máximo Histórico del Mes */}
            <View style={[styles.card, styles.maxRecordCard, { backgroundColor: colores.surfaceContainerLowest, borderColor: colores.outlineVariant }]}>
              <View style={styles.maxRecordIconBg}>
                <TrendUpIcon color="#2e7d32" size={24} />
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={[styles.maxRecordLabel, { fontSize: getScaledFont(12), color: colores.onSurfaceVariant }]}>
                  Máximo Histórico en el Mes
                </Text>
                <Text style={[styles.maxRecordVal, { fontSize: getScaledFont(20), color: colores.onSurface }]}>
                  {formatCOP(priceData?.maximoMesKg || 15600)} / kg
                </Text>
                <Text style={[styles.maxRecordSub, { fontSize: getScaledFont(11), color: colores.outline }]}>
                  Alcanzado {/^\d/.test(priceData?.maximoFecha ?? '') ? 'el ' : ''}{priceData?.maximoFecha}
                </Text>
              </View>
            </View>

            {/* Gráfica / Tendencia Visual de los Últimos 30 días */}
            <View style={[styles.card, { backgroundColor: colores.surfaceContainerLowest, borderColor: colores.outlineVariant }]}>
              <TextoConIcono Icono={TrendUpIcon} style={[styles.chartTitle, { fontSize: getScaledFont(14), color: colores.onSurface }]}>
                Tendencia del Precio en el Último Mes
              </TextoConIcono>
              <View
                style={styles.chartBarsContainer}
                accessible
                accessibilityRole="image"
                accessibilityLabel={resumenGrafico}
              >
                {priceData?.historico30Dias.map((item, indice) => {
                  // Escala entre el mínimo y el máximo del periodo: si se mide desde cero,
                  // variaciones de unos cientos de pesos dejan todas las barras iguales.
                  const rango = maxHistorico - minHistorico;
                  const heightPct = rango > 0 ? Math.round(15 + ((item.precioKg - minHistorico) / rango) * 85) : 60;
                  const isMax = item.precioKg === maxHistorico;
                  // Con texto grande no caben todas las etiquetas: se muestran alternadas,
                  // en fase con la del máximo para que esta siempre se vea.
                  const indiceMax = priceData.historico30Dias.findIndex((h) => h.precioKg === maxHistorico);
                  const verEtiqueta = escalaTexto <= 1 || (indice - indiceMax) % 2 === 0;
                  const opacity = verEtiqueta ? 1 : 0;

                  return (
                    <View key={item.fecha} style={styles.chartBarCol}>
                      <Text numberOfLines={1} style={[styles.chartBarPrice, styles.chartEtiqueta, { opacity, fontSize: getScaledFont(9), color: isMax ? Theme.estados.exito.texto : colores.outline }]}>
                        ${(item.precioKg / 1000).toFixed(1)}k
                      </Text>
                      <View style={styles.chartBarTrack}>
                        <View
                          style={[
                            styles.chartBarFill,
                            {
                              height: `${heightPct}%`,
                              backgroundColor: isMax ? Theme.estados.exito.texto : colores.primary,
                            },
                          ]}
                        />
                      </View>
                      <Text numberOfLines={1} style={[styles.chartBarLabel, styles.chartEtiqueta, { opacity, fontSize: getScaledFont(10), color: colores.onSurfaceVariant }]}>
                        {item.diaNombre}
                      </Text>
                    </View>
                  );
                })}
              </View>
              {maxHistorico > minHistorico && (
                <Text style={[styles.chartBarLabel, { fontSize: getScaledFont(11), color: colores.outline, marginTop: 8 }]}>
                  Escala del gráfico: de ${(minHistorico / 1000).toFixed(1)}k a ${(maxHistorico / 1000).toFixed(1)}k por kg
                  (no empieza en cero).
                </Text>
              )}
            </View>
          </View>
        )}

        {/* ======================================================== */}
        {/* SECCIÓN 2: CALCULADORA INTERACTIVA DE INGRESO */}
        {/* ======================================================== */}
        <View style={[styles.sectionHeader, { marginTop: 24 }]}>
          <TextoConIcono Icono={DollarIcon} style={[styles.sectionTitle, { fontSize: getScaledFont(16), color: colores.onSurface }]}>
            Calculadora Estimada de Venta
          </TextoConIcono>
        </View>

        <View style={[styles.card, { backgroundColor: colores.surfaceContainerLowest, borderColor: colores.outlineVariant }]}>
          {/* Input Cantidad */}
          <Text style={[styles.inputLabel, { fontSize: getScaledFont(13), color: colores.onSurface }]}>
            1. Cantidad a Vender:
          </Text>
          <View style={[styles.inputRow, { borderColor: colores.outlineVariant }]}>
            <TextInput accessibilityLabel="Cantidad a vender"
              style={[styles.numericInput, { fontSize: getScaledFont(18), color: colores.onSurface }]}
              keyboardType="numeric"
              value={cantidadInput}
              onChangeText={setCantidadInput}
              placeholder="0"
              placeholderTextColor={colores.outline}
            />
            <View style={styles.unitSelector}>
              {(['kg', 'arroba', 'carga'] as const).map((u) => {
                const isSelected = unidadSeleccionada === u;
                const label = u === 'kg' ? 'Kg' : u === 'arroba' ? '@ (12.5k)' : 'Carga (125k)';
                return (
                  <TouchableOpacity accessibilityRole="radio" accessibilityState={{ checked: isSelected }}
                    key={u}
                    style={[
                      styles.unitChip,
                      isSelected && { backgroundColor: colores.primary, borderColor: colores.primary },
                    ]}
                    onPress={() => setUnidadSeleccionada(u)}
                  >
                    <Text style={[styles.unitChipText, isSelected && { color: '#ffffff', fontWeight: '700' }]}>
                      {label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Tipo de Grano */}
          <Text style={[styles.inputLabel, { fontSize: getScaledFont(13), color: colores.onSurface, marginTop: 16 }]}>
            2. Estado / Tipo de Grano:
          </Text>
          <View style={styles.chipsGroup}>
            {[
              { key: 'seco', label: 'Seco Fermentado (100%)' },
              { key: 'baba', label: 'En Baba (~40% secado)' },
              { key: 'pasilla', label: 'Pasilla / Segunda (~80%)' },
            ].map((t) => {
              const isSel = tipoGrano === t.key;
              return (
                <TouchableOpacity accessibilityRole="radio" accessibilityState={{ checked: isSel }} accessibilityLabel={t.label}
                  key={t.key}
                  style={[
                    styles.optionChip,
                    { backgroundColor: isSel ? colores.primary + '1A' : colores.surfaceContainer, borderColor: isSel ? colores.primary : colores.outlineVariant },
                  ]}
                  onPress={() => setTipoGrano(t.key as any)}
                >
                  <View style={styles.optionChipFila}>
                    {/* El ✓ siempre ocupa su espacio para que el chip no cambie de ancho */}
                    <Text style={[styles.optionChipText, { fontSize: getScaledFont(12), color: colores.primary, opacity: isSel ? 1 : 0 }]}>
                      ✓{' '}
                    </Text>
                    <Text style={[styles.optionChipText, { fontSize: getScaledFont(12), color: isSel ? colores.primary : colores.onSurface }]}>
                      {t.label}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Humedad */}
          <Text style={[styles.inputLabel, { fontSize: getScaledFont(13), color: colores.onSurface, marginTop: 16 }]}>
            3. Humedad Estimada:
          </Text>
          <View style={styles.chipsGroup}>
            {[
              { key: '7', label: '7% Ideal (Sin desc.)' },
              { key: '9', label: '9% Húmedo (-3%)' },
              { key: '12', label: '12% Muy Húmedo (-7%)' },
            ].map((h) => {
              const isSel = humedad === h.key;
              return (
                <TouchableOpacity accessibilityRole="radio" accessibilityState={{ checked: isSel }} accessibilityLabel={h.label}
                  key={h.key}
                  style={[
                    styles.optionChip,
                    { backgroundColor: isSel ? colores.primary + '1A' : colores.surfaceContainer, borderColor: isSel ? colores.primary : colores.outlineVariant },
                  ]}
                  onPress={() => setHumedad(h.key as any)}
                >
                  <View style={styles.optionChipFila}>
                    {/* El ✓ siempre ocupa su espacio para que el chip no cambie de ancho */}
                    <Text style={[styles.optionChipText, { fontSize: getScaledFont(12), color: colores.primary, opacity: isSel ? 1 : 0 }]}>
                      ✓{' '}
                    </Text>
                    <Text style={[styles.optionChipText, { fontSize: getScaledFont(12), color: isSel ? colores.primary : colores.onSurface }]}>
                      {h.label}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Resultado de la Estimación */}
          <View style={[styles.resultBox, { backgroundColor: colores.primary + '0D', borderColor: colores.primary + '33' }]}>
            <Text style={[styles.resultLabel, { fontSize: getScaledFont(12), color: colores.onSurfaceVariant }]}>
              PAGO ESTIMADO A RECIBIR POR EL AGRICULTOR:
            </Text>
            <Text style={[styles.resultValue, { fontSize: getScaledFont(28), color: colores.primary }]}>
              {formatCOP(estimacion.totalFinal)}
            </Text>
            <Text style={[styles.resultSub, { fontSize: getScaledFont(11), color: colores.outline }]}>
              Equivalente a {estimacion.kilosEquivalentes} Kg • Precio Ref. {formatCOP(priceData?.precioHoyKg || 14850)}/kg
            </Text>

            <TouchableOpacity
              style={[styles.saveCalcBtn, { backgroundColor: colores.primary, height: botonesGrandes ? 56 : 48 }]}
              onPress={handleGuardarVenta}
              disabled={guardandoVenta}
              accessibilityRole="button"
              accessibilityState={{ disabled: guardandoVenta, busy: guardandoVenta }}
            >
              <CheckIcon color="#ffffff" size={18} />
              <Text style={[styles.saveCalcBtnText, { fontSize: getScaledFont(14) }]}>
                {guardandoVenta ? 'Guardando…' : 'Guardar Registro de Venta'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* ======================================================== */}
        {/* SECCIÓN 3: HISTORIAL DE VENTAS REGISTRADAS */}
        {/* ======================================================== */}
        {ventasPorEnviar.length + ventasGuardadas.length > 0 && (
          <View style={{ marginTop: 24 }}>
            <View style={[styles.sectionHeader, { justifyContent: 'space-between' }]}>
              <TextoConIcono Icono={ClipboardIcon} style={[styles.sectionTitle, { fontSize: getScaledFont(16), color: colores.onSurface }]}>
                Mis Ventas Registradas{totalVentas > 0 ? ` (${totalVentas})` : ''}
              </TextoConIcono>
              <TouchableOpacity accessibilityRole="button" onPress={handleBorrarHistorial}>
                <Text style={{ fontSize: getScaledFont(12), color: colores.error, fontWeight: '600' }}>Limpiar</Text>
              </TouchableOpacity>
            </View>

            <View style={{ gap: 8 }}>
              {[...ventasPorEnviar, ...ventasGuardadas].map((v) => (
                <View
                  key={v.id}
                  style={[styles.saleHistoryCard, { backgroundColor: colores.surfaceContainerLowest, borderColor: colores.outlineVariant }]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.saleHistoryTitle, { fontSize: getScaledFont(14), color: colores.onSurface }]}>
                      {v.cantidad} {v.unidad} ({v.tipoGrano})
                    </Text>
                    <Text style={[styles.saleHistoryDate, { fontSize: getScaledFont(11), color: colores.onSurfaceVariant }]}>
                      {v.fecha === POR_ENVIAR ? v.fecha : `Registrado el ${v.fecha}`}
                    </Text>
                  </View>
                  <Text style={[styles.saleHistoryTotal, { fontSize: getScaledFont(15), color: colores.primary }]}>
                    {formatCOP(v.totalEstimado)}
                  </Text>
                </View>
              ))}
            </View>
            <PieListaPaginada cargando={cargandoMasVentas} error={errorMasVentas} onReintentar={cargarMasVentas} />
            {hayMasVentas && !cargandoMasVentas && !errorMasVentas && (
              <TouchableOpacity accessibilityRole="button" style={styles.verMasBtn} onPress={cargarMasVentas}>
                <Text style={{ fontSize: getScaledFont(14), color: colores.primary, fontWeight: '700' }}>
                  Ver más ventas
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* ======================================================== */}
        {/* SECCIÓN 4: PUNTOS DE ACOPIO Y COMPRADORES AUTORIZADOS */}
        {/* ======================================================== */}
        <View style={[styles.sectionHeader, { marginTop: 24 }]}>
          <TextoConIcono Icono={UsersIcon} style={[styles.sectionTitle, { fontSize: getScaledFont(16), color: colores.onSurface }]}>
            Canales de Comercialización (Referencia)
          </TextoConIcono>
        </View>

        <View style={{ gap: 10 }}>
          {[
            {
              nombre: 'Comité de Cacaoteros (Fedecacao)',
              ubicacion: 'Puntos de acopio gremiales en zonas cacaoteras',
              nota: 'Verificar sede y horario municipal vigente directamente con Fedecacao.',
            },
            {
              nombre: 'Compañía Nacional de Chocolates',
              ubicacion: 'Agencias regionales de compra directa de grano seco',
              nota: 'Confirmar requisitos de fermentación y humedad en su agencia local.',
            },
            {
              nombre: 'Cooperativas y Asociaciones Locales',
              ubicacion: 'Centros de recepción municipal de cacao fino y corriente',
              nota: 'Consultar precio diario de compra en pizarra antes de despachar carga.',
            },
          ].map((item) => (
            <View
              key={item.nombre}
              style={[styles.card, styles.acopioCard, { backgroundColor: colores.surfaceContainerLowest, borderColor: colores.outlineVariant }]}
            >
              <Text style={[styles.acopioName, { fontSize: getScaledFont(14), color: colores.onSurface }]}>
                {item.nombre}
              </Text>
              <View style={styles.acopioRow}>
                <MapPinIcon color={colores.outline} size={16} />
                <Text style={[styles.acopioText, { fontSize: getScaledFont(12), color: colores.onSurfaceVariant }]}>
                  {item.ubicacion}
                </Text>
              </View>
              <View style={styles.acopioRow}>
                <HelpCircleIcon color={colores.outline} size={16} />
                <Text style={[styles.acopioText, { fontSize: getScaledFont(12), color: colores.onSurfaceVariant, fontStyle: 'italic' }]}>
                  {item.nota}
                </Text>
              </View>
            </View>
          ))}
        </View>

        {/* ======================================================== */}
        {/* SECCIÓN 5: CONSEJOS DE COMERCIALIZACIÓN */}
        {/* ======================================================== */}
        <View style={[styles.sectionHeader, { marginTop: 24 }]}>
          <TextoConIcono Icono={SparklesIcon} colorIcono={colores.primary} style={[styles.sectionTitle, { fontSize: getScaledFont(16), color: colores.onSurface }]}>
            Consejos para la Venta
          </TextoConIcono>
        </View>

        <View style={[styles.card, { backgroundColor: colores.surfaceContainerLowest, borderColor: colores.outlineVariant, marginBottom: 40 }]}>
          {[
            'Asegúrate de fermentar el grano entre 5 y 6 días en cajones de madera para lograr el aroma óptimo.',
            'Seca el cacao al sol hasta alcanzar una humedad máxima del 7% para evitar castigos en el precio.',
            'Clasifica y separa el grano pasilla o dañado antes de llevarlo al centro de acopio.',
          ].map((tip) => (
            <View key={tip} style={styles.tipItem}>
              <Text style={{ fontSize: getScaledFont(14), color: colores.primary, marginRight: 8 }}>•</Text>
              <Text style={[styles.tipText, { fontSize: getScaledFont(12), color: colores.onSurfaceVariant }]}>
                {tip}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  verMasBtn: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  container: { flex: 1 },
  backBtn: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    paddingHorizontal: 24,
    paddingBottom: 40,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    marginTop: 8,
  },
  sectionTitle: {
    fontWeight: '700',
    marginLeft: 6,
  },
  card: {
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
  },
  priceHeroCard: {
    borderRadius: 20,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  priceHeroHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  priceHeroTag: {
    color: 'rgba(255,255,255,0.85)',
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  badgeVariation: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeVariationText: {
    color: '#ffffff',
    fontWeight: '700',
  },
  priceHeroMain: {
    color: '#ffffff',
    fontWeight: '800',
    marginVertical: 8,
  },
  priceHeroGrid: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.2)',
    paddingTop: 12,
    marginTop: 4,
  },
  priceHeroGridItem: {
    flex: 1,
  },
  priceHeroGridLabel: {
    color: 'rgba(255,255,255,0.75)',
  },
  priceHeroGridVal: {
    color: '#ffffff',
    fontWeight: '700',
    marginTop: 2,
  },
  priceHeroFooter: {
    color: 'rgba(255,255,255,0.65)',
    marginTop: 12,
  },
  maxRecordCard: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  maxRecordIconBg: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Theme.estados.severidadBaja.fondo,
    alignItems: 'center',
    justifyContent: 'center',
  },
  maxRecordLabel: {
    fontWeight: '600',
  },
  maxRecordVal: {
    fontWeight: '800',
    marginVertical: 2,
  },
  maxRecordSub: {},
  chartTitle: {
    fontWeight: '700',
    marginBottom: 16,
  },
  chartBarsContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    minHeight: 120,
    paddingTop: 10,
  },
  chartBarCol: {
    alignItems: 'center',
    flex: 1,
  },
  chartBarPrice: {
    fontWeight: '700',
    marginBottom: 4,
  },
  // Más ancha que la columna para que el texto no se parta en dos líneas
  chartEtiqueta: {
    width: 56,
    textAlign: 'center',
  },
  chartBarTrack: {
    width: 14,
    height: 80,
    backgroundColor: 'rgba(0,0,0,0.05)',
    borderRadius: 7,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  chartBarFill: {
    width: '100%',
    borderRadius: 7,
  },
  chartBarLabel: {
    marginTop: 6,
    fontWeight: '500',
  },
  inputLabel: {
    fontWeight: '700',
    marginBottom: 8,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  numericInput: {
    flex: 1,
    minHeight: 48,
    fontWeight: '700',
    paddingVertical: 4,
  },
  unitSelector: {
    flexDirection: 'row',
    gap: 4,
  },
  unitChip: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  unitChipText: {
    fontSize: 11,
  },
  chipsGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  optionChip: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  optionChipText: {
    fontWeight: '600',
  },
  optionChipFila: { flexDirection: 'row', alignItems: 'center' },
  resultBox: {
    marginTop: 20,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    alignItems: 'center',
  },
  resultLabel: {
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  resultValue: {
    fontWeight: '800',
    marginVertical: 4,
  },
  resultSub: {
    marginBottom: 16,
  },
  saveCalcBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    paddingHorizontal: 20,
    width: '100%',
    gap: 8,
  },
  saveCalcBtnText: {
    color: '#ffffff',
    fontWeight: '700',
  },
  saleHistoryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  saleHistoryTitle: {
    fontWeight: '700',
  },
  saleHistoryDate: {
    marginTop: 2,
  },
  saleHistoryTotal: {
    fontWeight: '800',
  },
  acopioCard: {
    gap: 4,
  },
  acopioName: {
    fontWeight: '700',
  },
  acopioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  acopioText: {},
  tipItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginVertical: 4,
  },
  tipText: {
    flex: 1,
  },
});
