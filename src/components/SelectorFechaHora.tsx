import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useAccesibilidad } from '../contexts/AccesibilidadContext';
import { Theme } from '../constants/theme';
import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon, ClockIcon } from './Icons';
import {
  DIAS_SEMANA_CORTOS,
  MESES,
  aFechaStr,
  celdasDelMes,
  deFechaStr,
  formatearFechaLarga,
  formatearHora,
  franjasHorarias,
} from '../utils/calendario';

interface CampoProps {
  value: string;
  onChange: (valor: string) => void;
  /** Nombre accesible del campo, p. ej. "Fecha de la visita". */
  etiqueta: string;
  /** Pinta el borde en rojo; el mensaje lo muestra la pantalla bajo el campo. */
  conError?: boolean;
}

/** Botón con aspecto de campo de formulario que abre un selector. */
const Disparador = ({
  icono,
  texto,
  etiqueta,
  conError,
  onPress,
}: {
  icono: React.ReactNode;
  texto: string;
  etiqueta: string;
  conError?: boolean;
  onPress: () => void;
}) => {
  const { colores, botonesGrandes, escalaTexto } = useAccesibilidad();
  return (
    <TouchableOpacity
      style={[
        styles.disparador,
        {
          backgroundColor: colores.surfaceContainerLowest,
          borderColor: conError ? colores.error : colores.outlineVariant,
          minHeight: botonesGrandes ? 56 : 48,
        },
      ]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${etiqueta}: ${texto}${texto.endsWith('.') ? '' : '.'} Cambiar`}
    >
      {icono}
      <Text style={[styles.disparadorTexto, { color: colores.onSurface, fontSize: 14 * escalaTexto }]}>
        {texto}
      </Text>
    </TouchableOpacity>
  );
};

/** Hoja inferior común a ambos selectores. */
const Hoja = ({
  visible,
  titulo,
  onCerrar,
  children,
}: {
  visible: boolean;
  titulo: string;
  onCerrar: () => void;
  children: React.ReactNode;
}) => {
  const { colores, escalaTexto } = useAccesibilidad();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onCerrar}>
      <Pressable style={styles.fondo} onPress={onCerrar} accessibilityLabel="Cerrar" accessibilityRole="button" />
      <View style={[styles.hoja, { backgroundColor: colores.surfaceContainerLowest }]}>
        <View style={styles.hojaCabecera}>
          <Text
            style={[styles.hojaTitulo, { color: colores.onSurface, fontSize: 18 * escalaTexto }]}
            accessibilityRole="header"
          >
            {titulo}
          </Text>
          <TouchableOpacity onPress={onCerrar} accessibilityRole="button" style={styles.cerrar}>
            <Text style={{ color: colores.primary, fontWeight: '700', fontSize: 15 * escalaTexto }}>Cerrar</Text>
          </TouchableOpacity>
        </View>
        {children}
      </View>
    </Modal>
  );
};

/**
 * Campo de fecha con calendario mensual. Los días anteriores a `minimo`
 * (por defecto hoy) aparecen desactivados.
 */
export const CampoFecha = ({ value, onChange, etiqueta, conError, minimo }: CampoProps & { minimo?: string }) => {
  const { colores, escalaTexto } = useAccesibilidad();
  const [abierto, setAbierto] = useState(false);
  const hoyStr = aFechaStr(new Date());
  const minStr = minimo ?? hoyStr;
  const base = deFechaStr(value) ?? new Date();
  const [mesVisible, setMesVisible] = useState({ anio: base.getFullYear(), mes: base.getMonth() });

  const celdas = useMemo(() => celdasDelMes(mesVisible.anio, mesVisible.mes), [mesVisible]);
  const huecos = celdas.findIndex(Boolean); // columnas vacías antes del día 1
  const minFecha = deFechaStr(minStr)!;
  const puedeRetroceder =
    mesVisible.anio > minFecha.getFullYear() ||
    (mesVisible.anio === minFecha.getFullYear() && mesVisible.mes > minFecha.getMonth());

  const moverMes = (delta: number) =>
    setMesVisible(({ anio, mes }) => {
      const d = new Date(anio, mes + delta, 1);
      return { anio: d.getFullYear(), mes: d.getMonth() };
    });

  const abrir = () => {
    const d = deFechaStr(value) ?? new Date();
    setMesVisible({ anio: d.getFullYear(), mes: d.getMonth() });
    setAbierto(true);
  };

  const nombreMes = `${MESES[mesVisible.mes]} de ${mesVisible.anio}`;

  return (
    <>
      <Disparador
        icono={<CalendarIcon color={colores.secondary} size={18} />}
        texto={formatearFechaLarga(value) || 'Elegir fecha'}
        etiqueta={etiqueta}
        conError={conError}
        onPress={abrir}
      />
      <Hoja visible={abierto} titulo="Elegir fecha" onCerrar={() => setAbierto(false)}>
        <View style={styles.mesFila}>
          <TouchableOpacity
            onPress={() => moverMes(-1)}
            disabled={!puedeRetroceder}
            style={[styles.flecha, { opacity: puedeRetroceder ? 1 : 0.3 }]}
            accessibilityRole="button"
            accessibilityLabel="Mes anterior"
            accessibilityState={{ disabled: !puedeRetroceder }}
          >
            <ChevronLeftIcon color={colores.primary} size={22} />
          </TouchableOpacity>
          <Text
            style={[styles.mesTitulo, { color: colores.onSurface, fontSize: 16 * escalaTexto }]}
            accessibilityLiveRegion="polite"
          >
            {nombreMes.charAt(0).toUpperCase() + nombreMes.slice(1)}
          </Text>
          <TouchableOpacity
            onPress={() => moverMes(1)}
            style={styles.flecha}
            accessibilityRole="button"
            accessibilityLabel="Mes siguiente"
          >
            <ChevronRightIcon color={colores.primary} size={22} />
          </TouchableOpacity>
        </View>

        <View style={styles.semana} importantForAccessibility="no-hide-descendants">
          {DIAS_SEMANA_CORTOS.map((d) => (
            <Text key={d} style={[styles.diaSemana, { color: colores.onSurfaceVariant, fontSize: 12 * escalaTexto }]}>
              {d}
            </Text>
          ))}
        </View>

        <View style={styles.cuadricula}>
          {/* Huecos antes del día 1: un solo espaciador del ancho de esas columnas */}
          {huecos > 0 && <View style={{ width: `${(huecos * 100) / 7}%` }} />}
          {celdas.map((dia) => {
            if (!dia) return null;
            const pasado = dia < minStr;
            const elegido = dia === value;
            const esHoy = dia === hoyStr;
            return (
              <View key={dia} style={styles.celda}>
                <TouchableOpacity
                  disabled={pasado}
                  onPress={() => {
                    onChange(dia);
                    setAbierto(false);
                  }}
                  style={[
                    styles.dia,
                    elegido && { backgroundColor: colores.primary },
                    !elegido && esHoy && { borderWidth: 1, borderColor: colores.primary },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`${formatearFechaLarga(dia)}${esHoy ? ', hoy' : ''}`}
                  accessibilityState={{ selected: elegido, disabled: pasado }}
                >
                  <Text
                    style={{
                      fontSize: 15 * escalaTexto,
                      fontWeight: elegido || esHoy ? '700' : '500',
                      color: elegido ? '#ffffff' : pasado ? colores.outlineVariant : colores.onSurface,
                    }}
                  >
                    {Number(dia.slice(8))}
                  </Text>
                </TouchableOpacity>
              </View>
            );
          })}
        </View>
      </Hoja>
    </>
  );
};

/**
 * Campo de hora con franjas cada 30 min (6:00 a. m. – 6:00 p. m.).
 * `deshabilitadas` permite apagar horas ya pasadas cuando la fecha es hoy.
 */
export const CampoHora = ({
  value,
  onChange,
  etiqueta,
  conError,
  deshabilitadas,
}: CampoProps & { deshabilitadas?: (hora: string) => boolean }) => {
  const { colores, escalaTexto } = useAccesibilidad();
  const [abierto, setAbierto] = useState(false);
  const franjas = useMemo(() => franjasHorarias(6, 18, 30), []);

  return (
    <>
      <Disparador
        icono={<ClockIcon color={colores.secondary} size={18} />}
        texto={formatearHora(value) || 'Elegir hora'}
        etiqueta={etiqueta}
        conError={conError}
        onPress={() => setAbierto(true)}
      />
      <Hoja visible={abierto} titulo="Elegir hora" onCerrar={() => setAbierto(false)}>
        <ScrollView style={{ maxHeight: 360 }} contentContainerStyle={styles.horas}>
          {franjas.map((h) => {
            const elegido = h === value;
            const apagada = deshabilitadas?.(h) ?? false;
            return (
              <TouchableOpacity
                key={h}
                disabled={apagada}
                onPress={() => {
                  onChange(h);
                  setAbierto(false);
                }}
                style={[
                  styles.hora,
                  {
                    borderColor: elegido ? colores.primary : colores.outlineVariant,
                    backgroundColor: elegido ? colores.primary : 'transparent',
                    opacity: apagada ? 0.35 : 1,
                  },
                ]}
                accessibilityRole="button"
                accessibilityLabel={formatearHora(h)}
                accessibilityState={{ selected: elegido, disabled: apagada }}
              >
                <Text
                  style={{
                    fontSize: 14 * escalaTexto,
                    fontWeight: elegido ? '700' : '500',
                    color: elegido ? '#ffffff' : colores.onSurface,
                  }}
                >
                  {formatearHora(h)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </Hoja>
    </>
  );
};

const styles = StyleSheet.create({
  disparador: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    borderRadius: Theme.roundness.md,
    borderWidth: 1,
  },
  disparadorTexto: { flex: 1, paddingVertical: 10, fontWeight: '500' },
  fondo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  hoja: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 32,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  hojaCabecera: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  hojaTitulo: { fontWeight: '800' },
  cerrar: { minHeight: 48, minWidth: 48, justifyContent: 'center', alignItems: 'flex-end' },
  mesFila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  flecha: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  mesTitulo: { fontWeight: '700' },
  semana: { flexDirection: 'row', marginBottom: 4 },
  diaSemana: { width: `${100 / 7}%`, textAlign: 'center', fontWeight: '700' },
  cuadricula: { flexDirection: 'row', flexWrap: 'wrap' },
  celda: { width: `${100 / 7}%`, alignItems: 'center', paddingVertical: 2 },
  dia: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  horas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 8 },
  hora: {
    width: '31%',
    minHeight: 48,
    borderRadius: Theme.roundness.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
